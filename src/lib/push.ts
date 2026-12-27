import { getSupabase } from './supabase';
import { getSessionUser } from './auth';

const VAPID_PUBLIC_KEY =
  (import.meta as any).env?.VITE_VAPID_PUBLIC_KEY ||
  'BCcRLUAeETzuG2BQJEbJmUC2ZEErunXm7-yiu83_y4jk7D9sWx4McPEXaJJ3j3G2YGPtDOjaREgviPb5KsxVPis';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length) as Uint8Array<ArrayBuffer>;
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function subscribeToPush(): Promise<{ ok: boolean; error?: string }> {
  if (!isPushSupported()) return { ok: false, error: 'Push not supported in this browser' };
  const sb = getSupabase();
  const user = await getSessionUser();
  if (!sb || !user) return { ok: false, error: 'Sign in to enable push alerts' };
  try {
    const registration = await navigator.serviceWorker.ready;
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return { ok: false, error: 'Notifications blocked' };
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
    const json = subscription.toJSON();
    const keys = json.keys as { p256dh: string; auth: string };
    const { error } = await sb.from('push_subscriptions').upsert(
      { user_id: user.id, endpoint: json.endpoint, p256dh: keys.p256dh, auth: keys.auth },
      { onConflict: 'endpoint' },
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Subscribe failed' };
  }
}

export async function unsubscribeFromPush(): Promise<void> {
  try {
    const registration = await navigator.serviceWorker.ready;
    const sub = await registration.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
  } catch {
    /* ignore */
  }
  const sb = getSupabase();
  const user = await getSessionUser();
  if (sb && user) {
    try {
      await sb.from('push_subscriptions').delete().eq('user_id', user.id);
    } catch {
      /* ignore */
    }
  }
}