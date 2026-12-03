import { z } from "zod";
import { apiFetch, authenticatedRequest, type ApiToken } from "./api";

const alarmTodaySchema = z.object({
  reminder: z.object({
    kind: z.enum(["goal", "quiz", "streak"]), title: z.string(), body: z.string(),
  }).nullable(),
  word: z.object({
    id: z.string(), text: z.string(), transliteration: z.string().nullable(),
    meaning: z.string(), amharic: z.string().nullable(), audio_url: z.string().nullable(),
  }).nullable(),
});

export type AlarmToday = z.infer<typeof alarmTodaySchema>;

/** Today's reason for the alarm; `reminder` is null once nothing is owed today. */
export function getAlarmToday(token: ApiToken, signal?: AbortSignal) {
  return apiFetch("/api/v1/notifications/alarm", alarmTodaySchema, { ...authenticatedRequest(token), signal });
}
