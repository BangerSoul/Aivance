// We implement raw IndexedDB to avoid extra deps.

const DB_NAME = 'aivance_db';
const DB_VERSION = 1;

export interface DbRecord<T> {
  key: string;
  value: T;
  updatedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('app_meta')) db.createObjectStore('app_meta', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('entities')) db.createObjectStore('entities', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('sync_queue')) db.createObjectStore('sync_queue', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('jobs_cache')) db.createObjectStore('jobs_cache', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => void): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    fn(s);
    t.oncomplete = () => { db.close(); resolve(); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

export async function dbGet<T>(store: string, key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, 'readonly');
    const req = t.objectStore(store).get(key);
    req.onsuccess = () => { db.close(); resolve(req.result?.value ?? req.result); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export async function dbPut(store: string, key: string, value: unknown): Promise<void> {
  await tx(store, 'readwrite', (s) => { s.put({ key, value }); });
}

export async function dbDelete(store: string, key: string): Promise<void> {
  await tx(store, 'readwrite', (s) => { s.delete(key); });
}

export async function dbAll<T>(store: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, 'readonly');
    const req = t.objectStore(store).getAll();
    req.onsuccess = () => { db.close(); resolve((req.result as any[]).map((r) => (r?.value ?? r))); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export const APP_META_KEY = 'app_state_v2';
export const JOBS_CACHE_KEY = 'jobs_snapshot';

export async function migrateLegacyIfNeeded(): Promise<boolean> {
  try {
    const existing = await dbGet<any>('app_meta', APP_META_KEY);
    if (existing) return false;
    const rawState = localStorage.getItem('aivance.state.v1');
    const rawJobs = localStorage.getItem('aivance.jobs.v1');
    if (!rawState && !rawJobs) return false;
    // Store legacy raw for now; store.ts will handle full migration shape.
    await dbPut('app_meta', 'legacy_state_raw', rawState ?? '');
    await dbPut('app_meta', 'legacy_jobs_raw', rawJobs ?? '');
    await dbPut('app_meta', 'legacy_migrated', true);
    return true;
  } catch {
    return false;
  }
}

export async function getLegacyRaw(): Promise<{ state: string | null; jobs: string | null }> {
  const s = await dbGet<any>('app_meta', 'legacy_state_raw');
  const j = await dbGet<any>('app_meta', 'legacy_jobs_raw');
  return { state: (s as string) ?? null, jobs: (j as string) ?? null };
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