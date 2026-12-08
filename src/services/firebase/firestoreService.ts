import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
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

const FIRESTORE_AVATAR_FALLBACK: Partial<Record<AvatarKey, AvatarKey>> = {
  shadow_ninja: 'obsidian_knight',
  cyber_bot: 'sapphire_rook',
  astro_voyager: 'violet_falcon',
  mystic_wizard: 'violet_falcon',
  arctic_wolf: 'slate_tiger',
  bamboo_panda: 'emerald_dice',
  ember_fox: 'crimson_striker',
  midnight_cat: 'slate_tiger',
  crimson_samurai: 'crimson_striker',
  pirate_captain: 'sapphire_rook',
  sun_pharaoh: 'royal_crown',
  street_dj: 'violet_falcon',
  sakura_archer: 'golden_queen',
  inferno_dragon: 'crimson_striker',
  forest_owl: 'emerald_dice',
  golden_chef: 'royal_crown',
};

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
let sessionConnectionChecked = false;

function createFirestoreInstance(app: FirebaseApp): Firestore {
  const databaseId = firebaseConfig.firestoreDatabaseId;
  try {
    if (typeof window !== 'undefined' && typeof indexedDB !== 'undefined') {
      return initializeFirestore(
        app,
        {
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
        },
        databaseId,
      );
    }
  } catch {
    // Fallback if already initialized during Vite HMR or unsupported browser context
  }
  return getFirestore(app, databaseId);
}

function ensureFirebaseClients(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!hasValidFirebaseConfig()) return null;
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    // Pass explicit firestoreDatabaseId with IndexedDB persistent local cache to minimize egress
    cachedDb = createFirestoreInstance(cachedApp);
  }
  if (!initializedListeners && typeof window !== 'undefined') {
    initializedListeners = true;
    onAuthStateChanged(cachedAuth, (user) => {
      authReady = true;
      currentFirebaseUser = user;
      if (
        user &&
        user.emailVerified &&
        !sessionConnectionChecked &&
        navigator.onLine !== false
      ) {
        sessionConnectionChecked = true;
        void testConnection();
      }
    });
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
  if (VALID_AVATARS.has(raw)) return raw;
  return FIRESTORE_AVATAR_FALLBACK[raw] ?? 'royal_crown';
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

interface FirestoreLocalSyncMeta {
  profileDocExists?: boolean;
  profileSig?: string;
  lbDocExists?: boolean;
  lbSig?: string;
  lbNoonCycleKey?: string;
}

function getTwelveHourCycleKey(nowMs = Date.now()): string {
  const now = new Date(nowMs);
  const slotHour = now.getHours() >= 12 ? 12 : 0;
  const activeSlot = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    slotHour,
    0,
    0,
    0,
  );
  const y = activeSlot.getFullYear();
  const m = String(activeSlot.getMonth() + 1).padStart(2, '0');
  const d = String(activeSlot.getDate()).padStart(2, '0');
  const h = String(slotHour).padStart(2, '0');
  return `${y}-${m}-${d}T${h}:00`;
}

function readSyncMeta(uid: string): FirestoreLocalSyncMeta {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(`bv_fs_sync_v1_${uid}`);
    if (!raw) return {};
    return JSON.parse(raw) as FirestoreLocalSyncMeta;
  } catch {
    return {};
  }
}

function writeSyncMeta(uid: string, patch: Partial<FirestoreLocalSyncMeta>): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const prev = readSyncMeta(uid);
    window.localStorage.setItem(`bv_fs_sync_v1_${uid}`, JSON.stringify({ ...prev, ...patch }));
  } catch {
    // Ignore storage quota issues
  }
}

