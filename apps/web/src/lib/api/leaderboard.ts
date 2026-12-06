import { z } from "zod";

import { apiFetch, authenticatedRequest, type ApiToken } from "@/lib/api";
import type { LearningLanguage } from "@/lib/languages";
import type { LeaderboardPeriod } from "@/lib/leaderboard";

const visibilitySchema = z.enum(["everyone", "hidden"]);

export const leaderboardProfileSchema = z.object({
  visibility: visibilitySchema,
  public_name: z.string(),
  default_name: z.string(),
  name_confirmed: z.boolean(),
});
export type LeaderboardProfile = z.infer<typeof leaderboardProfileSchema>;
export type LeaderboardVisibility = z.infer<typeof visibilitySchema>;

const entrySchema = z.object({
  rank: z.number().int().positive(),
  public_name: z.string(),
  words_learned: z.number().int().nonnegative(),
  streak_days: z.number().int().nonnegative(),
  is_me: z.boolean(),
});

export const leaderboardSchema = z.object({
  period: z.enum(["week", "all_time"]),
  language_code: z.enum(["om", "am", "ti"]),
  week_start: z.string(),
  resets_at: z.string(),
  participants: z.number().int().nonnegative(),
  entries: z.array(entrySchema),
  me: z.object({
    rank: z.number().int().positive().nullable(),
    public_name: z.string(),
    words_learned: z.number().int().nonnegative(),
    streak_days: z.number().int().nonnegative(),
    visibility: visibilitySchema,
    name_confirmed: z.boolean(),
    in_entries: z.boolean(),
  }).nullable(),
});
export type Leaderboard = z.infer<typeof leaderboardSchema>;
export type LeaderboardEntry = z.infer<typeof entrySchema>;

export function getLeaderboard(token: ApiToken, languageCode: LearningLanguage, period: LeaderboardPeriod, signal?: AbortSignal) {
  return apiFetch(`/api/v1/leaderboard?language_code=${languageCode}&period=${period}`, leaderboardSchema, {
    ...authenticatedRequest(token), signal,
  });
}

export function getLeaderboardProfile(token: ApiToken, signal?: AbortSignal) {
  return apiFetch("/api/v1/leaderboard/profile", leaderboardProfileSchema, { ...authenticatedRequest(token), signal });
}

export function updateLeaderboardProfile(token: ApiToken, body: { visibility: LeaderboardVisibility; public_name: string }) {
  return apiFetch("/api/v1/leaderboard/profile", leaderboardProfileSchema, {
    ...authenticatedRequest(token),
    method: "PUT",
    body: JSON.stringify(body),
  });
}
