import type { LeaderboardPeriod, MeRow } from "./leaderboard.ts";
import { currentLanguage, dateLocale, t, tn } from "../i18n/translate.ts";

/** The leaderboard's sentences. They stay out of `leaderboard.ts`, which the phone app shares. */
export function resetLabel(resetsAt: string, now: Date = new Date(), timeZone?: string): string {
  const reset = new Date(resetsAt);
  if (Number.isNaN(reset.getTime())) return t("New week starts Monday");
  const hours = (reset.getTime() - now.getTime()) / 3_600_000;
  if (hours > 0 && hours <= 24) return t("New week starts tonight at midnight");
  const locale = currentLanguage() === "en" ? "en" : dateLocale();
  return t("New week starts {date}", { date: new Intl.DateTimeFormat(locale, { weekday: "long", month: "short", day: "numeric", timeZone }).format(reset) });
}

const learned = (count: number, period: LeaderboardPeriod) => period === "week"
  ? tn(count, "{count} word learned this week", "{count} words learned this week") : tn(count, "{count} word learned", "{count} words learned");

/** Friendly text for the pinned row; never mentions last place or falling. */
export function myRowMessage(me: MeRow, period: LeaderboardPeriod): string {
  if (me.visibility === "hidden") return `${t("You’re hidden")}. ${learned(me.words_learned, period)}.`;
  if (me.words_learned === 0) return period === "week" ? t("Learn your first word this week to join the board.") : t("Learn your first word to join the board.");
  return `${learned(me.words_learned, period)}. ${t("Keep going!")}`;
}

export function noelLine(entries: number, period: LeaderboardPeriod): string {
  if (entries === 0) return period === "week" ? t("A fresh week. Your first learned word puts you on the board.") : t("Every word you learn will show up here.");
  return period === "week" ? t("Every word counts, mistakes included. See you on the board!") : t("Look how many words this community has learned together.");
}

export function myHeadline(me: MeRow): string {
  if (me.visibility === "hidden") return t("You’re hidden");
  if (me.rank === null || me.words_learned === 0) return t("Not on the board yet");
  return t("You’re #{rank}", { rank: me.rank });
}
