import { IS_FOSS } from './edition';
import { getSupabase } from './supabase';
import { getSessionUser } from './auth';
import type { QuotaInfo, SubscriptionPlan } from '../types';

export type PlanInterval = 'monthly' | 'annual';

export const FREE_MONTHLY_TAILORED_APPS = 3;
export const UNLIMITED_LIMIT = -1;

export const PRO_PLANS: Record<PlanInterval, {
  label: string;
  priceIn: string;
  priceGlobal: string;
  playProductId: string;
  badge?: string;
}> = {
  monthly: {
    label: 'Monthly',
    priceIn: '₹249/mo',
    priceGlobal: '$6.99/mo',
    playProductId: 'aivance_pro_monthly',
  },
  annual: {
    label: 'Annual',
    priceIn: '₹1,999/yr',
    priceGlobal: '$59.99/yr',
    playProductId: 'aivance_pro_annual',
    badge: 'Save ~30%',
  },
};

const QUOTA_KEY = 'aivance.quota';

export interface LocalQuota {
  plan: SubscriptionPlan;
  periodMonth: string;
  applicationKeys: string[];
}

function currentMonth(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function loadLocalQuota(): LocalQuota {
  try {
    const raw = localStorage.getItem(QUOTA_KEY);
    if (raw) {
      const q = JSON.parse(raw) as Partial<LocalQuota>;
      if (q.periodMonth === currentMonth() && Array.isArray(q.applicationKeys)) {
        return {
          plan: IS_FOSS ? 'pro' : q.plan === 'pro' ? 'pro' : 'free',
          periodMonth: q.periodMonth,
          applicationKeys: q.applicationKeys,
        };
      }
    }
  } catch { /* noop */ }
  return { plan: IS_FOSS ? 'pro' : 'free', periodMonth: currentMonth(), applicationKeys: [] };
}

export function saveLocalQuota(q: LocalQuota): void {
  try { localStorage.setItem(QUOTA_KEY, JSON.stringify(q)); } catch { /* noop */ }
}

export function clearLocalQuota(): void {
  try { localStorage.removeItem(QUOTA_KEY); } catch { /* noop */ }
}

export function canUseManagedAI(q: LocalQuota, applicationKey: string): boolean {
  if (IS_FOSS || q.plan === 'pro') return true;
  if (q.applicationKeys.includes(applicationKey)) return true;
  return q.applicationKeys.length < FREE_MONTHLY_TAILORED_APPS;
}

export function consumeManagedAI(q: LocalQuota, applicationKey: string): LocalQuota {
  if (IS_FOSS || q.plan === 'pro') return q;
  if (q.applicationKeys.includes(applicationKey)) return q;
  const next = { ...q, applicationKeys: [...q.applicationKeys, applicationKey] };
  saveLocalQuota(next);
  return next;
}

export function computeQuotaDisplay(q: LocalQuota): QuotaInfo {
  const unlimited = IS_FOSS || q.plan === 'pro';
  const used = q.applicationKeys.length;
  return {
    plan: unlimited ? 'pro' : 'free',
    used,
    limit: unlimited ? UNLIMITED_LIMIT : FREE_MONTHLY_TAILORED_APPS,
    remaining: unlimited ? UNLIMITED_LIMIT : Math.max(0, FREE_MONTHLY_TAILORED_APPS - used),
    periodMonth: q.periodMonth,
  };
}

/** Pull verified entitlement plan + current month's usage from Supabase (read-only on client). */
export async function syncQuotaFromServer(): Promise<LocalQuota> {
  const local = loadLocalQuota();
  if (IS_FOSS) return local;
  const sb = getSupabase();
  const user = await getSessionUser();
  if (!sb || !user) return local;
  try {
    const month = currentMonth();
    const [{ data: ent }, { data: usage }] = await Promise.all([
      sb.from('entitlements').select('plan').eq('user_id', user.id).maybeSingle(),
      sb.from('ai_usage').select('application_key').eq('user_id', user.id).eq('period_month', month),
    ]);
    const next: LocalQuota = {
      plan: ent?.plan === 'pro' ? 'pro' : 'free',
      periodMonth: month,
      applicationKeys: Array.from(new Set((usage ?? []).map((r: { application_key: string }) => r.application_key))),
    };
    saveLocalQuota(next);
    return next;
  } catch {
    return local;
  }
}
