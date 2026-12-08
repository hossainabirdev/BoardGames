import { backendAdapter } from '../../services/backend/backendAdapter';
import type { AiDifficulty, GameId } from '../../shared/types/domain';
import { localRepository } from '../repositories/localRepository';

export interface SyncStatusSummary {
  pendingCount: number;
  isBackendConnected: boolean;
  statusLabel: string;
  lastCheckedAt: number;
}

export async function getOfflineSyncStatus(): Promise<SyncStatusSummary> {
  const queue = await localRepository.getSyncQueue();
  const pendingCount = queue.filter((item) => item.status === 'pending').length;
  const sessionUser = backendAdapter.getSessionUser();
  const isCloudSignedIn = Boolean(sessionUser && !sessionUser.isGuest);

  return {
    pendingCount,
    isBackendConnected: backendAdapter.isConnected && isCloudSignedIn,
    statusLabel: isCloudSignedIn
      ? pendingCount === 0
        ? `Cloud synced (${sessionUser?.email ?? sessionUser?.username})`
        : `${pendingCount} offline events ready to sync`
      : 'Local offline mode (Sign in to sync across sessions)',
    lastCheckedAt: Date.now(),
  };
}

export async function flushOfflineSyncQueue(): Promise<{
  syncedCount: number;
  error: string | null;
}> {
  const queue = await localRepository.getSyncQueue();
  const pending = queue.filter((item) => item.status === 'pending');
  if (pending.length === 0) {
    return { syncedCount: 0, error: null };
  }

  let syncedCount = 0;
  let lastError: string | null = null;

  // 1. Replay pending offline AI coin rewards for any connected online session (guest or cloud)
  const aiClaimItems = pending.filter((item) => item.eventType === 'ai_win_claim');
  if (aiClaimItems.length > 0 && backendAdapter.getSessionToken()) {
    const claimedIds: string[] = [];
    for (const item of aiClaimItems) {
      try {
        const parsed = JSON.parse(item.payloadJson) as {
          matchId?: string;
          gameId?: GameId;
          aiDifficulty?: AiDifficulty;
        };
        if (!parsed.matchId || !parsed.gameId) {
          claimedIds.push(item.clientEventId);
          continue;
        }
        const claimRes = await backendAdapter.claimAiBotWin(
          parsed.matchId,
          parsed.gameId,
          parsed.aiDifficulty ?? 'medium',
        );
        if (claimRes.ok) {
          claimedIds.push(item.clientEventId);
        } else {
          lastError = claimRes.error?.message ?? 'Unable to claim queued AI win reward.';
        }
      } catch {
        claimedIds.push(item.clientEventId);
      }
    }
    if (claimedIds.length > 0) {
      await localRepository.markSyncEventsSynced(claimedIds);
      syncedCount += claimedIds.length;
    }
  }

  // 2. Sync general offline events for authenticated cloud users
  const regularEvents = pending.filter((item) => item.eventType !== 'ai_win_claim');
  if (regularEvents.length > 0) {
    const res = await backendAdapter.syncOfflineEvents(regularEvents);
    if (!res.ok || !res.data) {
      return {
        syncedCount,
        error: res.error?.message ?? lastError ?? 'Unable to sync events right now.',
      };
    }

    await localRepository.markSyncEventsSynced(res.data.acceptedIds);
    syncedCount += res.data.acceptedIds.length;
  }

  return { syncedCount, error: lastError };
}
