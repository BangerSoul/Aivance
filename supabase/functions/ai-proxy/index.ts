import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

async function callProvider(system: string, userPrompt: string): Promise<string | null> {
  const groq = Deno.env.get('GROQ_API_KEY');
  if (groq) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groq}` },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.6,
        max_tokens: 700,
        messages: [{ role: 'system', content: system }, { role: 'user', content: userPrompt }],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return String(data?.choices?.[0]?.message?.content ?? '').trim() || null;
  }

  const openai = Deno.env.get('OPENAI_API_KEY');
  if (openai) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openai}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.6,
        max_tokens: 700,
        messages: [{ role: 'system', content: system }, { role: 'user', content: userPrompt }],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return String(data?.choices?.[0]?.message?.content ?? '').trim() || null;
  }

  const gemini = Deno.env.get('GEMINI_API_KEY');
  if (gemini) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(gemini)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.6, maxOutputTokens: 700 },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    return text.trim() || null;
  }

  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

  const authHeader = req.headers.get('Authorization') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: 'unauthorized' }, 401);

  let body: { task?: string; system?: string; user?: string; applicationKey?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid json' }, 400);
  }
  const task = String(body?.task ?? 'unknown').slice(0, 48);
  const system = String(body?.system ?? '').slice(0, 4000);
  const userPrompt = String(body?.user ?? '').slice(0, 12000);
  const applicationKey = String(body?.applicationKey ?? 'default').slice(0, 160);

  if (!userPrompt) return json({ error: 'prompt required' }, 400);
  if (!Deno.env.get('GROQ_API_KEY') && !Deno.env.get('OPENAI_API_KEY') && !Deno.env.get('GEMINI_API_KEY')) {
    return json({ error: 'provider_unconfigured' }, 503);
  }

  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: quota, error: quotaErr } = await service.rpc('consume_ai_quota', {
    p_user_id: user.id,
    p_application_key: applicationKey,
    p_action: task,
  });
  if (quotaErr || !quota) return json({ error: 'quota_check_failed' }, 500);
  if (quota.allowed === false) return json({ error: 'QUOTA_EXCEEDED', quota }, 402);

  const text = await callProvider(system, userPrompt);
  if (!text) return json({ error: 'provider_failed', quota }, 502);
  return json({ text, quota });
});
