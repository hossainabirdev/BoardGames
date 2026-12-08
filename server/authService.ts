import crypto from 'node:crypto';
import { normalizeCountryCode } from '../src/shared/constants/economy';
import type { AvatarKey, WalletSnapshot } from '../src/shared/types/domain';
import { persistenceStore, type StoredUserAccount } from './persistenceStore';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const GUEST_TTL_MS = 24 * 60 * 60 * 1000;

// In-memory cryptographic fallback when SESSION_SECRET env var is unset
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SESSION_SECRET;
}

const VALID_AVATARS = new Set<AvatarKey>([
  'royal_crown',
  'obsidian_knight',
  'crimson_striker',
  'emerald_dice',
  'sapphire_rook',
  'golden_queen',
  'violet_falcon',
  'slate_tiger',
]);

export interface AuthenticatedSession {
  userId: string;
  email: string | null;
  username: string;
  displayName: string;
  avatarKey: AvatarKey;
  countryCode: string;
  isGuest: boolean;
  exp: number;
}

interface TokenPayload {
  sub: string;
  email: string | null;
  username: string;
  displayName: string;
  avatarKey: AvatarKey;
  countryCode: string;
  guest: boolean;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64').toString('utf8');
}

export function issueSignedTokenForSession(session: AuthenticatedSession): string {
  return signTokenPayload({
    sub: session.userId,
    email: session.email,
    username: session.username,
    displayName: session.displayName,
    avatarKey: session.avatarKey,
    countryCode: session.countryCode,
    guest: session.isGuest,
    iat: Date.now(),
    exp: session.exp,
  });
}

function signTokenPayload(payload: TokenPayload): string {
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest();
  return `${encoded}.${base64UrlEncode(sig)}`;
}

export function verifySessionToken(token: string | undefined | null): AuthenticatedSession | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSigBuf = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest();
  const expectedSigStr = base64UrlEncode(expectedSigBuf);

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSigStr, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as TokenPayload;
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return {
      userId: parsed.sub,
      email: parsed.email ?? null,
      username: parsed.username,
      displayName: parsed.displayName,
      avatarKey: VALID_AVATARS.has(parsed.avatarKey) ? parsed.avatarKey : 'royal_crown',
      countryCode: normalizeCountryCode(parsed.countryCode),
      isGuest: Boolean(parsed.guest),
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function hashPassword(password: string, existingSalt?: string): {
  salt: string;
  hash: string;
} {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string,
): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function sanitizeDisplayName(raw: unknown): string {
  const cleaned = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  return cleaned.slice(0, 28);
}

export function sanitizeUsername(raw: unknown, fallbackSeed = 'player'): string {
  const cleaned =
    typeof raw === 'string'
      ? raw
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '')
          .slice(0, 20)
      : '';
  if (cleaned.length >= 3) return cleaned;
  const suffix = crypto.randomInt(1000, 9999);
  return `${fallbackSeed.replace(/[^a-z0-9_]/g, '').slice(0, 12) || 'player'}_${suffix}`;
}

async function allocateUniqueUsername(raw: unknown, fallbackSeed = 'player'): Promise<string> {
  const base = sanitizeUsername(raw, fallbackSeed);
  if (!(await persistenceStore.isUsernameTaken(base))) {
    return base;
  }
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const suffix = String(crypto.randomInt(100, 9999));
    const candidate = `${base.slice(0, 20 - suffix.length - 1)}_${suffix}`;
    if (!(await persistenceStore.isUsernameTaken(candidate))) {
      return candidate;
    }
  }
  return `${base.slice(0, 11)}_${crypto.randomUUID().slice(0, 8)}`;
}

export function sanitizeAvatarKey(raw: unknown): AvatarKey {
  if (typeof raw === 'string' && VALID_AVATARS.has(raw as AvatarKey)) {
    return raw as AvatarKey;
  }
  return 'royal_crown';
}

