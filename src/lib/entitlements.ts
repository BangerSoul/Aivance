import { IS_FOSS } from './edition';
import type { QuotaInfo, SubscriptionPlan } from '../types';

export const FREE_MONTHLY_TAILORED_APPS = 3;
export const PRO_PRICING_GLOBAL = '$6.99/mo';
export const PRO_PRICING_IN = '₹199–₹299/mo';

export interface LocalQuota {
  plan: SubscriptionPlan;
  periodMonth: string;
  applicationKeys: string[];
}

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function loadLocalQuota(): LocalQuota {
  try {
    const raw = localStorage.getItem('aivance.quota');
    if (raw) {
      const q = JSON.parse(raw) as LocalQuota;
      if (q.periodMonth === currentMonth()) return q;
    }
  } catch { /* noop */ }
  return { plan: IS_FOSS ? 'pro' : 'free', periodMonth: currentMonth(), applicationKeys: [] };
}

export function saveLocalQuota(q: LocalQuota): void {
  try { localStorage.setItem('aivance.quota', JSON.stringify(q)); } catch { /* noop */ }
}

export function canUseManagedAI(q: LocalQuota, applicationKey: string): boolean {
  if (IS_FOSS) return true; // foss BYOK/local unmetered
  if (q.plan === 'pro') return true;
  if (q.applicationKeys.includes(applicationKey)) return true; // re-use free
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
  const used = q.applicationKeys.length;
  const limit = q.plan === 'pro' || IS_FOSS ? 9999 : FREE_MONTHLY_TAILORED_APPS;
  return {
    plan: IS_FOSS ? 'pro' : q.plan,
    used,
    limit,
    remaining: Math.max(0, limit - used),
    periodMonth: q.periodMonth,
  };
}

export function setPlan(plan: SubscriptionPlan): void {
  const q = loadLocalQuota();
  saveLocalQuota({ ...q, plan });
}

export function isPro(q: LocalQuota): boolean {
  return IS_FOSS ? true : q.plan === 'pro';
}