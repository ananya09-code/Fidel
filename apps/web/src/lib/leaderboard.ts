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

export type MeRow = { rank: number | null; words_learned: number; in_entries: boolean; visibility: string };

/** The learner's own row is pinned unless it is already in the visible list. */
export function shouldPinMe(me: MeRow | null | undefined): boolean {
  return Boolean(me && !me.in_entries);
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
