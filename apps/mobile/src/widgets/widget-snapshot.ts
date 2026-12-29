/**
 * Pure rules for the home-screen widget. The app saves a small snapshot whenever its own data changes;
 * the widget draws from that snapshot alone, so it never needs a sign-in token in the background.
 */

export type WidgetAppearance = "light" | "dark" | "system";

export type WidgetWord = {
  /** UTC date (YYYY-MM-DD) the word belongs to, the same key Home uses to pick the daily word. */
  key: string;
  text: string;
  transliteration: string | null;
  meaning: string | null;
  audio: string | null;
};

export type WidgetSnapshot = {
  version: 1;
  userId: string;
  language: string;
  appearance: WidgetAppearance;
  /** The learner's own date (YYYY-MM-DD) when the dashboard was read, from the server. */
  day: string;
  /** `streak_days` from the dashboard. It counts today only once today has study. */
  streak: number;
  /** Whether `day` already had study when the dashboard was read. */
  studiedOnDay: boolean;
  word: WidgetWord | null;
  savedAt: string;
};

export type WidgetView =
  | { kind: "signed-out" }
  | { kind: "stale"; appearance: WidgetAppearance }
  | { kind: "ready"; appearance: WidgetAppearance; streak: number; studiedToday: boolean; word: WidgetWord | null };

/** Snapshots older than this show "open Fidel" instead of numbers that may be wrong. */
export const STALE_AFTER_DAYS = 7;

type DashboardPart = {
  streak_days: number;
  words_learned_today: number;
  weekly_activity: readonly { date: string; events: number }[];
};
type DailyWordPart = {
  text: string;
  transliteration?: string | null;
  meaning?: string | null;
  translations?: readonly { language_code: string; meaning: string | null }[];
  audio?: { url?: string | null } | null;
};

export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`, both YYYY-MM-DD. */
export function daysBetween(from: string, to: string): number {
  const ms = (day: string) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
  return Math.round((ms(to) - ms(from)) / 86_400_000);
}

export function widgetWord(word: DailyWordPart | null | undefined, fetchedAt: Date): WidgetWord | null {
  if (!word?.text) return null;
  const english = word.translations?.find((item) => item.language_code === "en")?.meaning ?? word.meaning ?? null;
  return { key: utcDay(fetchedAt), text: word.text, transliteration: word.transliteration ?? null, meaning: english, audio: word.audio?.url ?? null };
}

export function buildSnapshot(input: {
  userId: string;
  language: string;
  appearance: WidgetAppearance;
  dashboard: DashboardPart;
  word: WidgetWord | null;
  now: Date;
}): WidgetSnapshot {
  const { dashboard, now } = input;
  // The dashboard's last week entry is the learner's own today, in their saved time zone.
  const today = dashboard.weekly_activity.at(-1);
  return {
    version: 1,
    userId: input.userId,
    language: input.language,
    appearance: input.appearance,
    day: today?.date ?? localDay(now),
    streak: dashboard.streak_days,
    studiedOnDay: (today?.events ?? 0) > 0 || dashboard.words_learned_today > 0,
    word: input.word,
    savedAt: now.toISOString(),
  };
}

/** Same content, ignoring when it was saved, so the widget isn't redrawn for nothing. */
export function sameSnapshot(a: WidgetSnapshot | null, b: WidgetSnapshot | null): boolean {
  if (!a || !b) return a === b;
  return JSON.stringify({ ...a, savedAt: "" }) === JSON.stringify({ ...b, savedAt: "" });
}

/**
 * What the widget shows at `now`. The streak follows the server's rule: it holds through the day after
 * the last day with study and is gone after a day without any. Study done on the website while the app
 * stays closed is only seen once the app opens again.
 */
export function widgetView(snapshot: WidgetSnapshot | null, now: Date): WidgetView {
  if (!snapshot) return { kind: "signed-out" };
  const appearance = snapshot.appearance;
  const saved = new Date(snapshot.savedAt);
  if (Number.isNaN(saved.getTime()) || (now.getTime() - saved.getTime()) / 86_400_000 > STALE_AFTER_DAYS) return { kind: "stale", appearance };
  const since = daysBetween(snapshot.day, localDay(now));
  const streak = since <= 0 ? snapshot.streak : since === 1 && snapshot.studiedOnDay ? snapshot.streak : 0;
  const word = snapshot.word?.key === utcDay(now) ? snapshot.word : null;
  return { kind: "ready", appearance, streak, studiedToday: since <= 0 && snapshot.studiedOnDay, word };
}

/** True when the widget has no word for today yet and may try to fetch it. */
export function needsWord(snapshot: WidgetSnapshot | null, now: Date): boolean {
  return !!snapshot && snapshot.word?.key !== utcDay(now);
}

export const WIDGET_LINK = "et.fidelapp.mobile://widget";
export type WidgetTarget = { to: "word"; play: boolean };

export function widgetLink(play = false): string {
  return `${WIDGET_LINK}/word${play ? "?play=1" : ""}`;
}

export function parseWidgetLink(url: string | null | undefined): WidgetTarget | null {
  if (!url?.startsWith(`${WIDGET_LINK}/word`)) return null;
  return { to: "word", play: /[?&]play=1(&|$)/.test(url) };
}
