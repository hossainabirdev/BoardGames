import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AuthError,
  AuthSecurityGuard,
  RewardedAdGuard,
  confirmPasswordReset,
  issueGuestOnlineSession,
  issueSignedTokenForSession,
  loginCloudAccount,
  loginOrRegisterVerifiedGoogleUser,
  registerCloudAccount,
  requestPasswordReset,
  verifySessionToken,
  type AuthenticatedSession,
  type ClientFingerprint,
} from './server/authService';
import { persistenceStore, WalletMutationError } from './server/persistenceStore';
import { roomManager, type PlayerIdentity } from './server/roomManager';
import { verifyGoogleIdToken } from './server/socialTokenVerifier';
import {
  COIN_ECONOMY,
  SUPPORTED_CURRENCIES,
} from './src/shared/constants/economy';
import type {
  AdFreePlanId,
  AiDifficulty,
  AvatarKey,
  CurrencyCode,
  GameId,
  PaidPassId,
  PaymentMethodKind,
} from './src/shared/types/domain';
import type {
  MatchChatMessage,
  OnlineRoomSnapshot,
  WsClientMessage,
  WsServerMessage,
} from './src/shared/types/multiplayer';

const VALID_GAMES = new Set<GameId>(['ludo', 'chess', 'carrom', 'connect4']);
const VALID_DIFFICULTIES = new Set<AiDifficulty>(['easy', 'medium', 'hard', 'expert']);

interface AuthedRequest extends Request {
  sessionUser?: AuthenticatedSession;
}

interface WsClientContext {
  socket: WebSocket;
  userId: string | null;
  subscribedRooms: Set<string>;
}

const SESSION_COOKIE_NAME = 'bv_session';
const SESSION_COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAge = SESSION_COOKIE_MAX_AGE_SECONDS;
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.append('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const attrs = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'Max-Age=0', 'HttpOnly'];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.append('Set-Cookie', attrs.join('; '));
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required. Please sign in or start an online session.',
      },
    });
    return;
  }
  req.sessionUser = session;
  next();
}

function requireCloudAccount(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.sessionUser || req.sessionUser.isGuest) {
    res.status(403).json({
      ok: false,
      error: {
        code: 'CLOUD_ACCOUNT_REQUIRED',
        message: 'Sign in or create an account to play Online Matches, Private Rooms, or add Friends.',
      },
    });
    return;
  }
  next();
}

function toPlayerIdentity(session: AuthenticatedSession): PlayerIdentity {
  return {
    userId: session.userId,
    displayName: session.displayName,
    avatarKey: session.avatarKey,
    countryCode: session.countryCode,
    isGuest: session.isGuest,
  };
}

function sendWs(socket: WebSocket, msg: WsServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(msg));
  }
}

function extractClientFingerprint(req: Request): ClientFingerprint {
  const rawDeviceId = req.headers['x-device-id'];
  const deviceId =
    typeof rawDeviceId === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(rawDeviceId.trim())
      ? rawDeviceId.trim()
      : undefined;
  const forwarded = req.headers['x-forwarded-for'];
  const firstForwarded =
    typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined;
  const rawIp = firstForwarded || req.ip || req.socket?.remoteAddress || undefined;
  const ip = rawIp ? rawIp.replace(/^::ffff:/, '') : undefined;
  return { deviceId, ip };
}

