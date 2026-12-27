import type { FollowUpReminder } from './followUp';
import { followUpNotificationText } from './followUp';

type PermissionState = NotificationPermission | 'unsupported';

const FUTURE_ID_BASE = 700_000_000;
const FUTURE_ID_SPAN = 80_000_000;
const NOW_ID_BASE = 800_000_000;
const NOW_ID_SPAN = 80_000_000;
const SEARCH_NOW_ID_BASE = 900_000_000;
const SEARCH_NOW_ID_SPAN = 80_000_000;
const SEARCH_DIGEST_ID = 950_000_001;

function nativeRuntime(): { isNativePlatform?: () => boolean } | undefined {
  return (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
}

export function isNativeApp(): boolean {
  return Boolean(nativeRuntime()?.isNativePlatform?.());
}

function notificationId(appId: string, base: number, span: number): number {
  let hash = 0;
  for (let i = 0; i < appId.length; i += 1) {
    hash = (Math.imul(hash, 31) + appId.charCodeAt(i)) | 0;
  }
  return base + (Math.abs(hash) % span);
}

async function localNotifications() {
  return import('@capacitor/local-notifications');
}

export async function getNotificationPermission(): Promise<PermissionState> {
  if (isNativeApp()) {
    try {
      const { LocalNotifications } = await localNotifications();
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (isNativeApp()) {
    try {
      const { LocalNotifications } = await localNotifications();
      const status = await LocalNotifications.requestPermissions();
      return status.display === 'granted';
    } catch {
      return false;
    }
  }
  if (!('Notification' in window)) return false;
  try {
    return (await Notification.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

export async function showWebFollowUpNotification(reminders: FollowUpReminder[]): Promise<boolean> {
  if (isNativeApp() || reminders.length === 0) return false;
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const { title, body } = followUpNotificationText(reminders);
  const options: NotificationOptions = {
    body,
    tag: 'aivance-follow-up',
    icon: './icons/icon-192.png',
    badge: './icons/favicon-32.png',
    data: { path: './#/pipeline' },
  };
  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        await registration.showNotification(title, options);
        return true;
      }
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export async function syncNativeFollowUpNotifications(reminders: FollowUpReminder[], enabled: boolean): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const { LocalNotifications } = await localNotifications();
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') return false;
    const pending = await LocalNotifications.getPending();
    const ours = pending.notifications
      .filter((item) => item.id >= FUTURE_ID_BASE && item.id < FUTURE_ID_BASE + FUTURE_ID_SPAN)
      .map((item) => ({ id: item.id }));
    if (ours.length) await LocalNotifications.cancel({ notifications: ours });
    if (!enabled || reminders.length === 0) return true;
    await LocalNotifications.schedule({
      notifications: reminders.map((reminder) => ({
        id: notificationId(reminder.application.id, FUTURE_ID_BASE, FUTURE_ID_SPAN),
        title: 'Follow up on your application',
        body: `${reminder.application.company} — ${reminder.application.role}: no reply yet. Open AiVance to follow up.`,
        schedule: { at: new Date(reminder.dueAt) },
        extra: { applicationId: reminder.application.id },
      })),
    });
    return true;
  } catch {
    return false;
  }
}

export async function showNativeFollowUpNotifications(reminders: FollowUpReminder[]): Promise<boolean> {
  if (!isNativeApp() || reminders.length === 0) return false;
  try {
    const { LocalNotifications } = await localNotifications();
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') return false;
    await LocalNotifications.schedule({
      notifications: reminders.map((reminder) => ({
        id: notificationId(reminder.application.id, NOW_ID_BASE, NOW_ID_SPAN),
        title: 'Follow up on your application',
        body: `${reminder.application.company} — ${reminder.application.role}: no reply after ${reminder.daysWaiting} days.`,
        schedule: { at: new Date(Date.now() + 2000) },
        extra: { applicationId: reminder.application.id },
      })),
    });
    return true;
  } catch {
    return false;
  }
}

export async function showWebSavedSearchNotification(count: number): Promise<boolean> {
  if (isNativeApp() || count <= 0) return false;
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const title = 'New jobs match your saved searches';
  const body = `${count} new role${count === 1 ? '' : 's'} match your saved searches. Open AiVance to review.`;
  const options: NotificationOptions = {
    body,
    tag: 'aivance-saved-search',
    icon: './icons/icon-192.png',
    badge: './icons/favicon-32.png',
    data: { path: './#/jobs' },
  };
  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        await registration.showNotification(title, options);
        return true;
      }
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export async function showNativeSavedSearchNotification(count: number): Promise<boolean> {
  if (!isNativeApp() || count <= 0) return false;
  try {
    const { LocalNotifications } = await localNotifications();
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') return false;
    const pending = await LocalNotifications.getPending();
    const ours = pending.notifications
      .filter((item) => item.id >= SEARCH_NOW_ID_BASE && item.id < SEARCH_NOW_ID_BASE + SEARCH_NOW_ID_SPAN)
      .map((item) => ({ id: item.id }));
    if (ours.length) await LocalNotifications.cancel({ notifications: ours });
    const id = SEARCH_NOW_ID_BASE + Math.floor(Math.random() * SEARCH_NOW_ID_SPAN);
    await LocalNotifications.schedule({
      notifications: [{
        id,
        title: 'New jobs match your saved searches',
        body: `${count} new role${count === 1 ? '' : 's'} match your saved searches. Open AiVance to review.`,
        schedule: { at: new Date(Date.now() + 2000) },
        extra: { path: '/jobs', count },
      }],
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncNativeSavedSearchDigest(enabled: boolean): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const { LocalNotifications } = await localNotifications();
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') return false;
    try { await LocalNotifications.cancel({ notifications: [{ id: SEARCH_DIGEST_ID }] }); } catch { /* noop */ }
    if (!enabled) return true;
    const now = new Date();
    const next = new Date(now);
    next.setHours(9, 0, 0, 0);
    if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
    await LocalNotifications.schedule({
      notifications: [{
        id: SEARCH_DIGEST_ID,
        title: 'Check new job matches',
        body: 'Open AiVance to see new roles matching your saved searches.',
        schedule: { at: next, repeats: true, every: 'day' },
        extra: { path: '/jobs' },
      }],
    });
    return true;
  } catch {
    return false;
  }
}
