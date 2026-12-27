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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

  const keyId = Deno.env.get('RAZORPAY_KEY_ID');
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
  const monthlyPlan = Deno.env.get('RAZORPAY_PLAN_MONTHLY_ID');
  const annualPlan = Deno.env.get('RAZORPAY_PLAN_ANNUAL_ID');
  if (!keyId || !keySecret || (!monthlyPlan && !annualPlan)) {
    return json({ error: 'razorpay_unconfigured' }, 503);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: 'unauthorized' }, 401);

  let interval: 'monthly' | 'annual' = 'monthly';
  try {
    const body = await req.json();
    if (body?.interval === 'annual') interval = 'annual';
  } catch { /* default monthly */ }

  const planId = interval === 'annual' ? annualPlan : monthlyPlan;
  if (!planId) return json({ error: `plan_${interval}_unconfigured` }, 503);

  try {
    const res = await fetch('https://api.razorpay.com/v1/subscriptions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
      },
      body: JSON.stringify({
        plan_id: planId,
        total_count: interval === 'annual' ? 10 : 120,
        customer_notify: 1,
        notes: {
          user_id: user.id,
          plan_interval: interval,
          email: user.email ?? '',
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) return json({ error: data?.error?.description ?? `HTTP ${res.status}` }, 502);

    return json({
      subscriptionId: data.id,
      keyId,
      checkoutUrl: data.short_url ?? null,
      interval,
    });
  } catch {
    return json({ error: 'razorpay_request_failed' }, 502);
  }
});