export async function createBoardVerseServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));
  const authGuard = new AuthSecurityGuard();
  const rewardedAdGuard = new RewardedAdGuard();

  // Normalize optional /boardverse route prefix for API requests behind proxy URLs
  app.use((req, _res, next) => {
    if (req.url.startsWith('/boardverse/api/')) {
      req.url = req.url.slice('/boardverse'.length);
    }
    next();
  });

  // Basic security headers without breaking iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Validate same-origin / custom header for mutating API requests
  const normalizeHost = (raw: string) => raw.trim().toLowerCase().replace(/:(80|443)$/, '');
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && req.method !== 'GET' && req.method !== 'HEAD') {
      try {
        const originUrl = new URL(origin);
        const originHost = normalizeHost(originUrl.host);
        const candidateHosts = new Set<string>();
        if (typeof req.headers.host === 'string') {
          candidateHosts.add(normalizeHost(req.headers.host));
        }
        const rawForwarded = req.headers['x-forwarded-host'];
        if (typeof rawForwarded === 'string') {
          for (const part of rawForwarded.split(',')) {
            if (part.trim()) candidateHosts.add(normalizeHost(part));
          }
        }
        const isRunAppPair =
          originHost.endsWith('.run.app') &&
          req.headers['x-requested-with'] === 'BoardVerse' &&
          Array.from(candidateHosts).some(
            (h) =>
              h.endsWith('.run.app') ||
              h.startsWith('127.0.0.1') ||
              h.startsWith('localhost'),
          );

        if (candidateHosts.size > 0 && !candidateHosts.has(originHost) && !isRunAppPair) {
          res.status(403).json({
            ok: false,
            error: { code: 'FORBIDDEN_ORIGIN', message: 'Cross-origin request blocked.' },
          });
          return;
        }
      } catch {
        res.status(400).json({
          ok: false,
          error: { code: 'INVALID_ORIGIN', message: 'Malformed Origin header.' },
        });
        return;
      }
    } else if (req.method !== 'GET' && req.method !== 'HEAD') {
      const hasCookieAuth = Boolean(parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME]);
      const hasExplicitHeader =
        Boolean(req.headers.authorization?.startsWith('Bearer ')) ||
        req.headers['x-requested-with'] === 'BoardVerse';
      if (hasCookieAuth && !hasExplicitHeader) {
        res.status(403).json({
          ok: false,
          error: { code: 'CSRF_HEADER_REQUIRED', message: 'Explicit request header required.' },
        });
        return;
      }
    }
    next();
  });

  // Health & Live Availability
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      data: {
        status: 'healthy',
        ...roomManager.getPresenceCounts(),
        timestamp: Date.now(),
      },
    });
  });

  app.get('/api/online/availability', (req, res) => {
    const rawGame = typeof req.query.gameId === 'string' ? req.query.gameId : undefined;
    const gameId = rawGame && VALID_GAMES.has(rawGame as GameId) ? (rawGame as GameId) : undefined;
    res.json({
      ok: true,
      data: roomManager.getOnlineAvailability(gameId),
    });
  });

  app.get('/api/leaderboard', async (req, res) => {
    const rawGame = typeof req.query.gameId === 'string' ? req.query.gameId : 'all';
    const gameId: GameId | 'all' =
      rawGame === 'all' || !VALID_GAMES.has(rawGame as GameId) ? 'all' : (rawGame as GameId);
    const session = verifySessionToken(extractBearerToken(req));
    const leaderboard = await persistenceStore.getLeaderboard(
      gameId,
      session
        ? {
            userId: session.userId,
            displayName: session.displayName,
            username: session.username,
            avatarKey: session.avatarKey,
            countryCode: session.countryCode,
            isGuest: session.isGuest,
          }
        : null,
      { useDailyNoonSnapshot: true },
    );
    res.json({ ok: true, data: leaderboard });
  });

  // Authentication Routes
  app.post('/api/auth/register', async (req, res) => {
    const fp = extractClientFingerprint(req);
    try {
      const honeypot = typeof req.body?.website === 'string' ? req.body.website.trim() : '';
      if (honeypot.length > 0) {
        throw new AuthError('BOT_DETECTED', 'Automated sign-ups are not permitted.', 400);
      }
      authGuard.assertCanRegister(fp);
      const result = await registerCloudAccount(req.body ?? {});
      authGuard.recordRegistration(fp);
      setSessionCookie(req, res, result.token);
      res.status(201).json({ ok: true, data: result });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({
          ok: false,
          error: {
            code: err.code,
            message: err.message,
            ...(err.retryAfterSeconds !== undefined
              ? { retryAfterSeconds: err.retryAfterSeconds }
              : {}),
            ...(err.remainingAttempts !== undefined
              ? { remainingAttempts: err.remainingAttempts }
              : {}),
          },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'REGISTER_FAILED', message: 'Unable to create account right now.' },
      });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const fp = extractClientFingerprint(req);
    const identifier = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    try {
      authGuard.assertLoginAllowed(fp, identifier);
      const result = await loginCloudAccount(req.body ?? {});
      authGuard.clearLoginFailures(fp, identifier);
      setSessionCookie(req, res, result.token);
      res.json({ ok: true, data: result });
    } catch (err) {
      if (err instanceof AuthError) {
        if (err.code === 'INVALID_CREDENTIALS') {
          try {
            authGuard.recordLoginFailure(fp, identifier);
          } catch (lockErr) {
            if (lockErr instanceof AuthError) {
              res.status(lockErr.status).json({
                ok: false,
                error: {
                  code: lockErr.code,
                  message: lockErr.message,
                  ...(lockErr.retryAfterSeconds !== undefined
                    ? { retryAfterSeconds: lockErr.retryAfterSeconds }
                    : {}),
                  ...(lockErr.remainingAttempts !== undefined
                    ? { remainingAttempts: lockErr.remainingAttempts }
                    : {}),
                },
              });
              return;
            }
          }
        }
        res.status(err.status).json({
          ok: false,
          error: {
            code: err.code,
            message: err.message,
            ...(err.retryAfterSeconds !== undefined
              ? { retryAfterSeconds: err.retryAfterSeconds }
              : {}),
            ...(err.remainingAttempts !== undefined
              ? { remainingAttempts: err.remainingAttempts }
              : {}),
          },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'LOGIN_FAILED', message: 'Unable to sign in right now.' },
      });
    }
  });

  app.post('/api/auth/guest', async (req, res) => {
    const result = issueGuestOnlineSession(req.body ?? {});
    const wallet = await persistenceStore.getWalletSnapshot(result.user.userId, true);
    setSessionCookie(req, res, result.token);
    res.json({ ok: true, data: { ...result, wallet } });
  });

  app.post('/api/auth/google', async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    const avatarKey =
      typeof req.body?.avatarKey === 'string' ? (req.body.avatarKey as AvatarKey) : undefined;
    const countryCode =
      typeof req.body?.countryCode === 'string' ? req.body.countryCode : undefined;

    try {
      const verified = await verifyGoogleIdToken(idToken);
      const result = await loginOrRegisterVerifiedGoogleUser({
        email: verified.email,
        displayName: verified.displayName,
        avatarKey,
        countryCode,
      });
      setSessionCookie(req, res, result.token);
      res.json({ ok: true, data: result });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Google sign-in verification failed.';
      res.status(401).json({
        ok: false,
        error: { code: 'GOOGLE_AUTH_FAILED', message },
      });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const wallet = await persistenceStore.getWalletSnapshot(user.userId, user.isGuest);
    const token = extractBearerToken(req) ?? issueSignedTokenForSession(user);
    res.json({ ok: true, data: { token, user, wallet } });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true, data: null });
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    try {
      const data = await requestPasswordReset(req.body ?? {});
      res.json({ ok: true, data });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'FORGOT_PASSWORD_FAILED', message: 'Unable to prepare reset code right now.' },
      });
    }
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    const fp = extractClientFingerprint(req);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    try {
      const result = await confirmPasswordReset(req.body ?? {});
      authGuard.clearLoginFailures(fp, email);
      if (result.user.username) {
        authGuard.clearLoginFailures(fp, result.user.username);
      }
      setSessionCookie(req, res, result.token);
      res.json({ ok: true, data: result });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'RESET_PASSWORD_FAILED', message: 'Unable to reset password right now.' },
      });
    }
  });

  app.delete('/api/account', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (user.isGuest) {
      clearSessionCookie(req, res);
      res.json({ ok: true, data: null });
      return;
    }
    await persistenceStore.deleteUserAccount(user.userId);
    clearSessionCookie(req, res);
    res.json({ ok: true, data: null });
  });

  // Authoritative Wallet & Economy Routes
  app.get('/api/wallet', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const wallet = await persistenceStore.getWalletSnapshot(user.userId, user.isGuest);
    res.json({ ok: true, data: wallet });
  });

  app.post('/api/wallet/daily-claim', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    try {
      const wallet = await persistenceStore.claimDailyReward(user.userId, user.isGuest);
      res.json({ ok: true, data: wallet });
    } catch (err) {
      if (err instanceof WalletMutationError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'DAILY_CLAIM_FAILED', message: 'Unable to claim daily reward right now.' },
      });
    }
  });

  app.get('/api/wallet/payment-config', (_req, res) => {
    const livePaymentConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
    const admobConfigured = Boolean(process.env.ADMOB_REWARDED_UNIT_ID?.trim());
    res.json({
      ok: true,
      data: {
        livePaymentConfigured,
        billingMode: livePaymentConfigured ? 'live_gateway' : 'sandbox_preview',
        admobConfigured,
        admobUnitId:
          process.env.ADMOB_REWARDED_UNIT_ID?.trim() || 'ca-app-pub-3940256099942544/5224354917',
        supportedMethods: ['google_pay', 'card', 'international_bank'] as PaymentMethodKind[],
        dailyAdLimit: COIN_ECONOMY.REWARDED_AD_DAILY_LIMIT,
        adDurationSeconds: COIN_ECONOMY.REWARDED_AD_DURATION_SECONDS,
        rewardPerAd: COIN_ECONOMY.REWARDED_AD_COINS,
      },
    });
  });

  app.post('/api/wallet/ad-session/start', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    try {
      const wallet = await persistenceStore.getWalletSnapshot(user.userId, user.isGuest);
      if (wallet.dailyAdClaimsUsed >= COIN_ECONOMY.REWARDED_AD_DAILY_LIMIT) {
        throw new WalletMutationError(
          'AD_DAILY_LIMIT_REACHED',
          `Daily AdMob limit reached (${COIN_ECONOMY.REWARDED_AD_DAILY_LIMIT}/${COIN_ECONOMY.REWARDED_AD_DAILY_LIMIT}). Try again tomorrow!`,
          429,
        );
      }
      const ticket = rewardedAdGuard.issueTicket(user.userId);
      res.json({ ok: true, data: ticket });
    } catch (err) {
      if (err instanceof AuthError || err instanceof WalletMutationError) {
        res.status(err.status).json({
          ok: false,
          error: {
            code: err.code,
            message: err.message,
            ...(err instanceof AuthError && err.retryAfterSeconds !== undefined
              ? { retryAfterSeconds: err.retryAfterSeconds }
              : {}),
          },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'AD_START_FAILED', message: 'Unable to start AdMob session.' },
      });
    }
  });

  app.post('/api/wallet/ad-reward', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const adSessionId =
      typeof req.body?.adSessionId === 'string' ? req.body.adSessionId.trim() : '';
    const signature =
      typeof req.body?.signature === 'string' ? req.body.signature.trim() : '';
    try {
      rewardedAdGuard.verifyAndConsumeTicket(user.userId, adSessionId, signature);
      const wallet = await persistenceStore.claimRewardedAd(
        user.userId,
        user.isGuest,
        adSessionId,
      );
      res.json({ ok: true, data: wallet });
    } catch (err) {
      if (err instanceof AuthError || err instanceof WalletMutationError) {
        res.status(err.status).json({
          ok: false,
          error: {
            code: err.code,
            message: err.message,
            ...(err instanceof AuthError && err.retryAfterSeconds !== undefined
              ? { retryAfterSeconds: err.retryAfterSeconds }
              : {}),
          },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'AD_REWARD_FAILED', message: 'Unable to credit ad reward right now.' },
      });
    }
  });

  app.post('/api/wallet/checkout', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const passId = req.body?.passId as PaidPassId;
    const rawMethod = req.body?.paymentMethod as PaymentMethodKind;
    const paymentMethod: PaymentMethodKind =
      rawMethod === 'google_pay' || rawMethod === 'card' || rawMethod === 'international_bank'
        ? rawMethod
        : 'card';
    const rawCurrency =
      typeof req.body?.currencyCode === 'string'
        ? (req.body.currencyCode.trim().toUpperCase() as CurrencyCode)
        : 'USD';
    const currencyCode: CurrencyCode = SUPPORTED_CURRENCIES.some((c) => c.code === rawCurrency)
      ? rawCurrency
      : 'USD';
    const idempotencyKey =
      typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey.trim() : '';

    try {
      const data = await persistenceStore.purchaseMonthlyPassPackage({
        userId: user.userId,
        isGuest: user.isGuest,
        passId,
        paymentMethod,
        currencyCode,
        idempotencyKey,
      });
      const livePaymentConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
      res.json({
        ok: true,
        data: {
          ...data,
          billingMode: livePaymentConfigured ? 'live_gateway' : 'sandbox_preview',
        },
      });
    } catch (err) {
      if (err instanceof WalletMutationError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'CHECKOUT_FAILED', message: 'Unable to complete pass purchase right now.' },
      });
    }
  });

  app.post('/api/wallet/ai-win', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const matchId = typeof req.body?.matchId === 'string' ? req.body.matchId.trim() : '';
    const gameId = req.body?.gameId as GameId;
    const rawDifficulty = req.body?.aiDifficulty;
    const aiDifficulty: AiDifficulty = VALID_DIFFICULTIES.has(rawDifficulty)
      ? rawDifficulty
      : 'medium';
    if (!VALID_GAMES.has(gameId)) {
      res.status(400).json({
        ok: false,
        error: { code: 'INVALID_GAME', message: 'Invalid gameId.' },
      });
      return;
    }
    try {
      const wallet = await persistenceStore.creditAiBotWin(
        user.userId,
        user.isGuest,
        matchId,
        gameId,
        aiDifficulty,
      );
      res.json({ ok: true, data: wallet });
    } catch (err) {
      if (err instanceof WalletMutationError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'AI_REWARD_FAILED', message: 'Unable to credit bot victory reward.' },
      });
    }
  });

  app.post('/api/wallet/subscribe', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const planId = req.body?.planId as AdFreePlanId;
    try {
      const wallet = await persistenceStore.purchaseAdFreeSubscription(
        user.userId,
        user.isGuest,
        planId,
      );
      res.json({ ok: true, data: wallet });
    } catch (err) {
      if (err instanceof WalletMutationError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'SUBSCRIPTION_FAILED', message: 'Unable to activate ad-free plan.' },
      });
    }
  });

  app.post('/api/wallet/referral/redeem', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const referralCode =
      typeof req.body?.referralCode === 'string' ? req.body.referralCode : '';
    try {
      const result = await persistenceStore.redeemReferralLink(
        user.userId,
        user.isGuest,
        referralCode,
      );
      res.json({ ok: true, data: result });
    } catch (err) {
      if (err instanceof WalletMutationError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'REFERRAL_FAILED', message: 'Unable to redeem referral code right now.' },
      });
    }
  });

  app.post('/api/profile/update', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    try {
      const updated = await persistenceStore.updateCloudProfileWithCoinRules(
        user.userId,
        user.isGuest,
        {
          displayName:
            typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
          username:
            typeof req.body?.username === 'string' ? req.body.username : undefined,
          avatarKey:
            typeof req.body?.avatarKey === 'string'
              ? (req.body.avatarKey as AvatarKey)
              : undefined,
          countryCode:
            typeof req.body?.countryCode === 'string' ? req.body.countryCode : undefined,
        },
        {
          displayName: user.displayName,
          username: user.username,
          avatarKey: user.avatarKey,
          countryCode: user.countryCode,
        },
      );

      const nextSession: AuthenticatedSession = {
        ...user,
        displayName: updated.user.displayName,
        username: updated.user.username,
        avatarKey: updated.user.avatarKey,
        countryCode: updated.user.countryCode,
      };
      const token = issueSignedTokenForSession(nextSession);
      setSessionCookie(req, res, token);

      res.json({
        ok: true,
        data: {
          token,
          user: nextSession,
          wallet: updated.wallet,
        },
      });
    } catch (err) {
      if (err instanceof WalletMutationError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'PROFILE_UPDATE_FAILED', message: 'Unable to update profile.' },
      });
    }
  });

  // Per-User Friends List Routes (Cloud Account Required)
  app.get('/api/friends', requireAuth, requireCloudAccount, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const friends = await persistenceStore.listFriends(user.userId);
    const enriched = friends.map((friend) => ({
      ...friend,
      isOnline: roomManager.isUserConnected(friend.userId),
    }));
    res.json({ ok: true, data: enriched });
  });

  app.get(
    '/api/friends/search',
    requireAuth,
    requireCloudAccount,
    async (req: AuthedRequest, res) => {
      const user = req.sessionUser!;
      const q = typeof req.query?.q === 'string' ? req.query.q : '';
      const results = await persistenceStore.searchPlayersByHandle(user.userId, q);
      const enriched = results.map((entry) => ({
        ...entry,
        isOnline: roomManager.isUserConnected(entry.userId),
      }));
      res.json({ ok: true, data: enriched });
    },
  );

  app.post('/api/friends/add', requireAuth, requireCloudAccount, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const query = typeof req.body?.query === 'string' ? req.body.query : '';
    try {
      const friend = await persistenceStore.addFriendByHandle(user.userId, query);
      res.status(201).json({
        ok: true,
        data: {
          ...friend,
          isOnline: roomManager.isUserConnected(friend.userId),
        },
      });
    } catch (err) {
      if (err instanceof WalletMutationError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'FRIEND_ADD_FAILED', message: 'Unable to add friend right now.' },
      });
    }
  });

  app.delete('/api/friends/:friendId', requireAuth, requireCloudAccount, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const friendId = String(req.params.friendId);
    const remaining = await persistenceStore.removeFriend(user.userId, friendId);
    const enriched = remaining.map((friend) => ({
      ...friend,
      isOnline: roomManager.isUserConnected(friend.userId),
    }));
    res.json({ ok: true, data: enriched });
  });

  // Offline-to-Server Event Synchronization
  app.post('/api/sync/events', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    if (user.isGuest) {
      res.status(403).json({
        ok: false,
        error: {
          code: 'CLOUD_ACCOUNT_REQUIRED',
          message: 'Sign in with a cloud account to sync offline history to the server.',
        },
      });
      return;
    }

    const events = Array.isArray(req.body?.events) ? req.body.events : [];
    const clientEventIds = events
      .map((e: { clientEventId?: unknown }) =>
        typeof e?.clientEventId === 'string' ? e.clientEventId : '',
      )
      .filter(Boolean);

    const acceptedIds = await persistenceStore.acceptSyncEvents(user.userId, clientEventIds);
    res.json({ ok: true, data: { acceptedIds } });
  });

  // Matchmaking Routes (Cloud Account Required; 20-coin entry fee reserved on join, refunded on queue cancel)
  app.post('/api/matchmaking/join', requireAuth, requireCloudAccount, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const gameId = req.body?.gameId as GameId;
    if (!VALID_GAMES.has(gameId)) {
      res.status(400).json({
        ok: false,
        error: { code: 'INVALID_GAME', message: 'Invalid gameId requested.' },
      });
      return;
    }

    const matchFormat =
      typeof req.body?.matchFormat === 'string' ? req.body.matchFormat : 'standard';
    const allowBotFallback = req.body?.allowBotFallback !== false;
    const rawDiff = req.body?.preferredBotDifficulty;
    const preferredBotDifficulty: AiDifficulty = VALID_DIFFICULTIES.has(rawDiff)
      ? rawDiff
      : 'medium';

    // Refund any previous waiting ticket before placing a fresh entry reservation
    const priorCancelled = roomManager.leaveMatchmaking(user.userId);
    if (priorCancelled.cancelled && priorCancelled.reservationKey && priorCancelled.gameId) {
      await persistenceStore.refundOnlineEntryFee(
        user.userId,
        user.isGuest,
        priorCancelled.reservationKey,
        priorCancelled.gameId,
      );
    }

    const reservationKey = `q_${crypto.randomUUID()}`;
    try {
      await persistenceStore.reserveOnlineEntryFee(
        user.userId,
        user.isGuest,
        reservationKey,
        gameId,
      );
    } catch (err) {
      if (err instanceof WalletMutationError) {
        res.status(err.status).json({
          ok: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: { code: 'ENTRY_FEE_FAILED', message: 'Could not verify coin balance for match entry.' },
      });
      return;
    }

    const status = roomManager.joinMatchmaking({
      player: toPlayerIdentity(user),
      gameId,
      matchFormat,
      allowBotFallback,
      preferredBotDifficulty,
      reservationKey,
    });

    res.json({ ok: true, data: status });
  });

  app.get('/api/matchmaking/:ticketId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const ticketId = String(req.params.ticketId);
    const status = roomManager.getTicketStatus(ticketId, user.userId);
    if (!status) {
      res.status(404).json({
        ok: false,
        error: { code: 'TICKET_NOT_FOUND', message: 'Matchmaking ticket not found.' },
      });
      return;
    }
    res.json({ ok: true, data: status });
  });

  app.post('/api/matchmaking/leave', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const ticketId =
      typeof req.body?.ticketId === 'string' ? req.body.ticketId : undefined;
    const cancelled = roomManager.leaveMatchmaking(user.userId, ticketId);
    if (cancelled.cancelled && cancelled.reservationKey && cancelled.gameId) {
      await persistenceStore.refundOnlineEntryFee(
        user.userId,
        user.isGuest,
        cancelled.reservationKey,
        cancelled.gameId,
      );
    }
    res.json({ ok: true, data: null });
  });

  app.post('/api/matchmaking/bot-fallback', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const ticketId = typeof req.body?.ticketId === 'string' ? req.body.ticketId : '';
    const rawDiff = req.body?.aiDifficulty;
    const diff = VALID_DIFFICULTIES.has(rawDiff) ? (rawDiff as AiDifficulty) : undefined;

    const room = roomManager.acceptBotFallback(user.userId, ticketId, diff);
    if (!room) {
      res.status(404).json({
        ok: false,
        error: {
          code: 'TICKET_NOT_WAITING',
          message: 'Matchmaking ticket is no longer waiting.',
        },
      });
      return;
    }
    res.json({ ok: true, data: room });
  });

  // Private & Active Rooms Routes (Cloud Account Required)
  app.post('/api/rooms', requireAuth, requireCloudAccount, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const gameId = req.body?.gameId as GameId;
    if (!VALID_GAMES.has(gameId)) {
      res.status(400).json({
        ok: false,
        error: { code: 'INVALID_GAME', message: 'Invalid gameId requested.' },
      });
      return;
    }
    const matchFormat =
      typeof req.body?.matchFormat === 'string' ? req.body.matchFormat : 'standard';

    const room = roomManager.createPrivateRoom({
      host: toPlayerIdentity(user),
      gameId,
      matchFormat,
    });
    res.status(201).json({ ok: true, data: room });
  });

  app.post('/api/rooms/join', requireAuth, requireCloudAccount, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const roomCode = typeof req.body?.roomCode === 'string' ? req.body.roomCode.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{6}$/.test(roomCode)) {
      res.status(400).json({
        ok: false,
        error: {
          code: 'INVALID_ROOM_CODE',
          message: 'Enter a valid 6-character alphanumeric room code.',
        },
      });
      return;
    }

    const result = roomManager.joinPrivateRoomByCode({
      player: toPlayerIdentity(user),
      roomCode,
    });
    if (result.error) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, data: result.room });
  });

  app.get('/api/rooms/:roomId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const room = roomManager.getRoomSnapshot(String(req.params.roomId), user.userId);
    if (!room) {
      res.status(404).json({
        ok: false,
        error: { code: 'ROOM_NOT_FOUND', message: 'Room not found or access denied.' },
      });
      return;
    }
    res.json({ ok: true, data: room });
  });

  app.post('/api/rooms/:roomId/ready', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const ready = Boolean(req.body?.ready);
    const result = roomManager.setPlayerReady(String(req.params.roomId), user.userId, ready);
    if (result.error) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, data: result.room });
  });

  app.post('/api/rooms/:roomId/start', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const result = roomManager.startPrivateRoom(String(req.params.roomId), user.userId);
    if (result.error) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, data: result.room });
  });

  app.post('/api/rooms/:roomId/leave', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const result = roomManager.leaveRoom(String(req.params.roomId), user.userId);
    if (result.error) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, data: result.room });
  });

  app.post('/api/rooms/:roomId/rematch', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const result = roomManager.requestRematch(String(req.params.roomId), user.userId);
    if (result.error) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, data: result.room });
  });

  app.post('/api/rooms/:roomId/action', requireAuth, (req: AuthedRequest, res) => {
    const user = req.sessionUser!;
    const action = req.body?.action;
    if (!action || typeof action !== 'object' || typeof action.type !== 'string') {
      res.status(400).json({
        ok: false,
        error: { code: 'INVALID_ACTION', message: 'Malformed game action payload.' },
      });
      return;
    }
    const result = roomManager.performGameAction(
      String(req.params.roomId),
      user.userId,
      action,
    );
    if (result.error) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, data: result.room });
  });

  // HTTP + WebSocket Server on same port
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const wsContexts = new Set<WsClientContext>();

  const broadcastPresence = () => {
    const counts = roomManager.getPresenceCounts();
    const payload: WsServerMessage = {
      type: 'presence:update',
      ...counts,
    };
    for (const ctx of wsContexts) {
      if (ctx.userId) {
        sendWs(ctx.socket, payload);
      }
    }
  };

  roomManager.onRoomState((room: OnlineRoomSnapshot) => {
    const participantIds = new Set(room.seats.filter((s) => !s.isBot).map((s) => s.userId));
    for (const ctx of wsContexts) {
      if (!ctx.userId) continue;
      if (ctx.subscribedRooms.has(room.roomId) || participantIds.has(ctx.userId)) {
        sendWs(ctx.socket, { type: 'room:state', room });
      }
    }
  });

  roomManager.onTicketMatched((userId, ticketId, room) => {
    for (const ctx of wsContexts) {
      if (ctx.userId === userId) {
        ctx.subscribedRooms.add(room.roomId);
        sendWs(ctx.socket, { type: 'matchmaking:matched', ticketId, room });
      }
    }
    broadcastPresence();
  });

  roomManager.onMatchFinished((room) => {
    const winnerSeat = room.winnerSeatIndices[0];
    const winnerUserId =
      winnerSeat !== undefined && room.seats[winnerSeat] && !room.seats[winnerSeat].isBot
        ? room.seats[winnerSeat].userId
        : null;

    const durationSeconds =
      room.startedAt && room.endedAt
        ? Math.max(1, Math.round((room.endedAt - room.startedAt) / 1000))
        : 0;

    void persistenceStore.recordCompletedOnlineMatch({
      matchId: room.roomId,
      gameId: room.gameId,
      matchFormat: room.matchFormat,
      mode: room.mode,
      isBotMatch: room.isBotMatch,
      winnerUserId,
      playerUserIds: room.seats.filter((s) => !s.isBot).map((s) => s.userId),
      endedAt: room.endedAt ?? Date.now(),
      durationSeconds,
    });

    if (winnerUserId && room.mode === 'online_quick') {
      void persistenceStore.applyCoinReward(
        winnerUserId,
        `win_${room.roomId}_${winnerUserId}`,
        COIN_ECONOMY.ONLINE_MATCH_WIN_PAYOUT,
        'match_win_online',
        `Online ${room.gameId.toUpperCase()} victory payout (+${COIN_ECONOMY.ONLINE_MATCH_WIN_PAYOUT} coins)`,
      );
    }
  });

  const pushToUserSockets = (targetUserId: string, payload: WsServerMessage) => {
    for (const ctx of wsContexts) {
      if (ctx.userId === targetUserId) {
        sendWs(ctx.socket, payload);
      }
    }
  };

  roomManager.onInviteCancelled((invite) => {
    pushToUserSockets(invite.toUserId, {
      type: 'invite:cancelled',
      inviteId: invite.inviteId,
    });
  });

  app.get(
    '/api/invites/pending',
    requireAuth,
    requireCloudAccount,
    (req: AuthedRequest, res) => {
      const user = req.sessionUser!;
      const pending = roomManager.listPendingInvitesForUser(user.userId);
      res.json({ ok: true, data: pending });
    },
  );

  app.post(
    '/api/rooms/:roomId/invite',
    requireAuth,
    requireCloudAccount,
    async (req: AuthedRequest, res) => {
      const user = req.sessionUser!;
      const roomId = String(req.params.roomId);
      const targetUserId =
        typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
      if (!targetUserId) {
        res.status(400).json({
          ok: false,
          error: { code: 'INVALID_TARGET', message: 'Select a player to invite.' },
        });
        return;
      }

      const targetSummary = await persistenceStore.getUserPublicSummary(targetUserId);
      if (!targetSummary) {
        res.status(404).json({
          ok: false,
          error: { code: 'PLAYER_NOT_FOUND', message: 'Target player account not found.' },
        });
        return;
      }

      const result = roomManager.createDirectInvite({
        roomId,
        fromUser: {
          ...toPlayerIdentity(user),
          username: user.username,
        },
        toUserId: targetSummary.userId,
      });

      if (result.error || !result.invite) {
        res.status(400).json({
          ok: false,
          error: result.error ?? { code: 'INVITE_FAILED', message: 'Unable to send invite.' },
        });
        return;
      }

      pushToUserSockets(targetSummary.userId, {
        type: 'invite:received',
        invite: result.invite,
      });
      res.status(201).json({ ok: true, data: result.invite });
    },
  );

  app.post(
    '/api/invites/:inviteId/respond',
    requireAuth,
    requireCloudAccount,
    (req: AuthedRequest, res) => {
      const user = req.sessionUser!;
      const inviteId = String(req.params.inviteId);
      const action = req.body?.action === 'accept' ? 'accept' : req.body?.action === 'decline' ? 'decline' : null;
      if (!action) {
        res.status(400).json({
          ok: false,
          error: { code: 'INVALID_ACTION', message: 'Action must be accept or decline.' },
        });
        return;
      }

      const result = roomManager.respondToDirectInvite(inviteId, toPlayerIdentity(user), action);
      if (result.error) {
        res.status(400).json({ ok: false, error: result.error });
        return;
      }

      if (action === 'decline' && result.invite) {
        pushToUserSockets(result.invite.fromUserId, {
          type: 'invite:declined',
          inviteId: result.invite.inviteId,
          declinedByUserId: user.userId,
          declinedByName: user.displayName,
          roomId: result.invite.roomId,
        });
      }

      res.json({
        ok: true,
        data: {
          room: result.room,
          invite: result.invite,
        },
      });
    },
  );

  wss.on('connection', (socket) => {
    const ctx: WsClientContext = {
      socket,
      userId: null,
      subscribedRooms: new Set<string>(),
    };
    wsContexts.add(ctx);

    socket.on('message', (raw) => {
      let msg: WsClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as WsClientMessage;
      } catch {
        sendWs(socket, { type: 'auth:error', message: 'Malformed WebSocket payload.' });
        return;
      }

      if (msg.type === 'ping') {
        sendWs(socket, { type: 'pong', ts: Date.now() });
        return;
      }

      if (msg.type === 'auth') {
        const session = verifySessionToken(msg.token);
        if (!session) {
          sendWs(socket, { type: 'auth:error', message: 'Invalid or expired session token.' });
          return;
        }
        ctx.userId = session.userId;
        roomManager.setUserConnected(session.userId, true);
        sendWs(socket, { type: 'auth:ok', userId: session.userId });
        for (const invite of roomManager.listPendingInvitesForUser(session.userId)) {
          sendWs(socket, { type: 'invite:received', invite });
        }
        broadcastPresence();
        return;
      }

      if (!ctx.userId) {
        sendWs(socket, { type: 'auth:error', message: 'Authenticate socket before room actions.' });
        return;
      }

      if (msg.type === 'room:subscribe') {
        const snap = roomManager.getRoomSnapshot(msg.roomId, ctx.userId);
        if (!snap) {
          sendWs(socket, {
            type: 'room:error',
            roomId: msg.roomId,
            code: 'ROOM_NOT_FOUND',
            message: 'Room not found or unauthorized.',
          });
          return;
        }
        ctx.subscribedRooms.add(msg.roomId);
        sendWs(socket, { type: 'room:state', room: snap });
        return;
      }

      if (msg.type === 'room:ready') {
        const res = roomManager.setPlayerReady(msg.roomId, ctx.userId, Boolean(msg.ready));
        if (res.error) {
          sendWs(socket, {
            type: 'room:error',
            roomId: msg.roomId,
            code: res.error.code,
            message: res.error.message,
          });
        }
        return;
      }

      if (msg.type === 'room:start') {
        const res = roomManager.startPrivateRoom(msg.roomId, ctx.userId);
        if (res.error) {
          sendWs(socket, {
            type: 'room:error',
            roomId: msg.roomId,
            code: res.error.code,
            message: res.error.message,
          });
        }
        return;
      }

      if (msg.type === 'room:leave') {
        ctx.subscribedRooms.delete(msg.roomId);
        const res = roomManager.leaveRoom(msg.roomId, ctx.userId);
        if (res.error) {
          sendWs(socket, {
            type: 'room:error',
            roomId: msg.roomId,
            code: res.error.code,
            message: res.error.message,
          });
        }
        broadcastPresence();
        return;
      }

      if (msg.type === 'room:rematch') {
        const res = roomManager.requestRematch(msg.roomId, ctx.userId);
        if (res.error) {
          sendWs(socket, {
            type: 'room:error',
            roomId: msg.roomId,
            code: res.error.code,
            message: res.error.message,
          });
        }
        return;
      }

      if (msg.type === 'room:chat') {
        if (typeof msg.roomId !== 'string' || typeof msg.text !== 'string') return;
        const snap = roomManager.getRoomSnapshot(msg.roomId, ctx.userId);
        if (!snap) return;
        const cleaned = msg.text.replace(/\s+/g, ' ').trim().slice(0, 120);
        if (!cleaned) return;

        const senderSeat = snap.seats.find((s) => !s.isBot && s.userId === ctx.userId);
        const chatMsg: MatchChatMessage = {
          id: `chat_${crypto.randomUUID()}`,
          senderUserId: ctx.userId,
          senderName: senderSeat?.displayName ?? 'Player',
          senderAvatarKey: senderSeat?.avatarKey ?? 'royal_crown',
          text: cleaned,
          sentAt: Date.now(),
        };

        const participantIds = new Set(
          snap.seats.filter((s) => !s.isBot).map((s) => s.userId),
        );
        for (const peer of wsContexts) {
          if (!peer.userId) continue;
          if (peer.subscribedRooms.has(snap.roomId) || participantIds.has(peer.userId)) {
            sendWs(peer.socket, {
              type: 'room:chat',
              roomId: snap.roomId,
              message: chatMsg,
            });
          }
        }
        return;
      }

      if (msg.type === 'game:action') {
        const res = roomManager.performGameAction(msg.roomId, ctx.userId, msg.action);
        if (res.error) {
          sendWs(socket, {
            type: 'room:error',
            roomId: msg.roomId,
            code: res.error.code,
            message: res.error.message,
          });
        }
      }
    });

    socket.on('close', () => {
      wsContexts.delete(ctx);
      if (ctx.userId) {
        const stillOpen = Array.from(wsContexts).some((c) => c.userId === ctx.userId);
        if (!stillOpen) {
          roomManager.setUserConnected(ctx.userId, false);
        }
        broadcastPresence();
      }
    });
  });

  // Frontend middleware (Vite in dev, dist/ static in prod)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1h',
        etag: true,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader(
              'Cache-Control',
              filePath.includes(`${path.sep}src${path.sep}assets${path.sep}`)
                ? 'public, max-age=604800'
                : 'public, max-age=31536000, immutable',
            );
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  let noonTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleNextNoonRefresh = () => {
    const nextNoonAt = persistenceStore.getNextLeaderboardNoonTimestamp();
    const delayMs = Math.max(1000, nextNoonAt - Date.now());
    // Clamp below 2^31 - 1 (~24.8 days) per Node.js setTimeout limit
    const clampedDelay = Math.min(delayMs, 2_147_483_647);
    noonTimer = setTimeout(() => {
      void persistenceStore.refreshDailyLeaderboardSnapshots().finally(() => {
        scheduleNextNoonRefresh();
      });
    }, clampedDelay);
    noonTimer.unref?.();
  };
  scheduleNextNoonRefresh();
  httpServer.on('close', () => {
    if (noonTimer) {
      clearTimeout(noonTimer);
      noonTimer = null;
    }
  });

  return { app, httpServer, wss };
}

const isMainEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve('server.ts');

if (isMainEntry) {
  const port = Number(process.env.PORT) || 3000;
  createBoardVerseServer()
    .then(({ httpServer }) => {
      httpServer.listen(port, '0.0.0.0', () => {
        console.log(`BoardVerse full-stack server running on http://0.0.0.0:${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start BoardVerse server:', err);
      process.exit(1);
    });
}