function readSyncedMatchIds(uid: string): Set<string> {
  if (typeof window === 'undefined' || !window.localStorage) return new Set();
  try {
    const raw = window.localStorage.getItem(`bv_fs_matches_v1_${uid}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function markMatchIdSynced(uid: string, matchId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const set = readSyncedMatchIds(uid);
    set.add(matchId);
    const trimmed = Array.from(set).slice(-200);
    window.localStorage.setItem(`bv_fs_matches_v1_${uid}`, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota issues
  }
}

function isNotFoundFirestoreError(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  if (code === 'not-found') return true;
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return msg.includes('no document to update') || msg.includes('not-found');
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
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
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
    const meta = readSyncMeta(uid);
    if (sig === this.lastProfileSignature || sig === meta.profileSig) {
      this.lastProfileSignature = sig;
      return true;
    }

    const docPath = `users/${uid}`;
    const docRef = doc(clients.db, 'users', uid);

    let existsSnapshot = Boolean(meta.profileDocExists);
    if (!existsSnapshot) {
      try {
        const snap = await getDoc(docRef);
        existsSnapshot = snap.exists();
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, docPath);
      }
    }

    const updateFields = {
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
    };

    try {
      if (!existsSnapshot) {
        await setDoc(docRef, {
          ...payloadBase,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        try {
          await updateDoc(docRef, updateFields);
        } catch (updateErr) {
          if (isNotFoundFirestoreError(updateErr)) {
            await setDoc(docRef, {
              ...payloadBase,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            throw updateErr;
          }
        }
      }
      this.lastProfileSignature = sig;
      writeSyncMeta(uid, { profileDocExists: true, profileSig: sig });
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
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    const user = currentFirebaseUser ?? clients.auth.currentUser;
    if (!user || !user.emailVerified) return false;

    const uid = sanitizeId(user.uid, '');
    if (!uid || uid.length < 6) return false;

    const matchId = sanitizeId(match.id, `m_${Math.round(match.endedAt)}`);
    if (readSyncedMatchIds(uid).has(matchId)) return true;

    // Master Gate prerequisite: parent /users/{uid} must exist before creating subcollection match
    await this.syncUserProfileAndSettings(profile, settings);

    const docPath = `users/${uid}/matches/${matchId}`;
    const docRef = doc(clients.db, 'users', uid, 'matches', matchId);

    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        markMatchIdSynced(uid, matchId);
        return true;
      }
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
      markMatchIdSynced(uid, matchId);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }

  async syncLeaderboardProfile(
    profile: PlayerProfile,
    gameStats: GameStatsRecord[],
    coinsBalance: number | null,
    options?: { forceFirstOnlineSync?: boolean },
  ): Promise<boolean> {
    const clients = ensureFirebaseClients();
    if (!clients) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    const user = currentFirebaseUser ?? clients.auth.currentUser;
    if (!user || !user.emailVerified) return false;

    const uid = sanitizeId(user.uid, '');
    if (!uid || uid.length < 6) return false;

    const cycleKey = getTwelveHourCycleKey();
    const meta = readSyncMeta(uid);
    const isForcedFirstSync = Boolean(options?.forceFirstOnlineSync && !meta.lbDocExists);
    // 12-hour cadence (00:00 / 12:00): sync at most once per 12h cycle, plus 1 immediate sync on 1st online match
    if (!isForcedFirstSync && meta.lbDocExists && meta.lbNoonCycleKey === cycleKey) {
      return true;
    }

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
    if (!isForcedFirstSync && (sig === this.lastLeaderboardSignature || sig === meta.lbSig)) {
      this.lastLeaderboardSignature = sig;
      writeSyncMeta(uid, { lbNoonCycleKey: cycleKey });
      return true;
    }

    const docPath = `leaderboard_profiles/${uid}`;
    const docRef = doc(clients.db, 'leaderboard_profiles', uid);

    let existsSnapshot = Boolean(meta.lbDocExists);
    if (!existsSnapshot) {
      try {
        const snap = await getDoc(docRef);
        existsSnapshot = snap.exists();
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, docPath);
      }
    }

    const updateFields = {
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
    };

    try {
      if (!existsSnapshot) {
        await setDoc(docRef, {
          ...payloadBase,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        try {
          await updateDoc(docRef, updateFields);
        } catch (updateErr) {
          if (isNotFoundFirestoreError(updateErr)) {
            await setDoc(docRef, {
              ...payloadBase,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            throw updateErr;
          }
        }
      }
      this.lastLeaderboardSignature = sig;
      writeSyncMeta(uid, {
        lbDocExists: true,
        lbSig: sig,
        lbNoonCycleKey: cycleKey,
      });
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
