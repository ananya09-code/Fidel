import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState, Linking } from "react-native";
import { getDashboard } from "@/lib/api/dashboard";
import type { LearningLanguage } from "@/lib/languages";
import type { ApiToken } from "../api";
import { alarmSupported, syncAlarms } from "./alarms";
import { useAlarmSettings } from "./alarmStore";
import { goalMetToday } from "./alarmToday";
import { currentLanguage } from "../i18n/translate.ts";

export const ALARM_START_LINK = "et.fidelapp.mobile://alarm/start";

/**
 * Keeps this phone's alarms in line with the saved alarm settings. Today's alarm moves to next
 * week once today's word goal is met. The dashboard query is shared with Home and Profile, so a
 * finished lesson refreshes it.
 */
export function useAlarmSync(token: ApiToken, userId: string | null | undefined, language: LearningLanguage | undefined, fallbackTime?: string) {
  const client = useQueryClient();
  const settings = useAlarmSettings(userId, fallbackTime);
  const enabled = alarmSupported && !!settings?.enabled && !!language;
  const dashboard = useQuery({
    queryKey: ["dashboard", language], enabled,
    queryFn: ({ signal }) => getDashboard(token, language!, signal),
  });
  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void client.invalidateQueries({ queryKey: ["dashboard", language] });
    });
    return () => sub.remove();
  }, [client, enabled, language]);
  const appLanguage = currentLanguage();
  const skipToday = goalMetToday(dashboard.data);
  useEffect(() => {
    if (!alarmSupported || !settings) return;
    void syncAlarms(settings, skipToday).catch(() => undefined);
  }, [settings?.enabled, settings?.time, settings?.days, settings?.snooze, skipToday, appLanguage]);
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
