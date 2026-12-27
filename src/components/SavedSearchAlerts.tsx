import { useEffect } from 'react';
import { useStore } from '../lib/store';
import { isNativeApp, syncNativeSavedSearchDigest } from '../lib/notifications';

export default function SavedSearchAlerts() {
  const { state } = useStore();
  const enabled = state.settings.savedSearchNotifications;
  const hasSearches = state.savedSearches.length > 0;

  // Native: schedule/cancel daily digest.
  useEffect(() => {
    if (!isNativeApp()) return;
    void syncNativeSavedSearchDigest(enabled && hasSearches);
  }, [enabled, hasSearches]);

  // Web: register periodic background sync where supported.
  useEffect(() => {
    if (isNativeApp()) return;
    if (!enabled || !hasSearches) return;
    if (!('serviceWorker' in navigator) || !('PeriodicSyncManager' in window)) return;
    let cancelled = false;
    void (async () => {
      try {
        const registration = await navigator.serviceWorker.ready as any;
        if (cancelled) return;
        if (!registration.periodicSync) return;
        const tags = await registration.periodicSync.getTags();
        if (!tags.includes('aivance-saved-search')) {
          await registration.periodicSync.register('aivance-saved-search', { minInterval: 12 * 60 * 60 * 1000 });
        }
      } catch {
        /* periodic sync is optional and often needs install/PWA conditions */
      }
    })();
    return () => { cancelled = true; };
  }, [enabled, hasSearches]);

  return null;
}