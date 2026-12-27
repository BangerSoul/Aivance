import { Capacitor, registerPlugin } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { getCloudConfig, IS_FOSS, IS_PLAY } from './edition';
import { getSupabase } from './supabase';
import { PRO_PLANS, syncQuotaFromServer, type PlanInterval } from './entitlements';

interface PlayBillingPluginInterface {
  purchase(opts: { productId: string }): Promise<{ productId: string; purchaseToken: string }>;
  restorePurchases(): Promise<{ purchases: Array<{ productId: string; purchaseToken: string }> }>;
}

const PlayBilling = registerPlugin<PlayBillingPluginInterface>('PlayBilling');

export interface BillingResult {
  ok: boolean;
  provider?: 'razorpay' | 'play';
  error?: string;
}

async function verifyPlayPurchase(productId: string, purchaseToken: string): Promise<BillingResult> {
  const sb = getSupabase();
  const cfg = getCloudConfig();
  if (!sb || !cfg) return { ok: false, error: 'Cloud not configured' };
  const { data: sessionData } = await sb.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return { ok: false, error: 'Sign in first to activate Pro' };

  const res = await fetch(`${cfg.url}/functions/v1/play-verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      apikey: cfg.anonKey,
    },
    body: JSON.stringify({ productId, purchaseToken }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: data?.error ?? `HTTP ${res.status}` };
  await syncQuotaFromServer();
  return { ok: data?.plan === 'pro', provider: 'play', error: data?.plan === 'pro' ? undefined : 'Subscription is not active' };
}

export async function startProCheckout(interval: PlanInterval): Promise<BillingResult> {
  if (IS_FOSS) return { ok: false, error: 'Paid upgrades are not included in the FOSS edition.' };

  if (IS_PLAY && Capacitor.isNativePlatform()) {
    try {
      const productId = PRO_PLANS[interval].playProductId;
      const purchase = await PlayBilling.purchase({ productId });
      return await verifyPlayPurchase(purchase.productId, purchase.purchaseToken);
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Google Play checkout cancelled' };
    }
  }

  // Web & direct `pro` APK: Razorpay subscription created server-side.
  const sb = getSupabase();
  const cfg = getCloudConfig();
  if (!sb || !cfg) return { ok: false, error: 'Cloud backend is not configured on this build.' };
  const { data: sessionData } = await sb.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return { ok: false, error: 'Sign in first so Pro syncs to your account.' };

  try {
    const res = await fetch(`${cfg.url}/functions/v1/razorpay-checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: cfg.anonKey,
      },
      body: JSON.stringify({ interval }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 503) return { ok: false, error: 'Razorpay checkout is not configured yet. Please check back shortly.' };
    if (!res.ok) return { ok: false, error: data?.error ?? `HTTP ${res.status}` };

    if (data?.checkoutUrl && /^https:\/\//i.test(data.checkoutUrl)) {
      if (Capacitor.isNativePlatform()) await Browser.open({ url: data.checkoutUrl });
      else window.open(data.checkoutUrl, '_blank', 'noopener,noreferrer');
      return { ok: true, provider: 'razorpay' };
    }
    return { ok: false, error: 'Checkout link was not returned.' };
  } catch {
    return { ok: false, error: 'Network error starting checkout.' };
  }
}

export async function restorePlayPurchases(): Promise<BillingResult> {
  if (!IS_PLAY || !Capacitor.isNativePlatform()) {
    await syncQuotaFromServer();
    return { ok: true };
  }
  try {
    const { purchases } = await PlayBilling.restorePurchases();
    if (!purchases.length) return { ok: false, error: 'No active Google Play subscriptions found.' };
    for (const p of purchases) {
      const res = await verifyPlayPurchase(p.productId, p.purchaseToken);
      if (res.ok) return res;
    }
    return { ok: false, error: 'No active subscriptions found.' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not restore purchases' };
  }
}
