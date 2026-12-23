/** Pure rules for what today's alarm says, from data the live API already provides. */

export type AlarmReason = { kind: "goal" | "review"; title: string; body: string };

export function alarmReason(dashboard: { daily_word_goal: number; words_learned_today: number } | undefined, dueReviews: number): AlarmReason | null {
  if (!dashboard) return { kind: "goal", title: "Time for your Fidel words", body: "Noel has a word ready for you." };
  const left = dashboard.daily_word_goal - dashboard.words_learned_today;
  if (left > 0) {
    return { kind: "goal", title: "A few words for today", body: `${left} ${left === 1 ? "word" : "words"} to reach your daily goal.` };
  }
  if (dueReviews > 0) {
    return { kind: "review", title: "Your word quiz is ready", body: `${dueReviews} ${dueReviews === 1 ? "word is" : "words are"} ready to revisit.` };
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
