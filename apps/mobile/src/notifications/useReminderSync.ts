import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";
import { getDashboard } from "@/lib/api/dashboard";
import type { UserPreferences } from "@/lib/api/preferences";
import { getSpacedReviews } from "@/lib/api/reviews";
import type { ApiToken } from "../api";
import { useAlarmSettings } from "../alarms/alarmStore";
import { planReminders, type ReminderDestination, type ReminderProgress } from "./reminderPlan";
import { askForNotificationsOnce, onReminderOpen, remindersSupported, syncReminders } from "./reminders";
import { currentLanguage } from "../i18n/translate.ts";

/**
 * Keeps this phone's daily notifications in line with the learner's reminder settings and progress.
 * The dashboard and quiz queries are shared with Home, Review and the alarm, so finishing a lesson
 * replans today's reminder (and drops it once the goal is met). The alarm owns the days it rings.
 */
export function useReminderSync(token: ApiToken, userId: string | null | undefined, prefs: UserPreferences | undefined, inApp: boolean) {
  const client = useQueryClient();
  const language = prefs?.onboarding_completed ? prefs.learning_language : undefined;
  const enabled = remindersSupported && !!language;
  const alarm = useAlarmSettings(enabled ? userId : null, prefs?.reminder_time);
  const dashboard = useQuery({
    queryKey: ["dashboard", language], enabled,
    queryFn: ({ signal }) => getDashboard(token, language!, signal),
  });
  const spaced = useQuery({
    queryKey: ["spaced", language], enabled,
    queryFn: ({ signal }) => getSpacedReviews(token, language!, signal),
  });

  const progress: ReminderProgress | undefined = dashboard.data && {
    daily_word_goal: dashboard.data.daily_word_goal,
    words_learned_today: dashboard.data.words_learned_today,
    study_minutes_today: dashboard.data.study_minutes_today,
    streak_days: dashboard.data.streak_days,
    due_reviews: spaced.data?.due_count ?? 0,
  };
  const alarmDays = alarm?.enabled ? alarm.days : 0;
  const choices = prefs && {
    reminders_enabled: prefs.reminders_enabled, streak_notifications_enabled: prefs.streak_notifications_enabled,
    quiz_notifications_enabled: prefs.quiz_notifications_enabled, reminder_time: prefs.reminder_time,
  };
  const signature = JSON.stringify([choices, progress, alarmDays, alarm === undefined, currentLanguage()]);

  // Replan on every change and whenever the app comes back to the front (a new day may have started).
  useEffect(() => {
    if (!enabled || !choices || alarm === undefined || !userId) return;
    const run = () => void syncReminders(planReminders(choices, progress, new Date(), alarmDays), userId).catch(() => undefined);
    run();
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") run(); });
    return () => sub.remove();
  }, [enabled, signature, userId]);

  // Fresh progress when the app comes back, which then replans through the effect above.
  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      void client.invalidateQueries({ queryKey: ["dashboard", language] });
      void client.invalidateQueries({ queryKey: ["spaced", language] });
    });
    return () => sub.remove();
  }, [client, enabled, language]);

  // Ask for permission once, after setup and the tour, and only if a reminder is turned on.
  const wantsReminders = !!choices && (choices.reminders_enabled || choices.streak_notifications_enabled || choices.quiz_notifications_enabled);
  useEffect(() => {
    if (enabled && inApp && wantsReminders) void askForNotificationsOnce().catch(() => undefined);
  }, [enabled, inApp, wantsReminders]);
}

/** Calls `open` with "learn" or "review" when a reminder notification opened the app. */
export function useReminderLink(open: (to: ReminderDestination) => void) {
  useEffect(() => onReminderOpen(open), []);
}
