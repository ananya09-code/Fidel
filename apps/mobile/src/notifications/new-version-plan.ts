/**
 * Decides when to tell a learner that a new Android build is ready to download.
 * Over-the-air updates cover most fixes; this is only for builds with new native code,
 * announced in https://fidelapp.et/android/latest.json.
 */
export type LatestRelease = { versionCode: number; version: string; url: string; notes?: string };

export const latestReleaseUrl = "https://fidelapp.et/android/latest.json";
/** Ask again at most once a day for the same version after "Later". */
export const remindAfterMs = 24 * 60 * 60 * 1000;

export function parseLatestRelease(value: unknown): LatestRelease | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { versionCode, version, url, notes } = value as Record<string, unknown>;
  if (!Number.isInteger(versionCode) || typeof version !== "string" || typeof url !== "string") return undefined;
  // Only send learners to Fidel's own site.
  if (!/^https:\/\/fidelapp\.et\//.test(url)) return undefined;
  return { versionCode: versionCode as number, version, url, notes: typeof notes === "string" ? notes : undefined };
}

export function shouldOfferRelease(
  latest: LatestRelease | undefined,
  installedCode: number | undefined,
  dismissed: { versionCode: number; at: number } | undefined,
  now: number,
) {
  if (!latest || installedCode === undefined || !Number.isFinite(installedCode)) return false;
  if (latest.versionCode <= installedCode) return false;
  if (dismissed && dismissed.versionCode === latest.versionCode && now - dismissed.at < remindAfterMs) return false;
  return true;
}
