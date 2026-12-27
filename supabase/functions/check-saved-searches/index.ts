import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY')!;
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY')!;
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@aivance.app';
const CRON_SECRET = Deno.env.get('PUSH_CRON_SECRET');

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
}

interface Job { id: string; title: string; company: string; countryCode: string; workplace: string; type: string; source: string; }

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchJobs(): Promise<Job[]> {
  const jobs: Job[] = [];
  // Remotive
  try {
    const data = await fetchJson('https://remotive.com/api/remote-jobs?limit=100');
    for (const j of data.jobs ?? []) {
      jobs.push({ id: `remotive-${j.id}`, title: j.title, company: j.company_name, countryCode: 'WW', workplace: 'Remote', type: j.job_type || 'Full-time', source: 'Remotive' });
    }
  } catch { /* ignore */ }
  // Arbeitnow
  try {
    const data = await fetchJson('https://www.arbeitnow.com/api/job-board-api');
    for (const j of data.data ?? []) {
      jobs.push({ id: `arbeitnow-${j.slug}`, title: j.title, company: j.company_name, countryCode: 'WW', workplace: j.remote ? 'Remote' : 'On-site', type: 'Full-time', source: 'Arbeitnow' });
    }
  } catch { /* ignore */ }
  // Jobicy
  try {
    const tags = ['marketing', 'business', 'design', 'finance', 'data-science', 'dev', 'management'];
    for (const tag of tags) {
      const data = await fetchJson(`https://jobicy.com/api/v2/remote-jobs?count=50&tag=${tag}`);
      for (const j of data.jobs ?? []) {
        jobs.push({ id: `jobicy-${j.id}`, title: j.jobTitle, company: j.companyName, countryCode: 'WW', workplace: 'Remote', type: (j.jobType?.[0]) || 'Full-time', source: 'Jobicy' });
      }
    }
  } catch { /* ignore */ }
  // dedup
  const seen = new Set<string>();
  return jobs.filter((j) => {
    const key = `${j.company.toLowerCase()}::${j.title.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function matchesSearch(job: Job, s: any): boolean {
  const q = (s.query || '').trim().toLowerCase();
  if (q && !(`${job.title} ${job.company}`.toLowerCase().includes(q))) return false;
  if (s.country_code && s.country_code !== 'WW' && job.countryCode !== 'WW' && job.countryCode !== s.country_code) return false;
  if (s.workplace && s.workplace !== 'All' && job.workplace !== s.workplace) return false;
  if (s.type && s.type !== 'All' && job.type !== s.type) return false;
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*' } });
  }
  if (CRON_SECRET) {
    const provided = req.headers.get('x-cron-secret');
    if (provided !== CRON_SECRET) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
    }
  }
  const service = createClient(SUPABASE_URL, SERVICE_KEY);
  const jobs = await fetchJobs();

  const { data: searches } = await service.from('saved_searches').select('*');
  const byUser: Record<string, any[]> = {};
  for (const s of searches ?? []) {
    (byUser[s.user_id] ||= []).push(s);
  }

  let notified = 0;
  for (const [userId, userSearches] of Object.entries(byUser)) {
    const { data: subs } = await service.from('push_subscriptions').select('*').eq('user_id', userId);
    if (!subs?.length) continue;

    let totalNew = 0;
    for (const s of userSearches) {
      const lastSeen = new Set<string>(s.last_seen_ids ?? []);
      const matches = jobs.filter((j) => matchesSearch(j, s)).map((j) => j.id);
      // seed if empty
      if (!s.last_seen_ids || (s.last_seen_ids as any[]).length === 0) {
        await service.from('saved_searches').update({ last_seen_ids: matches, updated_at: new Date().toISOString() }).eq('id', s.id);
        continue;
      }
      const newIds = matches.filter((id) => !lastSeen.has(id));
      if (newIds.length > 0) totalNew += newIds.length;
      await service.from('saved_searches').update({ last_seen_ids: Array.from(new Set([...lastSeen, ...matches])), updated_at: new Date().toISOString() }).eq('id', s.id);
    }

    if (totalNew > 0) {
      for (const sub of subs) {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify({ title: 'New jobs match your saved searches', body: `${totalNew} new role${totalNew === 1 ? '' : 's'} match your saved searches.`, path: './#/jobs', tag: 'aivance-saved-search' }),
          );
          notified++;
        } catch (err) {
          console.error('push failed', err);
        }
      }
    }
  }

  return new Response(JSON.stringify({ ok: true, notified }), { headers: { 'Content-Type': 'application/json' } });
});