import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';
import { normalizeCountryCode } from '../../shared/constants/economy';
import type {
  AvatarKey,
  GameStatsRecord,
  MatchHistoryRecord,
  PlayerProfile,
  UserSettings,
} from '../../shared/types/domain';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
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

// Validation constants synchronized verbatim with firebase-blueprint.json
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const USERNAME_REGEX = /^[a-z0-9_]+$/;
const COUNTRY_REGEX = /^[A-Z0-9]+$/;

function hasValidFirebaseConfig(): boolean {
  const cfg = firebaseConfig as Record<string, unknown>;
  return (
    typeof cfg?.projectId === 'string' &&
    cfg.projectId.length > 0 &&
    cfg.projectId !== 'remixed-project-id' &&
    typeof cfg?.apiKey === 'string' &&
    cfg.apiKey.length > 0 &&
    typeof cfg?.firestoreDatabaseId === 'string' &&
    cfg.firestoreDatabaseId.length > 0
  );
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let authReady = false;
let currentFirebaseUser: User | null = null;
let initializedListeners = false;

function ensureFirebaseClients(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!hasValidFirebaseConfig()) return null;
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    // Pass explicit firestoreDatabaseId rather than relying on (default)
    cachedDb = getFirestore(cachedApp, firebaseConfig.firestoreDatabaseId);
  }
  if (!initializedListeners && typeof window !== 'undefined') {
    initializedListeners = true;
    onAuthStateChanged(cachedAuth, (user) => {
      authReady = true;
      currentFirebaseUser = user;
    });
    void testConnection();
  }
  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

export function getFirestoreClient(): Firestore | null {
  return ensureFirebaseClients()?.db ?? null;
}

export function getFirebaseAuthClient(): Auth | null {
  return ensureFirebaseClients()?.auth ?? null;
}

