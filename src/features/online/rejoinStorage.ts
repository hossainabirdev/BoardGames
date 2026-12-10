import type { GameId } from '../../shared/types/domain';

export const REJOIN_WINDOW_MS = 30_000;
const STORAGE_KEY = 'boardgames_active_online_match_v1';

export interface SavedActiveOnlineMatch {
  roomId: string;
  gameId: GameId;
  matchFormat: string;
  mode: 'online_quick' | 'online_private';
  opponentName: string;
  userId: string;
  lastActiveAt: number;
}

export function saveActiveOnlineMatch(
  match: Omit<SavedActiveOnlineMatch, 'lastActiveAt'> & { lastActiveAt?: number },
): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: SavedActiveOnlineMatch = {
      ...match,
      lastActiveAt: match.lastActiveAt ?? Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function touchActiveOnlineMatch(roomId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getSavedActiveOnlineMatch();
    if (!current) return;
    if (roomId && current.roomId !== roomId) return;
    current.lastActiveAt = Date.now();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage failures
  }
}

export function getSavedActiveOnlineMatch(): SavedActiveOnlineMatch | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedActiveOnlineMatch> | null;
    if (
      !parsed ||
      typeof parsed.roomId !== 'string' ||
      typeof parsed.gameId !== 'string' ||
      typeof parsed.userId !== 'string' ||
      typeof parsed.lastActiveAt !== 'number'
    ) {
      return null;
    }
    return {
      roomId: parsed.roomId,
      gameId: parsed.gameId as GameId,
      matchFormat: typeof parsed.matchFormat === 'string' ? parsed.matchFormat : '',
      mode: parsed.mode === 'online_private' ? 'online_private' : 'online_quick',
      opponentName: typeof parsed.opponentName === 'string' ? parsed.opponentName : 'Opponent',
      userId: parsed.userId,
      lastActiveAt: parsed.lastActiveAt,
    };
  } catch {
    return null;
  }
}

export function clearSavedActiveOnlineMatch(roomId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (roomId) {
      const current = getSavedActiveOnlineMatch();
      if (current && current.roomId !== roomId) return;
    }
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
}
