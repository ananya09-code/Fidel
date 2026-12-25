import { t, tn } from "../i18n/translate.ts";

/** Pure rules for what today's alarm says, from data the live API already provides. */

export type AlarmReason = { kind: "goal" | "review"; title: string; body: string };

export function alarmReason(dashboard: { daily_word_goal: number; words_learned_today: number } | undefined, dueReviews: number): AlarmReason | null {
  if (!dashboard) return { kind: "goal", title: t("Time for your Fidel words"), body: t("Noel has a word ready for you.") };
  const left = dashboard.daily_word_goal - dashboard.words_learned_today;
  if (left > 0) {
    return { kind: "goal", title: t("A few words for today"), body: tn(left, "{count} word to reach your daily goal.", "{count} words to reach your daily goal.") };
  }
  if (dueReviews > 0) {
    return { kind: "review", title: t("Your word quiz is ready"), body: tn(dueReviews, "{count} word is ready to revisit.", "{count} words are ready to revisit.") };
  }
  return null;
}

/** Today's goal is met, so today's alarm can be skipped. Unknown data never skips. */
export function goalMetToday(dashboard: { daily_word_goal: number; words_learned_today: number } | undefined): boolean {
  return !!dashboard && dashboard.words_learned_today >= dashboard.daily_word_goal;
}

/** The same word all day, a different one tomorrow. */
export function wordOfTheDay<T>(words: readonly T[], date: Date): T | undefined {
  if (!words.length) return undefined;
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return words[day % words.length];
}
