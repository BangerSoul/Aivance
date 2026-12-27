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

function base64Url(input: Uint8Array | string): string {
  const raw = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let str = '';
  for (const b of raw) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function getGoogleAccessToken(sa: { client_email: string; private_key: string; token_uri?: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: sa.token_uri ?? 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const pem = sa.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s+/g, '');
  const keyBytes = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    keyBytes,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(`${header}.${claim}`)));
  const jwt = `${header}.${claim}.${base64Url(signature)}`;
  const tokenRes = await fetch(sa.token_uri ?? 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
  });
  if (!tokenRes.ok) throw new Error('google_oauth_failed');
  const tokenData = await tokenRes.json();
  return String(tokenData.access_token);
}

const ACTIVE_STATES = new Set(['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD']);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

  const saRaw = Deno.env.get('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON');
  const pkg = Deno.env.get('GOOGLE_PLAY_PACKAGE_NAME') || 'com.aivance.careeros';
  if (!saRaw) return json({ error: 'play_billing_unconfigured' }, 503);

  const authHeader = req.headers.get('Authorization') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: 'unauthorized' }, 401);

  let productId = '';
  let purchaseToken = '';
  try {
    const body = await req.json();
    productId = String(body?.productId ?? '').trim();
    purchaseToken = String(body?.purchaseToken ?? '').trim();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  if (!purchaseToken || !['aivance_pro_monthly', 'aivance_pro_annual'].includes(productId)) {
    return json({ error: 'invalid_purchase' }, 400);
  }

  try {
    const sa = JSON.parse(saRaw);
    const accessToken = await getGoogleAccessToken(sa);
    const apiUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(pkg)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;
    const verifyRes = await fetch(apiUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!verifyRes.ok) return json({ error: 'play_verify_failed' }, 402);

    const data = await verifyRes.json();
    const state = String(data?.subscriptionState ?? '');
    const active = ACTIVE_STATES.has(state);
    const expiry = data?.lineItems?.[0]?.expiryTime ?? null;
    const interval = productId === 'aivance_pro_annual' ? 'annual' : 'monthly';

    const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    await service.from('billing_events').upsert({
      id: `play:${purchaseToken.slice(0, 48)}:${state}`,
      provider: 'play',
      user_id: user.id,
      event_type: state || 'verify',
      payload: data,
    }, { onConflict: 'id' });

    await service.from('entitlements').upsert({
      user_id: user.id,
      plan: active ? 'pro' : 'free',
      provider: 'play',
      plan_interval: interval,
      external_subscription_id: purchaseToken,
      renews_at: expiry,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });

    return json({ ok: true, plan: active ? 'pro' : 'free', state, renewsAt: expiry });
  } catch {
    return json({ error: 'play_verify_error' }, 502);
  }
});
