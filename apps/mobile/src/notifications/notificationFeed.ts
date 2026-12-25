/** Pure rules for the phone's reminder history and the notifications page. No storage, no React. */
import { dayKey, type PlannedReminder, type ReminderDestination, type ReminderKind } from "./reminderPlan";
import { dateLocale, msg, t } from "../i18n/translate.ts";

/** A reminder this phone scheduled or showed, kept small so it fits in secure storage. */
export type ReminderRecord = { id: string; kind: ReminderKind; at: number; title: string; body: string };

export const HISTORY_LIMIT = 12;

const kinds = new Set<ReminderKind>(["goal", "streak", "quiz"]);

export function toRecord(reminder: PlannedReminder): ReminderRecord {
  return { id: reminder.id, kind: reminder.kind, at: reminder.timestamp, title: reminder.title, body: reminder.body };
}

/** Saved records, dropping anything malformed. */
export function parseRecords(raw: string | null | undefined): ReminderRecord[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((entry): entry is ReminderRecord => !!entry && typeof entry === "object"
      && typeof entry.id === "string" && kinds.has(entry.kind) && Number.isFinite(entry.at)
      && typeof entry.title === "string" && typeof entry.body === "string");
  } catch {
    return [];
  }
}

/**
 * Reminders from the last saved plan whose time has passed went off on this phone: a reminder is only
 * dropped from the plan before its time (goal met, setting changed), never after.
 */
export function firedFrom(previousPlan: ReminderRecord[], now: number): ReminderRecord[] {
  return previousPlan.filter((record) => record.at <= now);
}

/** Newest first, one entry per reminder, at most `limit`. */
export function addToHistory(history: ReminderRecord[], fired: ReminderRecord[], limit = HISTORY_LIMIT): ReminderRecord[] {
  const byId = new Map<string, ReminderRecord>();
  for (const record of [...history, ...fired]) byId.set(record.id, record);
  return [...byId.values()].sort((a, b) => b.at - a.at).slice(0, limit);
}

export type FeedKind = ReminderKind | "done";
export type FeedItem = {
  key: string; kind: FeedKind; title: string; body: string; when: string; unread: boolean;
  to: ReminderDestination; today: boolean; sortAt: number;
};

/** A reminder the server sent to a web browser (the API's notification inbox). */
export type WebReminder = { kind: ReminderKind; local_date: string };

const webCopy: Record<ReminderKind, { title: string; body: string }> = {
  goal: { title: msg("A few words for today"), body: msg("Sent to your browser.") },
  quiz: { title: msg("Your word quiz is ready"), body: msg("Sent to your browser.") },
  streak: { title: msg("Keep your learning going"), body: msg("Sent to your browser.") },
};

const destination = (kind: FeedKind): ReminderDestination => kind === "quiz" ? "review" : "learn";

function whenLabel(at: number, now: Date) {
  const date = new Date(at);
  if (dayKey(date) === dayKey(now)) {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) / 86_400_000);
  if (days === 1) return t("Yesterday");
  if (days < 7) return new Intl.DateTimeFormat(dateLocale(), { weekday: "short" }).format(date);
  return new Intl.DateTimeFormat(dateLocale(), { month: "short", day: "numeric" }).format(date);
}

/**
 * Everything the notifications page lists, split into today and earlier, newest first.
 * `lastSeen` is when the learner last opened the page; anything newer is unread.
 */
export function buildFeed({ history, web, goalMetToday, lastSeen, now }: {
  history: ReminderRecord[]; web: WebReminder[]; goalMetToday: boolean; lastSeen: number; now: Date;
}): { today: FeedItem[]; earlier: FeedItem[] } {
  const items: FeedItem[] = [];
  const todayKey = dayKey(now);
  for (const record of history) {
    if (record.at > now.getTime()) continue;
    items.push({ key: record.id, kind: record.kind, title: record.title, body: record.body, when: whenLabel(record.at, now),
      unread: record.at > lastSeen, to: destination(record.kind), today: dayKey(new Date(record.at)) === todayKey, sortAt: record.at });
  }
  for (const entry of web) {
    const [year, month, day] = entry.local_date.split("-").map(Number);
    const at = new Date(year, month - 1, day, 12).getTime();
    if (!Number.isFinite(at)) continue;
    items.push({ key: `web-${entry.local_date}-${entry.kind}`, kind: entry.kind, title: t(webCopy[entry.kind].title), body: t(webCopy[entry.kind].body),
      when: entry.local_date === todayKey ? t("Today") : whenLabel(at, now), unread: entry.local_date > dayKey(new Date(lastSeen)),
      to: destination(entry.kind), today: entry.local_date === todayKey, sortAt: at });
  }
  if (goalMetToday) {
    items.push({ key: `done-${todayKey}`, kind: "done", title: t("You reached your daily goal"), body: t("Nice work. See you tomorrow."),
      when: t("Today"), unread: false, to: "learn", today: true, sortAt: now.getTime() });
  }
  items.sort((a, b) => b.sortAt - a.sortAt);
  return { today: items.filter((item) => item.today), earlier: items.filter((item) => !item.today) };
}

/** The bell's dot: anything sent since the page was last opened. */
export function hasUnread(history: ReminderRecord[], web: WebReminder[], lastSeen: number, now: Date) {
  return history.some((record) => record.at > lastSeen && record.at <= now.getTime())
    || web.some((entry) => entry.local_date > dayKey(new Date(lastSeen)));
}
