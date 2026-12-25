import * as SecureStore from "expo-secure-store";
import notifee, {
  AlarmType, AndroidImportance, AndroidStyle, AndroidVisibility, AuthorizationStatus, EventType, TriggerType, type Event,
} from "react-native-notify-kit";
import { alarmSupported } from "../../modules/fidel-alarm";
import { addToHistory, firedFrom, parseRecords, toRecord, type ReminderRecord } from "./notificationFeed";
import { REMINDER_PREFIX, type PlannedReminder, type ReminderDestination, type ReminderKind } from "./reminderPlan";
import { msg, t } from "../i18n/translate.ts";

/**
 * Ordinary daily notifications scheduled on this phone. They use the notification library and
 * permissions already in the release build, so they ship over the air. Android only, like the alarm.
 */
export const remindersSupported = alarmSupported;

const CHANNEL = "fidel-reminders-v1";
const ASKED_KEY = "fidel_reminder_permission_asked";
/** Fidel green: tints the small icon's circle and the action buttons. */
const ACCENT = "#24583d";

/** Noel's face for the round picture, and a wide picture shown when the reminder is pulled open. */
const art: Record<ReminderKind, { icon: number; picture: number; action: string }> = {
  streak: { icon: require("../../assets/reminders/icon-streak.png"), picture: require("../../assets/reminders/streak.png"), action: msg("Start lesson") },
  goal: { icon: require("../../assets/reminders/icon-goal.png"), picture: require("../../assets/reminders/goal.png"), action: msg("Start lesson") },
  quiz: { icon: require("../../assets/reminders/icon-quiz.png"), picture: require("../../assets/reminders/quiz.png"), action: msg("Review now") },
};

// Per-account storage: the last scheduled plan, the reminders that went off, and when the page was last opened.
const storeKey = (name: string, userId: string) => `fidel_${name}_${userId.replace(/[^A-Za-z0-9._-]/g, "_")}`;
const historyListeners = new Set<() => void>();

export async function loadReminderHistory(userId: string): Promise<ReminderRecord[]> {
  return parseRecords(await SecureStore.getItemAsync(storeKey("reminder_history", userId)).catch(() => null));
}

export async function loadLastSeen(userId: string): Promise<number> {
  const value = Number(await SecureStore.getItemAsync(storeKey("notifications_seen", userId)).catch(() => null));
  return Number.isFinite(value) ? value : 0;
}

export async function saveLastSeen(userId: string, at = Date.now()) {
  await SecureStore.setItemAsync(storeKey("notifications_seen", userId), String(at));
  historyListeners.forEach((listener) => listener());
}

/** Re-render the bell and the page when history or the seen time changes. */
export function onHistoryChange(listener: () => void) {
  historyListeners.add(listener);
  return () => { historyListeners.delete(listener); };
}

/** Move reminders whose time has passed from the saved plan into the history, then save the new plan. */
async function recordHistory(userId: string, plan: PlannedReminder[]) {
  const planKey = storeKey("reminder_plan", userId);
  const previous = parseRecords(await SecureStore.getItemAsync(planKey).catch(() => null));
  const fired = (await notificationsAllowed()) ? firedFrom(previous, Date.now()) : [];
  if (fired.length) {
    const history = await loadReminderHistory(userId);
    await SecureStore.setItemAsync(storeKey("reminder_history", userId), JSON.stringify(addToHistory(history, fired)));
  }
  await SecureStore.setItemAsync(planKey, JSON.stringify(plan.map(toRecord)));
  if (fired.length) historyListeners.forEach((listener) => listener());
}

/** Forget this account's reminder history on the phone, for example on sign-out. */
export async function forgetReminderHistory(userId: string) {
  for (const name of ["reminder_plan", "reminder_history", "notifications_seen"]) {
    await SecureStore.deleteItemAsync(storeKey(name, userId)).catch(() => undefined);
  }
}

async function ensureChannel() {
  await notifee.createChannel({
    id: CHANNEL, name: t("Learning reminders"), description: t("Daily word goal, streak and quiz reminders"),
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
export async function syncReminders(plan: PlannedReminder[], userId: string) {
  if (!remindersSupported) return;
  await recordHistory(userId, plan).catch(() => undefined);
  const keep = new Set(plan.map((reminder) => reminder.id));
  const stale = (await notifee.getTriggerNotificationIds()).filter((id) => id.startsWith(REMINDER_PREFIX) && !keep.has(id));
  if (stale.length) await notifee.cancelTriggerNotifications(stale);
  if (!plan.length) return;
  await ensureChannel();
  for (const reminder of plan) {
    const look = art[reminder.kind];
    await notifee.createTriggerNotification({
      id: reminder.id, title: reminder.title, body: reminder.body,
      data: { fidel: "reminder", to: reminder.to, kind: reminder.kind },
      android: {
        channelId: CHANNEL, importance: AndroidImportance.HIGH, autoCancel: true, color: ACCENT,
        largeIcon: look.icon, circularLargeIcon: true,
        // Pulled open, the wide picture replaces Noel's round face.
        style: { type: AndroidStyle.BIGPICTURE, picture: look.picture, largeIcon: null },
        pressAction: { id: "default", launchActivity: "default" },
        actions: [
          { title: t(look.action), pressAction: { id: "open", launchActivity: "default" } },
          { title: t("Later"), pressAction: { id: "later" } },
        ],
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
  const notification = detail.notification;
  if (notification?.data?.fidel !== "reminder") return;
  const to = notification.data.to === "review" ? "review" : "learn";
  if (type === EventType.PRESS) { deliver(to); return; }
  if (type !== EventType.ACTION_PRESS) return;
  // Action buttons don't dismiss the notification on their own.
  if (notification.id) await notifee.cancelDisplayedNotification(notification.id).catch(() => undefined);
  if (detail.pressAction?.id === "open") deliver(to);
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
