import type { DashboardSummary } from "@/lib/api/dashboard";
import { msg, t } from "../i18n/translate.ts";

/** Streak days that earn a short note from Noel, once the learner has studied today (the API's last activity day). */
export const streakMilestones = [3, 7, 14, 30, 100] as const;

export function isStreakMilestone(streakDays: number, activity: DashboardSummary["weekly_activity"]): boolean {
  const today = activity.at(-1);
  return (streakMilestones as readonly number[]).includes(streakDays)
    && Boolean(today && (today.events > 0 || today.minutes > 0));
}

/** Whole days since the learner last studied, from the API's learner-local activity; null if none is recorded. */
export function daysSinceStudy(activity: DashboardSummary["weekly_activity"]): number | null {
  const today = activity.at(-1)?.date;
  if (!today) return null;
  const last = [...activity].reverse().find((day) => day.events > 0 || day.minutes > 0);
  if (!last) return null;
  const gap = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last.date}T00:00:00Z`)) / 86_400_000;
  return Number.isFinite(gap) ? Math.max(0, Math.round(gap)) : null;
}

export type HomeNoelMoment = { kind: "first" | "return"; step: number; text: string };

/**
 * Noel speaks on Home only when there is something new to say: a first lesson, or a return after
 * two or more days away. The streak milestone note wins, so Home never shows two Noels at once.
 */
export function homeNoelMoment(data: Pick<DashboardSummary, "learned_words" | "lessons_completed" | "current_lesson" | "streak_days" | "weekly_activity">): HomeNoelMoment | null {
  if (!data.weekly_activity.length || isStreakMilestone(data.streak_days, data.weekly_activity)) return null;
  if (data.learned_words === 0 && data.lessons_completed === 0) {
    return { kind: "first", step: 0, text: data.current_lesson ? t("Listen to each word, then see what you remember. Your first words count toward today’s goal.") : t("Choose a topic. Your first words count toward today’s goal.") };
  }
  const gap = daysSinceStudy(data.weekly_activity);
  if (gap === null || gap >= 2) return { kind: "return", step: 1, text: t("It’s been a while. One word is enough today.") };
  return null;
}

/** Noel's note at the end of a lesson: names the lesson and its words. */
export function lessonCompleteLine(topic: string, wordCount: number): string {
  if (wordCount <= 0) return t("You finished every word in {topic}.", { topic });
  if (wordCount === 1) return t("You finished the word in {topic}. It’s yours now.", { topic });
  return t("You finished all {count} words in {topic}. They’re yours now.", { count: wordCount, topic });
}

/** Noel's note when a page could not load: never the learner's fault. */
export function noelStuckLine(online: boolean): string {
  return online
    ? t("That didn’t load on our side. It’s not you. Try again in a moment.")
    : t("You seem to be offline. Your words are saved and will be here when you’re back.");
}

/** Shown once, on the learner's first Dictionary visit. */
export const dictionaryIntroLine = msg("This is our word shelf. Tap a word to hear it, and mark it for review when you want it back.");
export const DICTIONARY_INTRO_KEY = "fidel:noel-dictionary-intro";
