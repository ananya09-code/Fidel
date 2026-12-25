import type { StudyActivityDay } from "@/lib/api/dashboard";

export type ActivityRange = "7d" | "30d" | "3m" | "6m" | "1y";

export function activityRangeStart(end: string, range: ActivityRange, earliest: string) {
  if (range === "1y") return earliest;
  const endDate = activityDate(end);
  if (range === "7d" || range === "30d") {
    endDate.setUTCDate(endDate.getUTCDate() - (range === "7d" ? 6 : 29));
  } else {
    const months = range === "3m" ? 3 : 6;
    const monthStart = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth() - months, 1));
    const lastDay = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0)).getUTCDate();
    endDate.setTime(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth(), Math.min(endDate.getUTCDate(), lastDay) + 1));
  }
  const start = endDate.toISOString().slice(0, 10);
  return start < earliest ? earliest : start;
}

export function activityDate(key: string) {
  // Keys already represent the learner's local day. Never convert them again.
  return new Date(`${key}T00:00:00Z`);
}

export function activityDateLabel(key: string, locale = "en-US") {
  return activityDate(key).toLocaleDateString(locale, {
    timeZone: "UTC", month: "long", day: "numeric", year: "numeric",
  });
}

export function activityLevel(answers: number) {
  if (answers === 0) return 0;
  if (answers < 5) return 1;
  if (answers < 10) return 2;
  if (answers < 20) return 3;
  return 4;
}

export function activityWeeks(days: StudyActivityDay[], locale = "en-US") {
  const padded: (StudyActivityDay | null)[] = [];
  if (days.length) {
    padded.push(...Array<null>(activityDate(days[0].date).getUTCDay()).fill(null));
    padded.push(...days);
    while (padded.length % 7) padded.push(null);
  }
  const weeks = [];
  let lastLabelColumn = -4;
  for (let index = 0; index < padded.length; index += 7) {
    const week = padded.slice(index, index + 7);
    const monthStart = week.find((day) => day && activityDate(day.date).getUTCDate() === 1);
    let month = "";
    if (monthStart && index / 7 - lastLabelColumn >= 3) {
      month = activityDate(monthStart.date).toLocaleDateString(locale, { timeZone: "UTC", month: "short" });
      lastLabelColumn = index / 7;
    }
    weeks.push({ days: week, month });
  }
  return weeks;
}

export function activityKeyboardDate(key: string, date: string, start: string, end: string) {
  const offsets: Record<string, number> = {
    ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7,
    Home: -activityDate(date).getUTCDay(), End: 6 - activityDate(date).getUTCDay(),
  };
  if (!Object.hasOwn(offsets, key)) return null;
  const next = activityDate(date);
  next.setUTCDate(next.getUTCDate() + offsets[key]);
  const nextKey = next.toISOString().slice(0, 10);
  return nextKey < start ? start : nextKey > end ? end : nextKey;
}
