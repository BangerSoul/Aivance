import type { PipelineApplication } from '../types';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const FOLLOW_UP_SNOOZE_DAYS = 3;
export const FOLLOW_UP_NOTIFY_COOLDOWN_MS = DAY_MS;

export interface FollowUpReminder {
  application: PipelineApplication;
  appliedAt: number;
  dueAt: number;
  daysWaiting: number;
  daysOverdue: number;
}

function activityTime(app: PipelineApplication): number {
  const updated = app.updatedAt ? Date.parse(app.updatedAt) : NaN;
  if (Number.isFinite(updated)) return updated;
  const created = Date.parse(app.createdAt);
  return Number.isFinite(created) ? created : Date.now();
}

export function followUpDueAt(app: PipelineApplication, followUpDays: number): number {
  return activityTime(app) + Math.max(1, followUpDays) * DAY_MS;
}

function reminderFor(app: PipelineApplication, followUpDays: number, now: number): FollowUpReminder | null {
  if (app.closed || app.stage !== 'Applied') return null;
  if (app.followUpSnoozedUntil) {
    const snoozedUntil = Date.parse(app.followUpSnoozedUntil);
    if (Number.isFinite(snoozedUntil) && snoozedUntil > now) return null;
  }
  const appliedAt = activityTime(app);
  const dueAt = appliedAt + Math.max(1, followUpDays) * DAY_MS;
  return {
    application: app,
    appliedAt,
    dueAt,
    daysWaiting: Math.max(1, Math.floor((now - appliedAt) / DAY_MS)),
    daysOverdue: Math.max(0, Math.floor((now - dueAt) / DAY_MS)),
  };
}

export function followUpReminders(pipeline: PipelineApplication[], followUpDays: number, now = Date.now()): FollowUpReminder[] {
  return pipeline
    .map((app) => reminderFor(app, followUpDays, now))
    .filter((reminder): reminder is FollowUpReminder => Boolean(reminder))
    .sort((a, b) => a.dueAt - b.dueAt);
}

export function dueFollowUpReminders(pipeline: PipelineApplication[], followUpDays: number, now = Date.now()): FollowUpReminder[] {
  return followUpReminders(pipeline, followUpDays, now).filter((reminder) => reminder.dueAt <= now);
}

export function upcomingFollowUpReminders(pipeline: PipelineApplication[], followUpDays: number, now = Date.now()): FollowUpReminder[] {
  return followUpReminders(pipeline, followUpDays, now).filter((reminder) => reminder.dueAt > now);
}

export function shouldNotifyFollowUp(app: PipelineApplication, now = Date.now()): boolean {
  if (!app.followUpNotifiedAt) return true;
  const last = Date.parse(app.followUpNotifiedAt);
  if (!Number.isFinite(last)) return true;
  return now - last >= FOLLOW_UP_NOTIFY_COOLDOWN_MS;
}

export function followUpNotificationText(reminders: FollowUpReminder[]): { title: string; body: string } {
  if (reminders.length === 1) {
    const reminder = reminders[0];
    return {
      title: 'Follow up on your application',
      body: `${reminder.application.company} — ${reminder.application.role}: no reply after ${reminder.daysWaiting} days. Open AiVance to follow up.`,
    };
  }
  return {
    title: `${reminders.length} applications need a follow-up`,
    body: reminders.slice(0, 3).map((reminder) => `${reminder.application.company} (${reminder.application.role})`).join(', ')
      + `${reminders.length > 3 ? ' and more' : ''}. Open AiVance to follow up.`,
  };
}