export function validateEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  if (email.length < 5 || email.length > 160) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export async function registerCloudAccount(input: {
  email: unknown;
  password: unknown;
  displayName?: unknown;
  username?: unknown;
  avatarKey?: unknown;
  countryCode?: unknown;
}): Promise<{ token: string; user: AuthenticatedSession; wallet: WalletSnapshot }> {
  const email = validateEmail(input.email);
  if (!email) {
    throw new AuthError('INVALID_EMAIL', 'Please provide a valid email address.', 400);
  }
  if (typeof input.password !== 'string' || input.password.length < 8 || input.password.length > 128) {
    throw new AuthError(
      'INVALID_PASSWORD',
      'Password must be between 8 and 128 characters.',
      400,
    );
  }

  const existing = await persistenceStore.findUserByEmail(email);
  if (existing) {
    throw new AuthError(
      'EMAIL_EXISTS',
      'An account with this email already exists. Please sign in.',
      409,
    );
  }

  const localPart = email.split('@')[0] || 'player';
  const displayName = sanitizeDisplayName(input.displayName) || localPart.slice(0, 20);
  const username = await allocateUniqueUsername(input.username, localPart);
  const avatarKey = sanitizeAvatarKey(input.avatarKey);
  const countryCode = normalizeCountryCode(input.countryCode);
  const { salt, hash } = hashPassword(input.password);
  const now = Date.now();
  const userId = `usr_${crypto.randomUUID()}`;

  const account: StoredUserAccount = {
    userId,
    email,
    username,
    displayName,
    avatarKey,
    countryCode,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: now,
    updatedAt: now,
  };

  const wallet = await persistenceStore.createUser(account);

  const nowSession: AuthenticatedSession = {
    userId,
    email,
    username,
    displayName,
    avatarKey,
    countryCode,
    isGuest: false,
    exp: now + SESSION_TTL_MS,
  };

  const token = issueSignedTokenForSession(nowSession);

  return { token, user: nowSession, wallet };
}

export async function loginCloudAccount(input: {
  email: unknown;
  password: unknown;
}): Promise<{ token: string; user: AuthenticatedSession; wallet: WalletSnapshot }> {
  const rawIdentifier = typeof input.email === 'string' ? input.email.trim() : '';
  if (!rawIdentifier || typeof input.password !== 'string' || input.password.length === 0) {
    throw new AuthError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
  }

  const account = await persistenceStore.findUserByEmailOrUsername(rawIdentifier);
  if (!account || !verifyPassword(input.password, account.passwordSalt, account.passwordHash)) {
    throw new AuthError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
  }

  const wallet = await persistenceStore.activateLoginTrialIfEligible(account.userId);
  const now = Date.now();
  const session: AuthenticatedSession = {
    userId: account.userId,
    email: account.email,
    username: account.username,
    displayName: account.displayName,
    avatarKey: account.avatarKey,
    countryCode: normalizeCountryCode(account.countryCode),
    isGuest: false,
    exp: now + SESSION_TTL_MS,
  };

  const token = issueSignedTokenForSession(session);

  return { token, user: session, wallet };
}

export function issueGuestOnlineSession(input: {
  playerId?: unknown;
  displayName?: unknown;
  username?: unknown;
  avatarKey?: unknown;
  countryCode?: unknown;
}): { token: string; user: AuthenticatedSession } {
  const now = Date.now();
  const rawId = typeof input.playerId === 'string' ? input.playerId.trim() : '';
  const validId = /^bv_[a-zA-Z0-9_-]{4,48}$/.test(rawId)
    ? rawId
    : `bv_${crypto.randomUUID()}`;
  const displayName = sanitizeDisplayName(input.displayName) || 'BoardVerse Guest';
  const username = sanitizeUsername(input.username, 'guest');
  const avatarKey = sanitizeAvatarKey(input.avatarKey);
  const countryCode = normalizeCountryCode(input.countryCode);

  const session: AuthenticatedSession = {
    userId: validId,
    email: null,
    username,
    displayName,
    avatarKey,
    countryCode,
    isGuest: true,
    exp: now + GUEST_TTL_MS,
  };

  const token = issueSignedTokenForSession(session);

  return { token, user: session };
}

const RESET_TTL_MS = 15 * 60 * 1000;
const pendingResets = new Map<
  string,
  { codeHash: string; userId: string; expiresAt: number; attempts: number }
>();

export async function requestPasswordReset(input: { email: unknown }): Promise<{
  email: string;
  deliveryMode: 'email' | 'local_preview';
  expiresInMinutes: number;
  previewCode?: string;
}> {
  const email = validateEmail(input.email);
  if (!email) {
    throw new AuthError('INVALID_EMAIL', 'Please enter a valid registered email address.', 400);
  }

  const account = await persistenceStore.findUserByEmail(email);
  if (!account) {
    throw new AuthError(
      'EMAIL_NOT_FOUND',
      'No cloud account was found with this email address.',
      404,
    );
  }

  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  pendingResets.set(email, {
    codeHash,
    userId: account.userId,
    expiresAt: Date.now() + RESET_TTL_MS,
    attempts: 0,
  });

  // When an external transactional Email API key is configured later, email dispatch hooks here.
  return {
    email,
    deliveryMode: 'local_preview',
    expiresInMinutes: 15,
    previewCode: code,
  };
}

