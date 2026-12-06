/** Pure helpers for the leaderboard page (kept import-free for node --test). */

export type LeaderboardPeriod = "week" | "all_time";

export const leaderboardPeriods: { value: LeaderboardPeriod; label: string }[] = [
  { value: "week", label: "This week" },
  { value: "all_time", label: "All time" },
];

export function isLeaderboardPeriod(value: unknown): value is LeaderboardPeriod {
  return value === "week" || value === "all_time";
}

/** Shown behind the leaderboard nav entries until the owner turns it on. */
export function leaderboardEnabled(flag: string | undefined): boolean {
  return flag === "true" || flag === "1";
}

export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part.replace(/[.'-]/g, ""))[0] ?? "")
    .join("");
  return letters.toUpperCase() || "F";
}

export function wordsLabel(count: number): string {
  return `${count} ${count === 1 ? "word" : "words"}`;
}

export function streakLabel(days: number): string {
  return days > 0 ? `${days}-day streak` : "";
}

/** "New week starts Monday" in the viewer's own time. */
export function resetLabel(resetsAt: string, now: Date = new Date(), timeZone?: string): string {
  const reset = new Date(resetsAt);
  if (Number.isNaN(reset.getTime())) return "New week starts Monday";
  const hours = (reset.getTime() - now.getTime()) / 3_600_000;
  if (hours > 0 && hours <= 24) return "New week starts tonight at midnight";
  const date = new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric", timeZone }).format(reset);
  return `New week starts ${date}`;
}

type MeRow = { rank: number | null; words_learned: number; in_entries: boolean; visibility: string };

/** The learner's own row is pinned unless it is already in the visible list. */
export function shouldPinMe(me: MeRow | null | undefined): boolean {
  return Boolean(me && !me.in_entries);
}

/** Friendly text for the pinned row; never mentions last place or falling. */
export function myRowMessage(me: MeRow, period: LeaderboardPeriod): string {
  const span = period === "week" ? " this week" : "";
  if (me.visibility === "hidden") return `You're hidden. ${wordsLabel(me.words_learned)} learned${span}.`;
  if (me.words_learned === 0) return period === "week" ? "Learn your first word this week to join the board." : "Learn your first word to join the board.";
  return `${wordsLabel(me.words_learned)} learned${span}. Keep going!`;
}

/** Noel's line beside the podium. */
export function noelLine(entries: number, period: LeaderboardPeriod): string {
  if (entries === 0) return period === "week" ? "A fresh week. Your first learned word puts you on the board." : "Every word you learn will show up here.";
  return period === "week" ? "Every word counts, mistakes included. See you on the board!" : "Look how many words this community has learned together.";
}

export function podiumOrder<T>(entries: T[]): T[] {
  const [first, second, third] = entries;
  return [second, first, third].filter((entry): entry is T => entry !== undefined);
}

/** A stable warm tone for a learner's diamond, picked from Fidel's palette. */
export const avatarTones = ["ink", "gold", "clay", "sage"] as const;
export function avatarTone(name: string): typeof avatarTones[number] {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return avatarTones[hash % avatarTones.length];
}

/** Width of a row's thread, relative to the board's leader (never below a visible sliver). */
export function threadPercent(words: number, leader: number): number {
  if (leader <= 0 || words <= 0) return 0;
  return Math.max(4, Math.round(words / leader * 100));
}

/** Short headline for the learner's own place. */
export function myHeadline(me: MeRow): string {
  if (me.visibility === "hidden") return "You’re hidden";
  if (me.rank === null || me.words_learned === 0) return "Not on the board yet";
  return `You’re #${me.rank}`;
}
