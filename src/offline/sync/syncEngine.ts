import { backendAdapter } from '../../services/backend/backendAdapter';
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

  const res = await backendAdapter.syncOfflineEvents(pending);
  if (!res.ok || !res.data) {
    return {
      syncedCount: 0,
      error: res.error?.message ?? 'Unable to sync events right now.',
    };
  }

  await localRepository.markSyncEventsSynced(res.data.acceptedIds);
  return { syncedCount: res.data.acceptedIds.length, error: null };
}