export async function testConnection(): Promise<void> {
  const clients = ensureFirebaseClients();
  if (!clients) return;
  try {
    await getDocFromServer(doc(clients.db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const authInstance = ensureFirebaseClients()?.auth ?? null;
  const user = authInstance?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (cleaned.length >= 3 && ID_REGEX.test(cleaned)) return cleaned;
  return fallback;
}

function sanitizeDisplayName(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 28);
  return trimmed.length >= 2 ? trimmed : 'BoardVerse Player';
}

function sanitizeUsername(raw: string, uid: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .slice(0, 20);
  if (cleaned.length >= 3 && USERNAME_REGEX.test(cleaned)) return cleaned;
  return `player_${uid.slice(0, 6).toLowerCase().replace(/[^a-z0-9]/g, '0')}`;
}

function sanitizeAvatarKey(raw: AvatarKey): AvatarKey {
  return VALID_AVATARS.has(raw) ? raw : 'royal_crown';
}

function sanitizeCountryCode(raw: string): string {
  const normalized = normalizeCountryCode(raw).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return normalized.length >= 2 && COUNTRY_REGEX.test(normalized) ? normalized : 'GLOBAL';
}

export function isFirestoreAuthenticated(): boolean {
  const clients = ensureFirebaseClients();
  if (!clients) return false;
  const user = currentFirebaseUser ?? clients.auth.currentUser;
  return Boolean(authReady ? user && user.emailVerified : user && user.emailVerified);
}

class FirestoreSyncService {
  private lastProfileSignature = '';
  private lastLeaderboardSignature = '';

  init(): void {
    ensureFirebaseClients();
  }

  async syncUserProfileAndSettings(
    profile: PlayerProfile,
    settings: UserSettings,
  ): Promise<boolean> {
    const clients = ensureFirebaseClients();
    if (!clients) return false;
    const user = currentFirebaseUser ?? clients.auth.currentUser;
    if (!user || !user.emailVerified || !user.email) return false;

    const uid = sanitizeId(user.uid, '');
    if (!uid || uid.length < 6) return false;

    const payloadBase = {
      uid,
      email: user.email.trim().slice(0, 160),
      displayName: sanitizeDisplayName(profile.displayName),
      username: sanitizeUsername(profile.username, uid),
      avatarKey: sanitizeAvatarKey(profile.avatarKey),
      countryCode: sanitizeCountryCode(profile.countryCode),
      soundEnabled: Boolean(settings.soundEnabled),
      musicEnabled: Boolean(settings.musicEnabled),
      vibrationEnabled: Boolean(settings.vibrationEnabled),
      animationIntensity: settings.animationIntensity,
      reducedMotion: Boolean(settings.reducedMotion),
      themeMode: settings.themeMode,
      languageCode: settings.languageCode,
    };

    const sig = JSON.stringify(payloadBase);
    if (sig === this.lastProfileSignature) return true;

    const docPath = `users/${uid}`;
    const docRef = doc(clients.db, 'users', uid);

    let existsSnapshot = false;
    try {
      const snap = await getDoc(docRef);
      existsSnapshot = snap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }

    try {
      if (!existsSnapshot) {
        await setDoc(docRef, {
          ...payloadBase,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(docRef, {
          email: payloadBase.email,
          displayName: payloadBase.displayName,
          username: payloadBase.username,
          avatarKey: payloadBase.avatarKey,
          countryCode: payloadBase.countryCode,
          soundEnabled: payloadBase.soundEnabled,
          musicEnabled: payloadBase.musicEnabled,
          vibrationEnabled: payloadBase.vibrationEnabled,
          animationIntensity: payloadBase.animationIntensity,
          reducedMotion: payloadBase.reducedMotion,
          themeMode: payloadBase.themeMode,
          languageCode: payloadBase.languageCode,
          updatedAt: serverTimestamp(),
        });
      }
      this.lastProfileSignature = sig;
      return true;
    } catch (error) {
      handleFirestoreError(
        error,
        existsSnapshot ? OperationType.UPDATE : OperationType.CREATE,
        docPath,
      );
    }
  }

  async syncCompletedMatch(
    profile: PlayerProfile,
    settings: UserSettings,
    match: MatchHistoryRecord,
  ): Promise<boolean> {
    const clients = ensureFirebaseClients();
    if (!clients) return false;
    const user = currentFirebaseUser ?? clients.auth.currentUser;
    if (!user || !user.emailVerified) return false;

    const uid = sanitizeId(user.uid, '');
    if (!uid || uid.length < 6) return false;

    // Master Gate prerequisite: parent /users/{uid} must exist before creating subcollection match
    await this.syncUserProfileAndSettings(profile, settings);

    const matchId = sanitizeId(match.id, `m_${Math.round(match.endedAt)}`);
    const docPath = `users/${uid}/matches/${matchId}`;
    const docRef = doc(clients.db, 'users', uid, 'matches', matchId);

    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }

    const opponentName =
      match.opponentName.trim().replace(/\s+/g, ' ').slice(0, 36) || 'Opponent';
    const matchFormat = match.matchFormat.trim().slice(0, 24) || 'standard';

    try {
      await setDoc(docRef, {
        matchId,
        ownerId: uid,
        gameId: match.gameId,
        mode: match.mode,
        matchFormat,
        opponentName,
        opponentIsBot: Boolean(match.opponentIsBot),
        outcome: match.outcome,
        durationSeconds: Math.max(0, Math.min(86400, Math.round(match.durationSeconds))),
        coinsSpent: Math.max(0, Math.min(100000, Math.round(match.coinsSpent))),
        coinsEarned: Math.max(0, Math.min(100000, Math.round(match.coinsEarned))),
        endedAtMs: Math.max(0, Math.round(match.endedAt)),
        createdAt: serverTimestamp(),
      });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }

  async syncLeaderboardProfile(
    profile: PlayerProfile,
    gameStats: GameStatsRecord[],
    coinsBalance: number | null,
  ): Promise<boolean> {
    const clients = ensureFirebaseClients();
    if (!clients) return false;
    const user = currentFirebaseUser ?? clients.auth.currentUser;
    if (!user || !user.emailVerified) return false;

    const uid = sanitizeId(user.uid, '');
    if (!uid || uid.length < 6) return false;

    const wins = gameStats.reduce((sum, s) => sum + s.wins, 0);
    const losses = gameStats.reduce((sum, s) => sum + s.losses, 0);
    const draws = gameStats.reduce((sum, s) => sum + s.draws, 0);
    const matchesPlayed = gameStats.reduce((sum, s) => sum + s.matchesPlayed, 0);
    const points = Math.max(0, Math.min(10_000_000, wins * 15 + draws * 6 + losses * 2));

    const payloadBase = {
      uid,
      displayName: sanitizeDisplayName(profile.displayName),
      username: sanitizeUsername(profile.username, uid),
      avatarKey: sanitizeAvatarKey(profile.avatarKey),
      countryCode: sanitizeCountryCode(profile.countryCode),
      points,
      wins: Math.max(0, Math.min(1_000_000, wins)),
      losses: Math.max(0, Math.min(1_000_000, losses)),
      draws: Math.max(0, Math.min(1_000_000, draws)),
      matchesPlayed: Math.max(0, Math.min(1_000_000, matchesPlayed)),
      coinsBalance: Math.max(0, Math.min(10_000_000, Math.round(coinsBalance ?? 0))),
    };

    const sig = JSON.stringify(payloadBase);
    if (sig === this.lastLeaderboardSignature) return true;

    const docPath = `leaderboard_profiles/${uid}`;
    const docRef = doc(clients.db, 'leaderboard_profiles', uid);

    let existsSnapshot = false;
    try {
      const snap = await getDoc(docRef);
      existsSnapshot = snap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }

    try {
      if (!existsSnapshot) {
        await setDoc(docRef, {
          ...payloadBase,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(docRef, {
          displayName: payloadBase.displayName,
          username: payloadBase.username,
          avatarKey: payloadBase.avatarKey,
          countryCode: payloadBase.countryCode,
          points: payloadBase.points,
          wins: payloadBase.wins,
          losses: payloadBase.losses,
          draws: payloadBase.draws,
          matchesPlayed: payloadBase.matchesPlayed,
          coinsBalance: payloadBase.coinsBalance,
          updatedAt: serverTimestamp(),
        });
      }
      this.lastLeaderboardSignature = sig;
      return true;
    } catch (error) {
      handleFirestoreError(
        error,
        existsSnapshot ? OperationType.UPDATE : OperationType.CREATE,
        docPath,
      );
    }
  }
}

export const firestoreSyncService = new FirestoreSyncService();
