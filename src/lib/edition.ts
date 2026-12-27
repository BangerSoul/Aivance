export type Edition = 'pro' | 'play' | 'foss';

const rawEdition = (import.meta.env.VITE_EDITION as string | undefined)?.trim();
export const EDITION: Edition = rawEdition === 'foss' ? 'foss' : rawEdition === 'play' ? 'play' : 'pro';

export const IS_FOSS = EDITION === 'foss';
export const IS_PRO = EDITION === 'pro';
export const IS_PLAY = EDITION === 'play';
export const IS_PAID_EDITION = IS_PRO || IS_PLAY;

const SB_URL_KEY = 'aivance.supabase.url';
const SB_ANON_KEY = 'aivance.supabase.anonKey';

export function getSelfHostedSupabase(): { url: string; anonKey: string } {
  try {
    return {
      url: localStorage.getItem(SB_URL_KEY)?.trim() ?? '',
      anonKey: localStorage.getItem(SB_ANON_KEY)?.trim() ?? '',
    };
  } catch {
    return { url: '', anonKey: '' };
  }
}

export function setSelfHostedSupabase(url: string, anonKey: string): { ok: boolean; error?: string } {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();
  if (!cleanUrl && !cleanKey) {
    try {
      localStorage.removeItem(SB_URL_KEY);
      localStorage.removeItem(SB_ANON_KEY);
    } catch { /* noop */ }
    return { ok: true };
  }
  if (!/^https:\/\//i.test(cleanUrl) || !cleanKey) {
    return { ok: false, error: 'Enter an https:// Supabase URL and anon key' };
  }
  try {
    localStorage.setItem(SB_URL_KEY, cleanUrl);
    localStorage.setItem(SB_ANON_KEY, cleanKey);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not save server settings' };
  }
}

export function getCloudConfig(): { url: string; anonKey: string } | null {
  if (IS_FOSS) {
    const custom = getSelfHostedSupabase();
    if (custom.url && custom.anonKey) return { url: custom.url.replace(/\/+$/, ''), anonKey: custom.anonKey };
  }
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ''), anonKey: key };
}
