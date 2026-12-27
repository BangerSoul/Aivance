import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { dueFollowUpReminders, shouldNotifyFollowUp, upcomingFollowUpReminders } from '../lib/followUp';
import {
  getNotificationPermission,
  isNativeApp,
  showNativeFollowUpNotifications,
  showWebFollowUpNotification,
  syncNativeFollowUpNotifications,
} from '../lib/notifications';

export default function FollowUpReminders() {
  const { state, patchApplicationReminder } = useStore();
  const navigate = useNavigate();
  const [now, setNow] = useState(Date.now());
  const enabled = state.settings.followUpNotifications;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isNativeApp()) return;
    let remove: (() => Promise<void>) | undefined;
    let cancelled = false;
    void (async () => {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const handle = await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
          const path = (event.notification.extra as { path?: string } | undefined)?.path;
          navigate(path || '/pipeline');
        });
        if (cancelled) await handle.remove();
        else remove = () => handle.remove();
      } catch {
        /* notifications are optional */
      }
    })();
    return () => {
      cancelled = true;
      if (remove) void remove();
    };
  }, [navigate]);

  const due = useMemo(
    () => dueFollowUpReminders(state.pipeline, state.settings.followUpDays, now),
    [state.pipeline, state.settings.followUpDays, now],
  );
  const upcoming = useMemo(
    () => upcomingFollowUpReminders(state.pipeline, state.settings.followUpDays, now),
    [state.pipeline, state.settings.followUpDays, now],
  );

  const dueKey = due.map((reminder) => `${reminder.application.id}:${reminder.dueAt}`).join('|');
  const upcomingKey = upcoming.map((reminder) => `${reminder.application.id}:${reminder.dueAt}`).join('|');
  const notifyTick = Math.floor(now / (60 * 60 * 1000));

  useEffect(() => {
    if (!enabled) {
      if (isNativeApp()) void syncNativeFollowUpNotifications([], false);
      return;
    }
    if (!isNativeApp() || upcoming.length === 0) return;
    let cancelled = false;
    void (async () => {
      const scheduled = await syncNativeFollowUpNotifications(upcoming, true);
      if (!scheduled || cancelled) return;
      for (const reminder of upcoming) {
        const scheduledMark = new Date(reminder.dueAt).toISOString();
        if (reminder.application.followUpNotifiedAt !== scheduledMark) {
          patchApplicationReminder(reminder.application.id, { followUpNotifiedAt: scheduledMark });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, upcomingKey]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void (async () => {
      const fresh = due.filter((reminder) => shouldNotifyFollowUp(reminder.application));
      if (fresh.length === 0) return;
      const shown = isNativeApp()
        ? await showNativeFollowUpNotifications(fresh)
        : (await getNotificationPermission()) === 'granted' && await showWebFollowUpNotification(fresh);
      if (!shown || cancelled) return;
      const notifiedAt = new Date().toISOString();
      for (const reminder of fresh) {
        patchApplicationReminder(reminder.application.id, { followUpNotifiedAt: notifiedAt });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, dueKey, notifyTick]);

  return null;
}
