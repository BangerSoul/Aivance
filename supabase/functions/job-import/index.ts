const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const MAX_BYTES = 512 * 1024;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^(127\.|10\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true;
  if (/^(fc|fd|fe80:)/i.test(h)) return true;
  return false;
}

function pickMeta(html: string, attr: string): string {
  const forward = new RegExp(`<meta[^>]+(?:property|name)=["']${attr}["'][^>]+content=["']([^"']+)["']`, 'i');
  const reverse = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${attr}["']`, 'i');
  return (html.match(forward)?.[1] ?? html.match(reverse)?.[1] ?? '').trim();
}

function extractJobPosting(html: string): { title: string; company: string; location: string; description: string } {
  const scripts = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const m of scripts) {
    try {
      const data = JSON.parse(m[1]);
      const items = Array.isArray(data) ? data : Array.isArray(data?.['@graph']) ? data['@graph'] : [data];
      for (const item of items) {
        const type = Array.isArray(item?.['@type']) ? item['@type'].join(' ') : String(item?.['@type'] ?? '');
        if (!/JobPosting/i.test(type)) continue;
        const org = item.hiringOrganization;
        const loc = Array.isArray(item.jobLocation) ? item.jobLocation[0] : item.jobLocation;
        const addr = loc?.address;
        const location = typeof addr === 'string'
          ? addr
          : [addr?.addressLocality, addr?.addressRegion, addr?.addressCountry].filter(Boolean).join(', ');
        return {
          title: String(item.title ?? '').trim(),
          company: String(typeof org === 'string' ? org : org?.name ?? '').trim(),
          location: location.trim(),
          description: String(item.description ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 6000),
        };
      }
    } catch { /* ignore malformed JSON-LD */ }
  }
  const title = pickMeta(html, 'og:title') || html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim() || '';
  const company = pickMeta(html, 'og:site_name');
  const description = pickMeta(html, 'og:description') || pickMeta(html, 'description');
  return { title, company, location: '', description };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

  let url = '';
  try {
    url = String((await req.json())?.url ?? '').trim();
  } catch {
    return json({ error: 'invalid json' }, 400);
  }
  if (!url || !/^https:\/\//i.test(url)) return json({ error: 'invalid url' }, 400);

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return json({ error: 'invalid url' }, 400);
  }
  if (isBlockedHost(parsed.hostname)) return json({ error: 'blocked' }, 400);

  try {
    const res = await fetch(parsed.toString(), {
      headers: { 'User-Agent': 'AiVanceBot/2.0' },
      redirect: 'manual',
    });
    if (res.status >= 300 && res.status < 400) return json({ error: 'redirect_not_followed' }, 400);
    if (!res.ok) return json({ error: `HTTP ${res.status}` }, 502);

    const buf = new Uint8Array(await res.arrayBuffer());
    const html = new TextDecoder().decode(buf.slice(0, MAX_BYTES));
    const parsedJob = extractJobPosting(html);
    return json({ ...parsedJob, applyUrl: parsed.toString(), source: 'Imported' });
  } catch {
    return json({ error: 'fetch failed' }, 500);
  }
});
