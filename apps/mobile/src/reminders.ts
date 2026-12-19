import * as SecureStore from "expo-secure-store";
import notifee, {
  AlarmType, AndroidImportance, AndroidVisibility, AuthorizationStatus, EventType, TriggerType, type Event,
} from "react-native-notify-kit";
import { alarmSupported } from "../modules/fidel-alarm";
import { REMINDER_PREFIX, type PlannedReminder, type ReminderDestination } from "./reminderPlan";

/**
 * Ordinary daily notifications scheduled on this phone. They use the notification library and
 * permissions already in the release build, so they ship over the air. Android only, like the alarm.
 */
export const remindersSupported = alarmSupported;

const CHANNEL = "fidel-reminders-v1";
const ASKED_KEY = "fidel_reminder_permission_asked";

async function ensureChannel() {
  await notifee.createChannel({
    id: CHANNEL, name: "Learning reminders", description: "Daily word goal, streak and quiz reminders",
    importance: AndroidImportance.HIGH, visibility: AndroidVisibility.PUBLIC, sound: "default", vibration: true,
  });
}

/** Cancel every scheduled and shown reminder, for example on sign-out. */
export async function cancelReminders() {
  if (!remindersSupported) return;
  const ids = (await notifee.getTriggerNotificationIds()).filter((id) => id.startsWith(REMINDER_PREFIX));
  if (ids.length) await notifee.cancelTriggerNotifications(ids);
  const shown = (await notifee.getDisplayedNotifications()).map((entry) => entry.id)
    .filter((id): id is string => !!id?.startsWith(REMINDER_PREFIX));
  if (shown.length) await notifee.cancelDisplayedNotifications(shown);
}

/** Replace this phone's scheduled reminders with the plan. Creating a trigger with an existing id replaces it. */
export async function syncReminders(plan: PlannedReminder[]) {
  if (!remindersSupported) return;
  const keep = new Set(plan.map((reminder) => reminder.id));
  const stale = (await notifee.getTriggerNotificationIds()).filter((id) => id.startsWith(REMINDER_PREFIX) && !keep.has(id));
  if (stale.length) await notifee.cancelTriggerNotifications(stale);
  if (!plan.length) return;
  await ensureChannel();
  for (const reminder of plan) {
    await notifee.createTriggerNotification({
      id: reminder.id, title: reminder.title, body: reminder.body,
      data: { fidel: "reminder", to: reminder.to, kind: reminder.kind },
      android: {
        channelId: CHANNEL, importance: AndroidImportance.HIGH, autoCancel: true,
        pressAction: { id: "default", launchActivity: "default" },
      },
    }, {
      // Inexact but wakes a dozing phone, and needs no "Alarms & reminders" permission.
      type: TriggerType.TIMESTAMP, timestamp: reminder.timestamp,
      alarmManager: { type: AlarmType.SET_AND_ALLOW_WHILE_IDLE },
    });
  }
}

export async function notificationsAllowed() {
  if (!remindersSupported) return false;
  return (await notifee.getNotificationSettings()).authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

/** Ask for notification permission once per install. Later, Settings offers a button instead. */
export async function askForNotificationsOnce() {
  if (!remindersSupported) return;
  if (await SecureStore.getItemAsync(ASKED_KEY).catch(() => null)) return;
  await SecureStore.setItemAsync(ASKED_KEY, "1").catch(() => undefined);
  if (!(await notificationsAllowed())) await notifee.requestPermission();
}

// A tapped reminder opens the app on Learn or Review. Presses can arrive before the app has mounted.
let pending: ReminderDestination | null = null;
const listeners = new Set<(to: ReminderDestination) => void>();

function deliver(to: ReminderDestination) {
  if (listeners.size) listeners.forEach((listener) => listener(to));
  else pending = to;
}

/** Notification presses. Registered once in index.ts for both foreground and background. */
export async function handleReminderEvent({ type, detail }: Event) {
  if (type !== EventType.PRESS || detail.notification?.data?.fidel !== "reminder") return;
  deliver(detail.notification.data.to === "review" ? "review" : "learn");
}

/** Calls `open` when a reminder opened the app, including from a closed app. Returns an unsubscribe. */
export function onReminderOpen(open: (to: ReminderDestination) => void) {
  listeners.add(open);
  if (pending) { const to = pending; pending = null; open(to); }
  if (remindersSupported) {
    void notifee.getInitialNotification().then((initial) => {
      const data = initial?.notification.data;
      if (data?.fidel === "reminder") open(data.to === "review" ? "review" : "learn");
    }).catch(() => undefined);
  }
  return () => { listeners.delete(open); };
}
