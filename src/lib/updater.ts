import { IS_FOSS, IS_PLAY } from './edition';
import { getSupabase } from './supabase';
import { isNativeApp } from './notifications';
import * as db from './db';
import { APP_VERSION } from '../data/seed';

export interface AppUpdateInfo {
  available: boolean;
  latestVersion: string;
  apkUrl: string;
  sha256?: string;
  notes?: string;
}

const CHECK_META_KEY = 'last_update_check';
const CHECK_TTL_MS = 24 * 60 * 60 * 1000;

export function compareSemver(a: string, b: string): number {
  const parse = (v: string) => v.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export function isValidApkUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function checkForAppUpdate(options: { force?: boolean; currentVersion?: string } = {}): Promise<AppUpdateInfo | null> {
  // Google Play handles updates for `play` builds; web builds update via service worker.
  if (IS_PLAY || (!options.force && !isNativeApp())) return null;
  const sb = getSupabase();
  if (!sb) return null;

  if (!options.force) {
    const last = await db.dbGet<number>('app_meta', CHECK_META_KEY).catch(() => undefined);
    if (last && Date.now() - last < CHECK_TTL_MS) return null;
  }

  const edition = IS_FOSS ? 'foss' : 'pro';
  try {
    const { data, error } = await sb
      .from('app_releases')
      .select('version, apk_url, sha256, notes')
      .eq('edition', edition)
      .order('version_code', { ascending: false })
      .limit(1)
      .maybeSingle();

    await db.dbPut('app_meta', CHECK_META_KEY, Date.now()).catch(() => {});
    if (error || !data || !data.apk_url || !isValidApkUrl(data.apk_url)) return null;

    const current = options.currentVersion ?? APP_VERSION;
    const available = compareSemver(data.version, current) > 0;
    return {
      available,
      latestVersion: data.version,
      apkUrl: data.apk_url,
      sha256: data.sha256 ?? undefined,
      notes: data.notes ?? undefined,
    };
  } catch {
    return null;
  }
}
