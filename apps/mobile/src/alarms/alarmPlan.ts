import { msg, t } from "../i18n/translate.ts";

/** Pure scheduling rules for the full-screen alarm. Weekday bits: Monday = 1 ... Sunday = 64. */

export const WEEKDAYS = [msg("Mon"), msg("Tue"), msg("Wed"), msg("Thu"), msg("Fri"), msg("Sat"), msg("Sun")] as const;
export const EVERY_DAY = 127;

/** Monday-first index (0..6) of a date in the device's time zone. */
export function weekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function ringsOn(mask: number, index: number): boolean {
  return (mask & (1 << index)) !== 0;
}

export function toggleDay(mask: number, index: number): number {
  return mask ^ (1 << index);
}

export function parseTime(value: string): { hour: number; minute: number } | null {
  const match = /^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(value);
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

export type PlannedAlarm = { id: string; weekday: number; timestamp: number };

/**
 * One weekly alarm per chosen weekday, each at its next occurrence after `now`.
 * With `skipToday`, today's alarm starts next week instead (the goal is already met).
 */
export function planAlarms(mask: number, time: string, now: Date, skipToday = false): PlannedAlarm[] {
  const parsed = parseTime(time);
  if (!parsed) return [];
  const today = weekdayIndex(now);
  const plan: PlannedAlarm[] = [];
  for (let weekday = 0; weekday < 7; weekday++) {
    if (!ringsOn(mask, weekday)) continue;
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parsed.hour, parsed.minute, 0, 0);
    at.setDate(at.getDate() + ((weekday - today + 7) % 7));
    if (at.getTime() <= now.getTime() || (skipToday && weekday === today)) at.setDate(at.getDate() + 7);
    plan.push({ id: `fidel-alarm-${weekday}`, weekday, timestamp: at.getTime() });
  }
  return plan.sort((a, b) => a.timestamp - b.timestamp);
}

export function daysLabel(mask: number): string {
  if (mask === EVERY_DAY) return t("Every day");
  if (mask === 31) return t("Weekdays");
  if (mask === 96) return t("Weekends");
  if (mask === 0) return t("No days");
  return WEEKDAYS.filter((_, index) => ringsOn(mask, index)).map((day) => t(day)).join(", ");
}
