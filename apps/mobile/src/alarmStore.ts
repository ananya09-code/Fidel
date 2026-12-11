import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { EVERY_DAY, parseTime } from "./alarmPlan";

/**
 * Alarm settings live on this phone, per account, so the alarm needs no server change.
 * Weekday bits: Monday = 1 ... Sunday = 64.
 */
export type AlarmSettings = { enabled: boolean; time: string; days: number; snooze: 5 | 10 | 15 };

export const defaultAlarm: AlarmSettings = { enabled: false, time: "19:00", days: EVERY_DAY, snooze: 10 };

const keyFor = (userId: string) => `fidel_alarm_${userId.replace(/[^A-Za-z0-9._-]/g, "_")}`;
const listeners = new Set<(userId: string, settings: AlarmSettings) => void>();

export function parseAlarm(raw: string | null, fallbackTime?: string): AlarmSettings {
  const base = { ...defaultAlarm, time: fallbackTime && parseTime(fallbackTime) ? fallbackTime : defaultAlarm.time };
  if (!raw) return base;
  try {
    const value = JSON.parse(raw) as Partial<AlarmSettings>;
    return {
      enabled: value.enabled === true,
      time: typeof value.time === "string" && parseTime(value.time) ? value.time : base.time,
      days: Number.isInteger(value.days) && value.days! >= 0 && value.days! <= EVERY_DAY ? value.days! : base.days,
      snooze: value.snooze === 5 || value.snooze === 15 ? value.snooze : 10,
    };
  } catch {
    return base;
  }
}

export async function loadAlarm(userId: string, fallbackTime?: string) {
  return parseAlarm(await SecureStore.getItemAsync(keyFor(userId)).catch(() => null), fallbackTime);
}

export async function saveAlarm(userId: string, settings: AlarmSettings) {
  await SecureStore.setItemAsync(keyFor(userId), JSON.stringify(settings));
  listeners.forEach((listener) => listener(userId, settings));
}

/** Saved alarm settings for this account, updated everywhere when any screen saves them. */
export function useAlarmSettings(userId: string | null | undefined, fallbackTime?: string) {
  const [settings, setSettings] = useState<AlarmSettings>();
  useEffect(() => {
    if (!userId) return;
    let live = true;
    void loadAlarm(userId, fallbackTime).then((loaded) => { if (live) setSettings(loaded); });
    const listener = (id: string, next: AlarmSettings) => { if (id === userId) setSettings(next); };
    listeners.add(listener);
    return () => { live = false; listeners.delete(listener); };
  }, [userId, fallbackTime]);
  return settings;
}
