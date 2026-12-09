const DB_NAME = 'boardgames_offline_v1';
const DB_VERSION = 1;

export type StoreName =
  | 'kv'
  | 'game_stats'
  | 'match_history'
  | 'achievements'
  | 'sync_queue';

const STORE_CONFIG: Record<StoreName, { keyPath?: string }> = {
  kv: {},
  game_stats: { keyPath: 'id' },
  match_history: { keyPath: 'id' },
  achievements: { keyPath: 'achievementId' },
  sync_queue: { keyPath: 'clientEventId' },
};

class IndexedDbClient {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private memoryFallback = new Map<string, Map<string, unknown>>();

  private getMemoryStore(store: StoreName): Map<string, unknown> {
    let map = this.memoryFallback.get(store);
    if (!map) {
      map = new Map();
      this.memoryFallback.set(store, map);
    }
    return map;
  }

  private hasIndexedDb(): boolean {
    return typeof indexedDB !== 'undefined';
  }

  private openDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        (Object.keys(STORE_CONFIG) as StoreName[]).forEach((storeName) => {
          if (!db.objectStoreNames.contains(storeName)) {
            const cfg = STORE_CONFIG[storeName];
            db.createObjectStore(
              storeName,
              cfg.keyPath ? { keyPath: cfg.keyPath } : undefined,
            );
          }
        });
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
    });

    return this.dbPromise;
  }

  async get<T>(store: StoreName, key: string): Promise<T | null> {
    if (!this.hasIndexedDb()) {
      return (this.getMemoryStore(store).get(key) as T | undefined) ?? null;
    }
    try {
      const db = await this.openDb();
      return await new Promise<T | null>((resolve, reject) => {
        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).get(key);
        req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return (this.getMemoryStore(store).get(key) as T | undefined) ?? null;
    }
  }

  async put<T>(store: StoreName, value: T, explicitKey?: string): Promise<void> {
    const keyPath = STORE_CONFIG[store].keyPath;
    const memKey =
      explicitKey ??
      (keyPath ? String((value as Record<string, unknown>)[keyPath]) : 'default');
    this.getMemoryStore(store).set(memKey, value);

    if (!this.hasIndexedDb()) return;
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        const objStore = tx.objectStore(store);
        const req = explicitKey ? objStore.put(value, explicitKey) : objStore.put(value);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Fallback already updated
    }
  }

  async getAll<T>(store: StoreName): Promise<T[]> {
    if (!this.hasIndexedDb()) {
      return Array.from(this.getMemoryStore(store).values()) as T[];
    }
    try {
      const db = await this.openDb();
      return await new Promise<T[]>((resolve, reject) => {
        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).getAll();
        req.onsuccess = () => resolve((req.result as T[]) ?? []);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return Array.from(this.getMemoryStore(store).values()) as T[];
    }
  }

  async clearAll(): Promise<void> {
    this.memoryFallback.clear();
    if (!this.hasIndexedDb()) return;
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const stores = Object.keys(STORE_CONFIG) as StoreName[];
        const tx = db.transaction(stores, 'readwrite');
        stores.forEach((storeName) => tx.objectStore(storeName).clear());
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Ignore clear failure
    }
  }
}

export const indexedDbClient = new IndexedDbClient();
