import { t, tn } from "../i18n/translate.ts";

/**
 * Pure rules for the phone's daily learning notifications (no alarm, no server).
 * At most one notification a day, at the learner's reminder time, and none once today's word goal is met.
 * Today's notification uses live progress; later days use what the phone knew when the app was last open,
 * so their wording stays general. Opening the app replans everything.
 */

export type ReminderKind = "goal" | "streak" | "quiz";
export type ReminderDestination = "learn" | "review";

export type ReminderChoices = {
  reminders_enabled: boolean;
  streak_notifications_enabled: boolean;
  quiz_notifications_enabled: boolean;
  reminder_time: string;
};

export type ReminderProgress = {
  daily_word_goal: number;
  words_learned_today: number;
  study_minutes_today: number;
  streak_days: number;
  /** Spaced-review words due now. */
  due_reviews: number;
};

export type PlannedReminder = {
  id: string;
  timestamp: number;
  kind: ReminderKind;
  title: string;
  body: string;
  to: ReminderDestination;
};

export const REMINDER_PREFIX = "fidel-reminder-";
/** Days planned ahead, so reminders keep coming for a week even if the app stays closed. */
export const REMINDER_DAYS = 7;
/** A quiz nudge only when enough words are waiting to make a session worth it. */
export const QUIZ_MIN_DUE = 5;

function parseTime(value: string): { hour: number; minute: number } | null {
  const match = /^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(value);
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

export function dayKey(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Monday-first weekday index (0..6), the same as the alarm's. */
const weekdayIndex = (date: Date) => (date.getDay() + 6) % 7;

type Content = Omit<PlannedReminder, "id" | "timestamp">;

/** Today's reminder from live progress. Streak first, then words left, then a due quiz. */
export function todayReminder(choices: ReminderChoices, progress: ReminderProgress): Content | null {
  const left = progress.daily_word_goal - progress.words_learned_today;
  if (left <= 0) return null;
  const studiedToday = progress.words_learned_today > 0 || progress.study_minutes_today > 0;
  if (choices.streak_notifications_enabled && progress.streak_days > 0 && !studiedToday) {
    return { kind: "streak", to: "learn", title: tn(progress.streak_days, "Keep your {count} day going", "Keep your {count} days going"),
      body: t("Your streak ends at midnight. One short lesson keeps it alive.") };
  }
  if (choices.reminders_enabled) {
    return { kind: "goal", to: "learn", title: t("A few words for today"),
      body: tn(left, "{count} word left to reach your daily goal. Noel is waiting.", "{count} words left to reach your daily goal. Noel is waiting.") };
  }
  if (choices.quiz_notifications_enabled && progress.due_reviews >= QUIZ_MIN_DUE) {
    return { kind: "quiz", to: "review", title: t("Your word quiz is ready"),
      body: tn(progress.due_reviews, "{count} word is ready to review.", "{count} words are ready to review.") };
  }
  return null;
}

/** A later day's reminder. Without fresh progress the wording stays general. */
export function laterReminder(choices: ReminderChoices, progress: ReminderProgress | undefined, daysAhead: number): Content | null {
  const studiedToday = !!progress && (progress.words_learned_today > 0 || progress.study_minutes_today > 0);
  if (choices.streak_notifications_enabled && daysAhead === 1 && studiedToday) {
    return { kind: "streak", to: "learn", title: t("Keep your streak going"), body: t("A short lesson today keeps your streak alive.") };
  }
  if (choices.reminders_enabled) {
    const goal = progress?.daily_word_goal;
    return { kind: "goal", to: "learn", title: t("Time for your Fidel words"),
      body: goal ? tn(goal, "Your goal is {count} word today. Noel is waiting.", "Your goal is {count} words today. Noel is waiting.") : t("Noel has a few words ready for you.") };
  }
  if (choices.quiz_notifications_enabled && progress && progress.due_reviews >= QUIZ_MIN_DUE) {
    return { kind: "quiz", to: "review", title: t("Your word quiz is ready"), body: t("Some of your words are ready to review.") };
  }
  return null;
}

/**
 * One notification per day for the next week. Days on which the full-screen alarm rings are left to the alarm.
 * `progress` is undefined until the app has loaded it; then today is planned like a later day.
 */
export function planReminders(choices: ReminderChoices, progress: ReminderProgress | undefined, now: Date,
  alarmDays = 0): PlannedReminder[] {
  const time = parseTime(choices.reminder_time);
  if (!time) return [];
  const plan: PlannedReminder[] = [];
  for (let daysAhead = 0; daysAhead < REMINDER_DAYS; daysAhead++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead, time.hour, time.minute, 0, 0);
    if (at.getTime() <= now.getTime()) continue;
    if (alarmDays & (1 << weekdayIndex(at))) continue;
    const content = daysAhead === 0 && progress ? todayReminder(choices, progress) : laterReminder(choices, progress, daysAhead);
    if (content) plan.push({ id: REMINDER_PREFIX + dayKey(at), timestamp: at.getTime(), ...content });
  }
  return plan;
}
