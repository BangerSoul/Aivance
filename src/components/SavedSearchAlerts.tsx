import { useEffect } from 'react';
import { useStore } from '../lib/store';
import { isNativeApp, syncNativeSavedSearchDigest } from '../lib/notifications';

export default function SavedSearchAlerts() {
  const { state } = useStore();
  const enabled = state.settings.savedSearchNotifications;
  const hasSearches = state.savedSearches.length > 0;

  useEffect(() => {
    if (!isNativeApp()) return;
    void syncNativeSavedSearchDigest(enabled && hasSearches);
  }, [enabled, hasSearches]);

  return null;
}