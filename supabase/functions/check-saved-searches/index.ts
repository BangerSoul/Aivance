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

interface Job {
  id: string;
  title: string;
  company: string;
  countryCode: string;
  workplace: string;
  type: string;
  sourceType: 'Direct' | 'Portal';
}

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchJobs(): Promise<Job[]> {
  const jobs: Job[] = [];
  const tags = ['marketing', 'business', 'design', 'finance', 'data-science', 'dev', 'management'];
  const settled = await Promise.allSettled([
    fetchJson('https://remotive.com/api/remote-jobs?limit=100').then((data) =>
      (data.jobs ?? []).map((j: any): Job => ({
        id: `remotive-${j.id}`, title: j.title, company: j.company_name,
        countryCode: 'WW', workplace: 'Remote', type: j.job_type || 'Full-time', sourceType: 'Portal',
      }))),
    fetchJson('https://www.arbeitnow.com/api/job-board-api').then((data) =>
      (data.data ?? []).map((j: any): Job => ({
        id: `arbeitnow-${j.slug}`, title: j.title, company: j.company_name,
        countryCode: 'WW', workplace: j.remote ? 'Remote' : 'On-site', type: 'Full-time', sourceType: 'Portal',
      }))),
    ...tags.map((tag) =>
      fetchJson(`https://jobicy.com/api/v2/remote-jobs?count=50&tag=${tag}`).then((data) =>
        (data.jobs ?? []).map((j: any): Job => ({
          id: `jobicy-${j.id}`, title: j.jobTitle, company: j.companyName,
          countryCode: 'WW', workplace: 'Remote', type: j.jobType?.[0] || 'Full-time', sourceType: 'Portal',
        })))),
  ]);
  for (const r of settled) {
    if (r.status === 'fulfilled') jobs.push(...r.value);
  }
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
  if (s.direct_only && job.sourceType !== 'Direct') return false;
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*' } });
  // Fail closed when cron secret is missing or wrong (verify_jwt is false).
  if (!CRON_SECRET) return new Response(JSON.stringify({ error: 'cron_secret_unconfigured' }), { status: 500 });
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return new Response(JSON.stringify({ error: 'vapid_unconfigured' }), { status: 500 });
  if (req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
  }

  const service = createClient(SUPABASE_URL, SERVICE_KEY);
  const jobs = await fetchJobs();
  const { data: searches } = await service.from('saved_searches').select('*');

  const byUser: Record<string, any[]> = {};
  for (const s of searches ?? []) (byUser[s.user_id] ||= []).push(s);

  let notified = 0;
  for (const [userId, userSearches] of Object.entries(byUser)) {
    const { data: subs } = await service.from('push_subscriptions').select('*').eq('user_id', userId);
    if (!subs?.length) continue;

    let totalNew = 0;
    for (const s of userSearches) {
      const lastSeen = new Set<string>(s.last_seen_ids ?? []);
      const matches = jobs.filter((j) => matchesSearch(j, s)).map((j) => j.id);
      if (lastSeen.size === 0) {
        await service.from('saved_searches').update({ last_seen_ids: matches, updated_at: new Date().toISOString() }).eq('user_id', userId).eq('id', s.id);
        continue;
      }
      totalNew += matches.filter((id) => !lastSeen.has(id)).length;
      await service.from('saved_searches').update({ last_seen_ids: Array.from(new Set([...lastSeen, ...matches])), updated_at: new Date().toISOString() }).eq('user_id', userId).eq('id', s.id);
    }

    if (totalNew > 0) {
      const payload = JSON.stringify({
        title: 'New jobs match your saved searches',
        body: `${totalNew} new role${totalNew === 1 ? '' : 's'} match your saved searches.`,
        path: './#/jobs',
        tag: 'aivance-saved-search',
      });
      for (const sub of subs) {
        try {
          await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload);
          notified++;
        } catch (err: any) {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await service.from('push_subscriptions').delete().eq('id', sub.id);
          }
        }
      }
    }
  }

  return new Response(JSON.stringify({ ok: true, notified }), { headers: { 'Content-Type': 'application/json' } });
});
