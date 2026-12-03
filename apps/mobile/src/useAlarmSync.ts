import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState, Linking } from "react-native";
import type { UserPreferences } from "@/lib/api/preferences";
import type { ApiToken } from "./api";
import { getAlarmToday } from "./alarmApi";
import { alarmSupported, syncAlarms } from "./alarms";

export const ALARM_START_LINK = "et.fidelapp.mobile://alarm/start";

/**
 * Keeps this device's alarms in line with saved settings. Today's alarm is skipped once the
 * API says nothing is owed today, for example after the daily goal is reached.
 */
export function useAlarmSync(token: ApiToken, prefs: UserPreferences | undefined) {
  const client = useQueryClient();
  const enabled = alarmSupported && !!prefs?.onboarding_completed && !!prefs.alarm_enabled;
  const today = useQuery({
    queryKey: ["alarm-today"], enabled, staleTime: 5 * 60_000,
    queryFn: ({ signal }) => getAlarmToday(token, signal),
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void client.invalidateQueries({ queryKey: ["alarm-today"] });
    });
    return () => sub.remove();
  }, [client]);
  const skipToday = today.data ? today.data.reminder === null : false;
  useEffect(() => {
    if (!alarmSupported || !prefs?.onboarding_completed) return;
    void syncAlarms(prefs, skipToday).catch(() => undefined);
  }, [prefs?.onboarding_completed, prefs?.alarm_enabled, prefs?.alarm_days, prefs?.alarm_snooze_minutes, prefs?.reminder_time, skipToday]);
}

/** Calls `open` with "learn" or "review" when the alarm's Start button opened the app. */
export function useAlarmLink(open: (to: "learn" | "review") => void) {
  useEffect(() => {
    const handle = (url: string | null | undefined) => {
      if (!url?.startsWith(ALARM_START_LINK)) return;
      open(url.includes("to=review") ? "review" : "learn");
    };
    void Linking.getInitialURL().then(handle);
    const sub = Linking.addEventListener("url", ({ url }) => handle(url));
    return () => sub.remove();
  }, []);
}
