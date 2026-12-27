import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' } });
  }
  const authHeader = req.headers.get('Authorization') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });

  const body = await req.json();
  const { task, system, user: userPrompt, applicationKey } = body ?? {};
  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: quota } = await service.rpc('consume_ai_quota', { p_application_key: applicationKey ?? 'default', p_action: task ?? 'unknown' });
  if (quota && quota.allowed === false) {
    return new Response(JSON.stringify({ error: 'QUOTA_EXCEEDED', quota }), { status: 402 });
  }

  const apiKey = Deno.env.get('GROQ_API_KEY') || Deno.env.get('GEMINI_API_KEY') || Deno.env.get('OPENAI_API_KEY');
  // Simple passthrough to Groq if configured
  let text = '';
  if (Deno.env.get('GROQ_API_KEY')) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + Deno.env.get('GROQ_API_KEY') },
      body: JSON.stringify({ model: 'llama-3.3-70b-versatile', temperature: 0.6, max_tokens: 700, messages: [{ role: 'system', content: system ?? '' }, { role: 'user', content: userPrompt ?? '' }] }),
    });
    const data = await res.json();
    text = data?.choices?.[0]?.message?.content ?? '';
  }
  return new Response(JSON.stringify({ text, quota }), { headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
});