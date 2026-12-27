import { Capacitor, registerPlugin } from '@capacitor/core';

interface ShareTargetPlugin {
  addListener(
    eventName: 'share',
    listener: (data: { text?: string }) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

const ShareTarget = registerPlugin<ShareTargetPlugin>('ShareTarget');

export function initShareTarget(onShare: (text: string) => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};

  let disposed = false;
  let lastText = '';
  let lastAt = 0;

  const deliver = (text?: string) => {
    const value = (text ?? '').trim();
    if (!value || disposed) return;
    const now = Date.now();
    if (value === lastText && now - lastAt < 4000) return;
    lastText = value;
    lastAt = now;
    onShare(value);
  };

  let listener: { remove: () => Promise<void> } | undefined;
  ShareTarget.addListener('share', (data) => deliver(data.text))
    .then((handle) => {
      listener = handle;
      if (disposed) void handle.remove().catch(() => {});
    })
    .catch((err: unknown) => {
      console.warn('ShareTarget listener failed', err);
    });

  return () => {
    disposed = true;
    if (listener) void listener.remove().catch(() => {});
  };
}
