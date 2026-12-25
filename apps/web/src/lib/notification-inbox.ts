import type { NotificationInboxItem } from "@/lib/api/notifications";
import { dateLocale, msg, t } from "../i18n/translate.ts";

/** Pure rules for the notifications page and the header bell. No storage, no React. */

export type NoticeKind = NotificationInboxItem["kind"] | "done";
export type Notice = {
  key: string;
  kind: NoticeKind;
  title: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  when: string;
  unread: boolean;
  /** What to do next, while the reminder still applies. */
  action?: string;
};

const copy: Record<NotificationInboxItem["kind"], { title: string; action: string }> = {
  goal: { title: msg("A few words for today"), action: msg("Start lesson") },
  quiz: { title: msg("Your word quiz is ready"), action: msg("Review now") },
  streak: { title: msg("Keep your learning going"), action: msg("Start lesson") },
};

export function dayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const noticeKey = (item: NotificationInboxItem) => `${item.local_date}-${item.kind}`;

/** The reminders already seen in this browser; null when nothing valid has been saved yet. */
export function parseSeen(raw: string | null): string[] | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : null;
  } catch {
    return null;
  }
}

/** In a browser that has never opened the page, only today's reminders count as new, not the whole history. */
export function isUnread(item: NotificationInboxItem, seen: string[] | null, now: Date): boolean {
  return seen ? !seen.includes(noticeKey(item)) : item.local_date === dayKey(now);
}

export function whenLabel(date: string, now: Date): string {
  const [year, month, day] = date.split("-").map(Number);
  const then = new Date(year, month - 1, day);
  // Rounding absorbs the hour gained or lost when clocks change.
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - then.getTime()) / 86_400_000);
  if (days <= 0) return t("Today");
  if (days === 1) return t("Yesterday");
  if (days < 7) return new Intl.DateTimeFormat(dateLocale(), { weekday: "long" }).format(then);
  return new Intl.DateTimeFormat(dateLocale(), { month: "short", day: "numeric" }).format(then);
}

/** Everything the page lists, split into today and earlier, newest first. */
export function buildNotices({ items, seen, goalMetToday, now }: {
  items: NotificationInboxItem[]; seen: string[] | null; goalMetToday: boolean; now: Date;
}): { today: Notice[]; earlier: Notice[] } {
  const todayKey = dayKey(now);
  const notices = items.map((item): Notice => {
    const action = t(copy[item.kind].action), title = t(copy[item.kind].title);
    const today = item.local_date >= todayKey;
    return {
      key: noticeKey(item), kind: item.kind, title, date: item.local_date, when: whenLabel(item.local_date, now),
      unread: isUnread(item, seen, now),
      action: today && !(goalMetToday && item.kind !== "quiz") ? action : undefined,
    };
  }).sort((a, b) => b.date.localeCompare(a.date));
  if (goalMetToday) {
    notices.unshift({ key: `${todayKey}-done`, kind: "done", title: t("You reached your daily goal"), date: todayKey, when: t("Today"), unread: false });
  }
  return { today: notices.filter((notice) => notice.date >= todayKey), earlier: notices.filter((notice) => notice.date < todayKey) };
}
