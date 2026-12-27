import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ACTIVE_EVENTS = new Set(['subscription.activated', 'subscription.charged', 'subscription.resumed']);
const INACTIVE_EVENTS = new Set(['subscription.cancelled', 'subscription.halted', 'subscription.expired', 'subscription.completed']);

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
  if (!webhookSecret) return new Response(JSON.stringify({ error: 'webhook_unconfigured' }), { status: 503 });

  const signature = (req.headers.get('x-razorpay-signature') ?? '').trim().toLowerCase();
  const rawBody = await req.text();
  if (!signature) return new Response(JSON.stringify({ error: 'missing_signature' }), { status: 400 });

  const expected = await hmacSha256Hex(webhookSecret, rawBody);
  if (!timingSafeEqualHex(expected, signature)) {
    return new Response(JSON.stringify({ error: 'invalid_signature' }), { status: 401 });
  }

  let evt: any;
  try { evt = JSON.parse(rawBody); } catch {
    return new Response(JSON.stringify({ error: 'invalid_json' }), { status: 400 });
  }

  const eventType = String(evt?.event ?? '');
  const sub = evt?.payload?.subscription?.entity;
  const userId = String(sub?.notes?.user_id ?? '').trim();
  const subId = String(sub?.id ?? '').trim();
  const interval = sub?.notes?.plan_interval === 'annual' ? 'annual' : 'monthly';
  const eventId = req.headers.get('x-razorpay-event-id') ?? `${eventType}:${subId}:${evt?.created_at ?? Date.now()}`;

  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error: logErr } = await service.from('billing_events').insert({
    id: eventId,
    provider: 'razorpay',
    user_id: userId || null,
    event_type: eventType,
    payload: evt,
  });
  if (logErr) {
    // Duplicate delivery already processed (PK collision).
    if (logErr.code === '23505') return new Response(JSON.stringify({ ok: true, duplicate: true }), { status: 200 });
    return new Response(JSON.stringify({ error: 'event_log_failed' }), { status: 500 });
  }

  if (userId && ACTIVE_EVENTS.has(eventType)) {
    const renewsAt = sub?.current_end ? new Date(Number(sub.current_end) * 1000).toISOString() : null;
    await service.from('entitlements').upsert({
      user_id: userId,
      plan: 'pro',
      provider: 'razorpay',
      plan_interval: interval,
      external_subscription_id: subId || null,
      renews_at: renewsAt,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
  } else if (userId && INACTIVE_EVENTS.has(eventType)) {
    await service.from('entitlements').update({
      plan: 'free',
      updated_at: new Date().toISOString(),
    }).eq('user_id', userId).eq('provider', 'razorpay');
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
