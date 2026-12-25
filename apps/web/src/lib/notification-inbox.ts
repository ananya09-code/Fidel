import type { NotificationInboxItem } from "@/lib/api/notifications";

/** Pure rules for the notifications page and the header bell. No storage, no React. */

export type NoticeKind = NotificationInboxItem["kind"] | "done";
export type Notice = {
  key: string;
  kind: NoticeKind;
  title: string;
  body: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  when: string;
  unread: boolean;
  /** What to do next, while the reminder still applies. */
  action?: string;
};

const copy: Record<NotificationInboxItem["kind"], { title: string; body: string; action: string }> = {
  goal: { title: "A few words for today", body: "A short lesson brings you closer to your daily goal.", action: "Start lesson" },
  quiz: { title: "Your word quiz is ready", body: "Some of your words are ready to revisit.", action: "Review now" },
  streak: { title: "Keep your learning going", body: "A short lesson keeps your streak moving.", action: "Start lesson" },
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
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return new Intl.DateTimeFormat("en", { weekday: "long" }).format(then);
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(then);
}

/** Everything the page lists, split into today and earlier, newest first. */
export function buildNotices({ items, seen, goalMetToday, now }: {
  items: NotificationInboxItem[]; seen: string[] | null; goalMetToday: boolean; now: Date;
}): { today: Notice[]; earlier: Notice[] } {
  const todayKey = dayKey(now);
  const notices = items.map((item): Notice => {
    const { action, ...text } = copy[item.kind];
    const today = item.local_date >= todayKey;
    return {
      key: noticeKey(item), kind: item.kind, ...text, date: item.local_date, when: whenLabel(item.local_date, now),
      unread: isUnread(item, seen, now),
      action: today && !(goalMetToday && item.kind !== "quiz") ? action : undefined,
    };
  }).sort((a, b) => b.date.localeCompare(a.date));
  if (goalMetToday) {
    notices.unshift({ key: `${todayKey}-done`, kind: "done", title: "You reached your daily goal", body: "Nice work. See you tomorrow.", date: todayKey, when: "Today", unread: false });
  }
  return { today: notices.filter((notice) => notice.date >= todayKey), earlier: notices.filter((notice) => notice.date < todayKey) };
}
