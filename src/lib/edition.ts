export type Edition = 'pro' | 'foss';

export const EDITION: Edition =
  (import.meta.env.VITE_EDITION as string) === 'foss' ? 'foss' : 'pro';

export const IS_FOSS = EDITION === 'foss';
export const IS_PRO = EDITION === 'pro';

export function hasCloudConfig(): boolean {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  return Boolean(url && key);
}

export function getCloudConfig(): { url: string; anonKey: string } | null {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (!url || !key) return null;
  // Allow foss self-hosted override from localStorage
  if (IS_FOSS) {
    try {
      const override = localStorage.getItem('aivance.supabase.url');
      const overrideKey = localStorage.getItem('aivance.supabase.anonKey');
      if (override && overrideKey) return { url: override, anonKey: overrideKey };
    } catch {
      /* noop */
    }
  }
  return { url, anonKey: key };
}

export function getGithubRepo(): string {
  return ((import.meta.env.VITE_GITHUB_REPO as string | undefined) ?? 'BangerSoul/Aivance').trim();
}