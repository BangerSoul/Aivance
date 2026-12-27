const DB_NAME = 'aivance_db';
const DB_VERSION = 2;

export const APP_META_KEY = 'app_state_v2';
export const JOBS_CACHE_KEY = 'jobs_snapshot';

let dbPromise: Promise<IDBDatabase> | null = null;
const memoryFallback = new Map<string, Map<string, unknown>>();

function hasIdb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function memStore(name: string): Map<string, unknown> {
  let map = memoryFallback.get(name);
  if (!map) {
    map = new Map();
    memoryFallback.set(name, map);
  }
  return map;
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('app_meta')) db.createObjectStore('app_meta', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('jobs_cache')) db.createObjectStore('jobs_cache', { keyPath: 'key' });
      // Recreate sync_queue with string keyPath so upsert/delete by `${table}:${id}` always works.
      if (db.objectStoreNames.contains('sync_queue')) db.deleteObjectStore('sync_queue');
      db.createObjectStore('sync_queue', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function runTx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    let result: T | undefined;
    if (req) req.onsuccess = () => { result = req.result; };
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export async function dbGet<T>(store: string, key: string): Promise<T | undefined> {
  if (!hasIdb()) return memStore(store).get(key) as T | undefined;
  const row = await runTx<{ key: string; value: T }>(store, 'readonly', (s) => s.get(key));
  return row?.value;
}

export async function dbPut(store: string, key: string, value: unknown): Promise<void> {
  if (!hasIdb()) {
    memStore(store).set(key, value);
    return;
  }
  await runTx(store, 'readwrite', (s) => { s.put({ key, value }); });
}

export async function dbDelete(store: string, key: string): Promise<void> {
  if (!hasIdb()) {
    memStore(store).delete(key);
    return;
  }
  await runTx(store, 'readwrite', (s) => { s.delete(key); });
}

export async function dbClear(store: string): Promise<void> {
  if (!hasIdb()) {
    memStore(store).clear();
    return;
  }
  await runTx(store, 'readwrite', (s) => { s.clear(); });
}

export async function dbAll<T>(store: string): Promise<Array<{ key: string; value: T }>> {
  if (!hasIdb()) {
    return Array.from(memStore(store).entries()).map(([key, value]) => ({ key, value: value as T }));
  }
  const rows = await runTx<Array<{ key: string; value: T }>>(store, 'readonly', (s) => s.getAll());
  return rows ?? [];
}

export async function migrateLegacyIfNeeded(): Promise<boolean> {
  try {
    const existing = await dbGet('app_meta', APP_META_KEY);
    if (existing) return false;
    const rawState = localStorage.getItem('aivance.state.v1');
    const rawJobs = localStorage.getItem('aivance.jobs.v1');
    if (!rawState && !rawJobs) return false;
    if (rawState) await dbPut('app_meta', 'legacy_state_raw', rawState);
    if (rawJobs) await dbPut('app_meta', 'legacy_jobs_raw', rawJobs);
    await dbPut('app_meta', 'legacy_migrated', true);
    return true;
  } catch {
    return false;
  }
}

export async function getLegacyRaw(): Promise<{ state: string | null; jobs: string | null }> {
  const state = await dbGet<string>('app_meta', 'legacy_state_raw');
  const jobs = await dbGet<string>('app_meta', 'legacy_jobs_raw');
  return { state: state ?? null, jobs: jobs ?? null };
}

export async function setAppState(value: unknown): Promise<void> {
  await dbPut('app_meta', APP_META_KEY, value);
}

export async function getAppState<T>(): Promise<T | undefined> {
  return dbGet<T>('app_meta', APP_META_KEY);
}

export async function setJobsCache(value: unknown): Promise<void> {
  await dbPut('jobs_cache', JOBS_CACHE_KEY, value);
}

export async function getJobsCache<T>(): Promise<T | undefined> {
  return dbGet<T>('jobs_cache', JOBS_CACHE_KEY);
}

export async function clearAllDb(): Promise<void> {
  await Promise.all([dbClear('app_meta'), dbClear('sync_queue')]);
}
