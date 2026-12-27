import { getSupabase } from './supabase';
import { getSessionUser } from './auth';
import * as db from './db';

export type SyncStatus = 'guest' | 'saving' | 'synced' | 'offline' | 'error';

let status: SyncStatus = 'guest';
let listeners: ((s: SyncStatus) => void)[] = [];
let lastSyncedAt: string | undefined;
let timer: number | null = null;

export function getSyncStatus(): SyncStatus { return status; }
export function onSyncStatus(cb: (s: SyncStatus) => void): () => void {
  listeners.push(cb);
  cb(status);
  return () => { listeners = listeners.filter((l) => l !== cb); };
}
function setStatus(s: SyncStatus) { status = s; listeners.forEach((l) => l(s)); }

export async function enqueueMutation(table: string, record: any): Promise<void> {
  await db.dbPut('sync_queue', `${table}:${record.id ?? Date.now()}`, { table, record, ts: Date.now() });
  setStatus('saving');
  scheduleFlush();
}

export function scheduleFlush(delay = 2500): void {
  if (timer) window.clearTimeout(timer);
  timer = window.setTimeout(() => { void flush(); }, delay);
}

export async function flush(): Promise<void> {
  const sb = getSupabase();
  const user = await getSessionUser();
  if (!sb || !user) { setStatus('guest'); return; }
  if (!navigator.onLine) { setStatus('offline'); return; }
  try {
    const q = await db.dbAll<any>('sync_queue');
    for (const item of q) {
      const rec = { ...item.record, user_id: user.id, updated_at: item.record.updatedAt ?? new Date().toISOString() };
      const { error } = await sb.from(item.table).upsert(rec, { onConflict: 'id' });
      if (!error) await db.dbDelete('sync_queue', `${item.table}:${item.record.id}`);
    }
    lastSyncedAt = new Date().toISOString();
    setStatus('synced');
  } catch {
    setStatus('error');
  }
}

export async function pullLatest(): Promise<void> {
  const sb = getSupabase();
  const user = await getSessionUser();
  if (!sb || !user) return;
  // Pull is app-specific; pages call their own loaders. This just updates status.
  setStatus('synced');
}

export async function mergeGuestToAccount(): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  // Mark all queued items for flush with user id
  await flush();
}

export function getLastSyncedAt(): string | undefined { return lastSyncedAt; }

// Auto flush on online
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void flush(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void flush();
  });
}