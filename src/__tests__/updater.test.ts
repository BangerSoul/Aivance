import { describe, it, expect, vi, beforeEach } from 'vitest';
import { compareSemver, isValidApkUrl, checkForAppUpdate } from '../lib/updater';
import * as db from '../lib/db';

const maybeSingleMock = vi.fn();
const eqMock = vi.fn(() => ({ order: vi.fn(() => ({ limit: vi.fn(() => ({ maybeSingle: maybeSingleMock })) })) }));
const selectMock = vi.fn(() => ({ eq: eqMock }));

vi.mock('../lib/supabase', () => ({
  getSupabase: () => ({ from: () => ({ select: selectMock }) }),
}));

vi.mock('../lib/notifications', () => ({
  isNativeApp: () => true,
}));

describe('updater', () => {
  beforeEach(async () => {
    await db.clearAllDb();
    vi.clearAllMocks();
  });

  it('compares semver strings accurately including leading v prefix', () => {
    expect(compareSemver('v2.1.0', '2.0.9')).toBe(1);
    expect(compareSemver('2.0.0', 'v2.0.0')).toBe(0);
    expect(compareSemver('1.9.5', '2.0.0')).toBe(-1);
    expect(compareSemver('2.0.10', '2.0.2')).toBe(1);
  });

  it('allows only https APK URLs', () => {
    expect(isValidApkUrl('https://oubmbilruwlqmubfcgja.supabase.co/storage/v1/object/public/releases/aivance.apk')).toBe(true);
    expect(isValidApkUrl('http://insecure.example/aivance.apk')).toBe(false);
    expect(isValidApkUrl('javascript:alert(1)')).toBe(false);
    expect(isValidApkUrl('not a url')).toBe(false);
  });

  it('fetches newer release and skips repeated checks within 24h TTL unless forced', async () => {
    maybeSingleMock.mockResolvedValue({
      data: {
        version: '2.2.0',
        apk_url: 'https://oubmbilruwlqmubfcgja.supabase.co/storage/v1/object/public/releases/aivance-pro-2.2.0.apk',
        sha256: 'abc123',
        notes: 'Light theme & resume compare',
      },
      error: null,
    });

    const first = await checkForAppUpdate({ currentVersion: '2.0.0' });
    expect(first?.available).toBe(true);
    expect(first?.latestVersion).toBe('2.2.0');
    expect(selectMock).toHaveBeenCalledTimes(1);

    const skipped = await checkForAppUpdate({ currentVersion: '2.0.0' });
    expect(skipped).toBeNull();
    expect(selectMock).toHaveBeenCalledTimes(1);

    const forced = await checkForAppUpdate({ force: true, currentVersion: '2.2.0' });
    expect(forced?.available).toBe(false);
    expect(selectMock).toHaveBeenCalledTimes(2);
  });
});
