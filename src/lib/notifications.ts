import type { FollowUpReminder } from './followUp';
import { followUpNotificationText } from './followUp';

type PermissionState = NotificationPermission | 'unsupported';

const FUTURE_ID_BASE = 700_000_000;
const FUTURE_ID_SPAN = 80_000_000;
const NOW_ID_BASE = 800_000_000;
const NOW_ID_SPAN = 80_000_000;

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