export async function confirmPasswordReset(input: {
  email: unknown;
  resetCode: unknown;
  newPassword: unknown;
}): Promise<{ token: string; user: AuthenticatedSession; wallet: WalletSnapshot }> {
  const email = validateEmail(input.email);
  if (!email) {
    throw new AuthError('INVALID_EMAIL', 'Enter a valid email address.', 400);
  }
  const code = typeof input.resetCode === 'string' ? input.resetCode.trim() : '';
  if (!/^\d{6}$/.test(code)) {
    throw new AuthError('INVALID_RESET_CODE', 'Enter the 6-digit verification code.', 400);
  }
  if (
    typeof input.newPassword !== 'string' ||
    input.newPassword.length < 8 ||
    input.newPassword.length > 128
  ) {
    throw new AuthError(
      'INVALID_PASSWORD',
      'New password must be between 8 and 128 characters.',
      400,
    );
  }

  const entry = pendingResets.get(email);
  if (!entry || entry.expiresAt < Date.now()) {
    pendingResets.delete(email);
    throw new AuthError(
      'RESET_CODE_EXPIRED',
      'Reset code is missing or expired. Request a fresh code.',
      400,
    );
  }

  entry.attempts += 1;
  if (entry.attempts > 5) {
    pendingResets.delete(email);
    throw new AuthError(
      'TOO_MANY_ATTEMPTS',
      'Too many invalid code attempts. Request a new reset code.',
      429,
    );
  }

  const candidateHash = crypto.createHash('sha256').update(code).digest('hex');
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(entry.codeHash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new AuthError('INVALID_RESET_CODE', 'Incorrect 6-digit verification code.', 400);
  }

  pendingResets.delete(email);
  const { salt, hash } = hashPassword(input.newPassword);
  const updated = await persistenceStore.updateUserPassword(entry.userId, salt, hash);
  const account = updated ? await persistenceStore.findUserById(entry.userId) : null;
  if (!account) {
    throw new AuthError('ACCOUNT_NOT_FOUND', 'Account could not be updated.', 404);
  }

  const wallet = await persistenceStore.activateLoginTrialIfEligible(account.userId);
  const now = Date.now();
  const session: AuthenticatedSession = {
    userId: account.userId,
    email: account.email,
    username: account.username,
    displayName: account.displayName,
    avatarKey: account.avatarKey,
    countryCode: normalizeCountryCode(account.countryCode),
    isGuest: false,
    exp: now + SESSION_TTL_MS,
  };
  return {
    token: issueSignedTokenForSession(session),
    user: session,
    wallet,
  };
}

export async function loginOrRegisterVerifiedGoogleUser(input: {
  email: string;
  displayName?: string;
  avatarKey?: AvatarKey;
  countryCode?: string;
}): Promise<{
  token: string;
  user: AuthenticatedSession;
  wallet: WalletSnapshot;
  isNewAccount: boolean;
}> {
  const email = validateEmail(input.email);
  if (!email) {
    throw new AuthError('INVALID_GOOGLE_EMAIL', 'Google account did not supply a valid email.', 400);
  }

  const existing = await persistenceStore.findUserByEmail(email);
  const now = Date.now();

  if (existing) {
    const wallet = await persistenceStore.activateLoginTrialIfEligible(existing.userId);
    const session: AuthenticatedSession = {
      userId: existing.userId,
      email: existing.email,
      username: existing.username,
      displayName: existing.displayName,
      avatarKey: existing.avatarKey,
      countryCode: normalizeCountryCode(existing.countryCode),
      isGuest: false,
      exp: now + SESSION_TTL_MS,
    };
    return {
      token: issueSignedTokenForSession(session),
      user: session,
      wallet,
      isNewAccount: false,
    };
  }

  const localPart = email.split('@')[0] || 'player';
  const displayName = sanitizeDisplayName(input.displayName) || localPart.slice(0, 20);
  const username = await allocateUniqueUsername(undefined, localPart);
  const avatarKey = sanitizeAvatarKey(input.avatarKey);
  const countryCode = normalizeCountryCode(input.countryCode);
  const randomSecret = crypto.randomBytes(24).toString('hex');
  const { salt, hash } = hashPassword(randomSecret);
  const userId = `usr_${crypto.randomUUID()}`;

  const account: StoredUserAccount = {
    userId,
    email,
    username,
    displayName,
    avatarKey,
    countryCode,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: now,
    updatedAt: now,
  };
  const wallet = await persistenceStore.createUser(account);
  const session: AuthenticatedSession = {
    userId,
    email,
    username,
    displayName,
    avatarKey,
    countryCode,
    isGuest: false,
    exp: now + SESSION_TTL_MS,
  };
  return {
    token: issueSignedTokenForSession(session),
    user: session,
    wallet,
    isNewAccount: true,
  };
}

export class AuthError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}
