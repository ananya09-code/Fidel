/** Trim rules shared with the API: keep 0.2–30 s, within the clip, and change something. */
export const MIN_TRIM = 0.2;
export const MAX_TRIM = 30;

const round = (value: number) => Math.round(value * 100) / 100;

export function clampTrim(start: number, end: number, duration: number): { start: number; end: number } {
  const max = Math.max(duration, 0);
  let nextEnd = Math.min(Math.max(end, 0), max);
  let nextStart = Math.min(Math.max(start, 0), Math.max(0, nextEnd - MIN_TRIM));
  if (nextEnd - nextStart < MIN_TRIM) nextEnd = Math.min(max, nextStart + MIN_TRIM);
  return { start: round(nextStart), end: round(nextEnd) };
}

export function trimIsValid(start: number, end: number, duration: number): boolean {
  const length = end - start;
  return duration > 0 && start >= 0 && length >= MIN_TRIM - 1e-9 && length <= MAX_TRIM && end <= duration + 1e-9
    && (start > 0.01 || end < duration - 0.01);
}
