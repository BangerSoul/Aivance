Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' } });
  }
  const { url } = await req.json();
  if (!url || !/^https:\/\//i.test(url)) {
    return new Response(JSON.stringify({ error: 'invalid url' }), { status: 400 });
  }
  try {
    const u = new URL(url);
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') {
      return new Response(JSON.stringify({ error: 'blocked' }), { status: 400 });
    }
    const res = await fetch(url, { headers: { 'User-Agent': 'AiVanceBot/1.0' } });
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : '';
    return new Response(JSON.stringify({ title, company: '', location: '', description: '', applyUrl: url, source: 'Imported' }), {
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'fetch failed' }), { status: 500 });
  }
});