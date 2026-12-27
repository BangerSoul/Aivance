import { useEffect, useState } from 'react';
import { checkForAppUpdate, type AppUpdateInfo } from '../lib/updater';
import { copyToClipboard, openExternal } from './ui';
import { useStore } from '../lib/store';

export default function UpdateBanner() {
  const { notify } = useStore();
  const [update, setUpdate] = useState<AppUpdateInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void checkForAppUpdate().then((info) => {
      if (!cancelled && info?.available) setUpdate(info);
    });
    return () => { cancelled = true; };
  }, []);

  if (!update || dismissed) return null;

  return (
    <div className="notice" role="status" aria-live="polite" style={{ margin: '12px 16px 0', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
      <div className="row wrap" style={{ gap: 8 }}>
        <span className="ms sm">system_update</span>
        <span>
          <strong>Update available: v{update.latestVersion}</strong>
          {update.notes ? ` — ${update.notes}` : ''}
        </span>
      </div>
      <div className="row wrap" style={{ gap: 6 }}>
        {update.sha256 ? (
          <button
            className="btn btn-ghost btn-sm"
            onClick={async () => {
              const ok = await copyToClipboard(update.sha256!);
              notify(ok ? 'SHA-256 copied' : 'Could not copy checksum');
            }}
          >
            SHA-256
          </button>
        ) : null}
        <button className="btn btn-primary btn-sm" onClick={() => openExternal(update.apkUrl)}>
          Download APK
        </button>
        <button className="icon-btn" aria-label="Dismiss update banner" onClick={() => setDismissed(true)}>
          <span className="ms sm">close</span>
        </button>
      </div>
    </div>
  );
}
