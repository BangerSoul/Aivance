import { getSupabase } from './supabase';
import { getSessionUser } from './auth';
import * as db from './db';

export type SyncStatus = 'guest' | 'saving' | 'synced' | 'offline' | 'error';
export type SyncTable = 'profiles' | 'applications' | 'resumes' | 'cover_letters' | 'saved_searches';

interface QueuedMutation {
  table: SyncTable;
  record: Record<string, unknown>;
  op: 'upsert' | 'delete';
  ts: number;
}

const CONFLICT_KEY: Record<SyncTable, string> = {
  profiles: 'user_id',
  applications: 'id',
  resumes: 'id',
  cover_letters: 'id',
  saved_searches: 'user_id,id',
};

function toRemoteRow(table: SyncTable, r: Record<string, unknown>, userId: string): Record<string, unknown> {
  const updatedAt = (r.updatedAt as string | undefined) ?? new Date().toISOString();
  switch (table) {
    case 'profiles':
      return {
        user_id: userId,
        career_stage: r.careerStage ?? null,
        career_field: r.careerField ?? null,
        target_role: r.targetRole ?? null,
        skills: Array.isArray(r.skills) ? r.skills : [],
        country_code: r.countryCode ?? null,
        updated_at: updatedAt,
      };
    case 'applications':
      return {
        id: r.id,
        user_id: userId,
        job_id: r.jobId ?? null,
        job_url: r.jobUrl ?? null,
        company: r.company ?? null,
        role: r.role ?? null,
        location: r.location ?? null,
        comp: r.comp ?? null,
        stage: r.stage ?? null,
        source: r.source ?? null,
        resume_name: r.resumeName ?? null,
        next_step: r.nextStep ?? null,
        closed: Boolean(r.closed),
        follow_up_snoozed_until: r.followUpSnoozedUntil ?? null,
        follow_up_notified_at: r.followUpNotifiedAt ?? null,
        interview_at: r.interviewAt ?? null,
        created_at: (r.createdAt as string | undefined) ?? updatedAt,
        updated_at: updatedAt,
        deleted_at: r.deletedAt ?? null,
      };
    case 'resumes':
      return {
        id: r.id,
        user_id: userId,
        name: r.name ?? 'Resume',
        role: r.role ?? null,
        summary: r.summary ?? null,
        skills: Array.isArray(r.skills) ? r.skills : [],
        experience: Array.isArray(r.experience) ? r.experience : [],
        education: r.education ?? null,
        template: r.template ?? null,
        updated_at: updatedAt,
        deleted_at: r.deletedAt ?? null,
      };
    case 'cover_letters':
      return {
        id: r.id,
        user_id: userId,
        job_id: r.jobId ?? null,
        company: r.company ?? null,
        role: r.role ?? null,
        tone: r.tone ?? null,
        content: r.content ?? null,
        updated_at: updatedAt,
        deleted_at: r.deletedAt ?? null,
      };
    case 'saved_searches':
      return {
        id: r.id,
        user_id: userId,
        query: r.query ?? '',
        country_code: r.countryCode ?? null,
        workplace: r.workplace ?? 'All',
        type: r.type ?? 'All',
        min_ats: Number(r.minAts ?? 0),
        direct_only: Boolean(r.directOnly),
        last_seen_ids: Array.isArray(r.lastSeenIds) ? r.lastSeenIds : [],
        updated_at: updatedAt,
      };
  }
}

let status: SyncStatus = 'guest';
let listeners: Array<(s: SyncStatus) => void> = [];
let timer: number | null = null;
let flushing = false;

export function onSyncStatus(cb: (s: SyncStatus) => void): () => void {
  listeners.push(cb);
  cb(status);
  return () => { listeners = listeners.filter((l) => l !== cb); };
}
function setStatus(s: SyncStatus) {
  status = s;
  listeners.forEach((l) => l(s));
}

export async function enqueueMutation(table: SyncTable, record: Record<string, unknown>, op: 'upsert' | 'delete' = 'upsert'): Promise<void> {
  const recKey = table === 'profiles' ? 'self' : String(record.id ?? Date.now());
  await db.dbPut('sync_queue', `${table}:${recKey}`, { table, record, op, ts: Date.now() } satisfies QueuedMutation);
  setStatus('saving');
  scheduleFlush();
}

export function scheduleFlush(delay = 2500): void {
  if (typeof window === 'undefined') return;
  if (timer) window.clearTimeout(timer);
  timer = window.setTimeout(() => { void flush(); }, delay);
}

export async function flush(): Promise<void> {
  if (flushing) return;
  const sb = getSupabase();
  const user = await getSessionUser();
  if (!sb || !user) { setStatus('guest'); return; }
  if (typeof navigator !== 'undefined' && !navigator.onLine) { setStatus('offline'); return; }

  flushing = true;
  let failed = 0;
  try {
    const items = await db.dbAll<QueuedMutation>('sync_queue');
    for (const { key, value } of items) {
      if (value.op === 'delete') {
        const id = String(value.record.id ?? '');
        const { error } = value.table === 'saved_searches'
          ? await sb.from('saved_searches').delete().eq('user_id', user.id).eq('id', id)
          : await sb.from(value.table).update({ deleted_at: (value.record.deletedAt as string) ?? new Date().toISOString() }).eq('user_id', user.id).eq('id', id);
        if (error) failed++;
        else await db.dbDelete('sync_queue', key);
      } else {
        const row = toRemoteRow(value.table, value.record, user.id);
        const { error } = await sb.from(value.table).upsert(row, { onConflict: CONFLICT_KEY[value.table] });
        if (error) failed++;
        else await db.dbDelete('sync_queue', key);
      }
    }
    setStatus(failed > 0 ? 'error' : 'synced');
  } catch {
    setStatus('error');
  } finally {
    flushing = false;
  }
}

export function resetSyncStatus(): void {
  if (timer && typeof window !== 'undefined') window.clearTimeout(timer);
  timer = null;
  setStatus('guest');
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void flush(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void flush();
  });
}
