import notifee, {
  AlarmType, AndroidCategory, AndroidImportance, AndroidNotificationSetting, AndroidVisibility,
  AuthorizationStatus, EventType, RepeatFrequency, TriggerType, type Event, type Notification,
} from "react-native-notify-kit";
import { alarmActivity, alarmSupported, canUseFullScreenIntent, openFullScreenIntentSettings } from "../modules/fidel-alarm";
import { planAlarms } from "./alarmPlan";

export { alarmSupported };

const CHANNEL = "fidel-alarm-v1";
const PREFIX = "fidel-alarm-";
const SNOOZE_ID = PREFIX + "snooze";
/** Stop ringing on its own after ten minutes, like a clock alarm. */
const RING_FOR_MS = 10 * 60 * 1000;

export type AlarmSettings = {
  alarm_enabled: boolean; alarm_days: number; alarm_snooze_minutes: number; reminder_time: string;
};

export type AlarmAccess = { notifications: boolean; exactAlarms: boolean; fullScreen: boolean };

async function ensureChannel() {
  await notifee.createChannel({
    id: CHANNEL, name: "Learning alarm", description: "Your daily Fidel alarm",
    importance: AndroidImportance.HIGH, visibility: AndroidVisibility.PUBLIC,
    sound: "default", vibration: true, vibrationPattern: [400, 600, 400, 600],
  });
}

function alarmNotification(id: string, snoozeMinutes: number): Notification {
  const open = { id: "alarm", launchActivity: alarmActivity ?? "default" };
  return {
    id,
    title: "Time for your Fidel words",
    body: "Noel has a word ready for you.",
    data: { fidel: "alarm", snooze: String(snoozeMinutes) },
    android: {
      channelId: CHANNEL, category: AndroidCategory.ALARM, importance: AndroidImportance.HIGH,
      visibility: AndroidVisibility.PUBLIC, loopSound: true, autoCancel: false, timeoutAfter: RING_FOR_MS,
      fullScreenAction: open, pressAction: open,
      actions: [
        { title: `Snooze ${snoozeMinutes} min`, pressAction: { id: "snooze" } },
        { title: "Done for today", pressAction: { id: "done" } },
      ],
    },
  };
}

/** Cancel every Fidel alarm on this device, for example on sign-out or when turned off. */
export async function cancelAlarms() {
  if (!alarmSupported) return;
  const ids = (await notifee.getTriggerNotificationIds()).filter((id) => id.startsWith(PREFIX));
  if (ids.length) await notifee.cancelTriggerNotifications(ids);
  await stopRinging();
}

/** Silence a ringing alarm without changing future ones. */
export async function stopRinging() {
  if (!alarmSupported) return;
  const shown = (await notifee.getDisplayedNotifications()).map((entry) => entry.id).filter((id): id is string => !!id?.startsWith(PREFIX));
  if (shown.length) await notifee.cancelDisplayedNotifications(shown);
}

/**
 * Keep one weekly alarm per chosen weekday. With `skipToday`, today's alarm moves to next week
 * because nothing is owed today. Creating a trigger with an existing id replaces it.
 */
export async function syncAlarms(settings: AlarmSettings, skipToday: boolean, now = new Date()) {
  if (!alarmSupported) return;
  if (!settings.alarm_enabled) { await cancelAlarms(); return; }
  await ensureChannel();
  const plan = planAlarms(settings.alarm_days, settings.reminder_time, now, skipToday);
  const keep = new Set(plan.map((alarm) => alarm.id));
  const stale = (await notifee.getTriggerNotificationIds()).filter((id) => id.startsWith(PREFIX) && id !== SNOOZE_ID && !keep.has(id));
  if (stale.length) await notifee.cancelTriggerNotifications(stale);
  for (const alarm of plan) {
    await notifee.createTriggerNotification(alarmNotification(alarm.id, settings.alarm_snooze_minutes), {
      type: TriggerType.TIMESTAMP, timestamp: alarm.timestamp, repeatFrequency: RepeatFrequency.WEEKLY,
      alarmManager: { type: AlarmType.SET_ALARM_CLOCK },
    });
  }
}

export async function snooze(minutes: number) {
  if (!alarmSupported) return;
  await stopRinging();
  await ensureChannel();
  await notifee.createTriggerNotification(alarmNotification(SNOOZE_ID, minutes), {
    type: TriggerType.TIMESTAMP, timestamp: Date.now() + minutes * 60_000,
    alarmManager: { type: AlarmType.SET_ALARM_CLOCK },
  });
}

export async function doneForToday() {
  if (!alarmSupported) return;
  await stopRinging();
  await notifee.cancelTriggerNotification(SNOOZE_ID);
}

export async function alarmAccess(): Promise<AlarmAccess> {
  if (!alarmSupported) return { notifications: false, exactAlarms: false, fullScreen: false };
  const settings = await notifee.getNotificationSettings();
  return {
    notifications: settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED,
    exactAlarms: settings.android.alarm !== AndroidNotificationSetting.DISABLED,
    fullScreen: canUseFullScreenIntent(),
  };
}

export async function requestNotifications() {
  const settings = await notifee.requestPermission();
  if (settings.authorizationStatus < AuthorizationStatus.AUTHORIZED) await notifee.openNotificationSettings();
}
export const openExactAlarmSettings = () => notifee.openAlarmPermissionSettings();
export { openFullScreenIntentSettings };

/** Notification button presses. Registered once in index.ts for both foreground and background. */
export async function handleAlarmEvent({ type, detail }: Event) {
  if (type !== EventType.ACTION_PRESS || detail.notification?.data?.fidel !== "alarm") return;
  const minutes = Number(detail.notification.data.snooze) || 10;
  if (detail.pressAction?.id === "snooze") await snooze(minutes);
  else if (detail.pressAction?.id === "done") await doneForToday();
}
