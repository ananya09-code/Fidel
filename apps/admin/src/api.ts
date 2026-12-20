/**
 * Client for the admin endpoints: audio review, sentence import and feedback.
 *
 * The API address comes from EXPO_PUBLIC_API_URL. The admin key is typed by
 * the admin, kept in the phone's secure storage, and sent as X-Admin-Key.
 * It is never part of the build.
 */
import { z, type ZodType } from "zod";

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

export const languages = { om: "Afaan Oromoo", am: "Amharic", ti: "Tigrinya" } as const;
export type Language = keyof typeof languages;
export const contentTypes = ["word", "phrase", "sentence"] as const;
export type ContentType = (typeof contentTypes)[number];

const translationSchema = z.object({
  language_code: z.string(),
  meaning: z.string(),
  context_note: z.string().nullable().optional(),
});

export const recordingSchema = z.object({
  id: z.string(),
  word_id: z.string(),
  text: z.string(),
  transliteration: z.string().nullable().optional(),
  content_type: z.string().nullable().optional(),
  language_code: z.string(),
  translations: z.array(translationSchema).default([]),
  speaker_id: z.string().nullable().optional(),
  speed: z.string(),
  duration_ms: z.number().nullable().optional(),
  status: z.string(),
  batch_id: z.string().nullable().optional(),
  attempt: z.number().default(1),
  generation_error: z.string().nullable().optional(),
  reviewed_at: z.string().nullable().optional(),
  rejection_reason: z.string().nullable().optional(),
  superseded_at: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  has_audio: z.boolean().default(false),
});

const recordingPageSchema = z.object({
  items: z.array(recordingSchema),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
});

export const batchSchema = z.object({
  id: z.string(),
  language_code: z.string(),
  speaker_id: z.string(),
  status: z.string(),
  content_type: z.string().nullable().optional(),
  requested_size: z.number(),
  total_selected: z.number(),
  generated_count: z.number(),
  failed_count: z.number(),
  pending_review: z.number(),
  approved: z.number(),
  rejected: z.number(),
  failed: z.number(),
  complete: z.boolean(),
  error: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
});

const batchListSchema = z.object({ running: batchSchema.nullable(), batches: z.array(batchSchema) });

const summarySchema = z.object({
  pending: z.number(),
  approved: z.number(),
  rejected: z.number(),
  failed: z.number(),
  total_vocabulary: z.number(),
  remaining_eligible: z.number(),
  running_batch: batchSchema.nullable(),
});

const sentenceImportSchema = z.object({
  rows: z.array(z.object({
    line: z.number(),
    language_code: z.string(),
    sentence: z.string(),
    meaning: z.string(),
    words: z.array(z.string()),
    status: z.enum(["ready", "exists", "problem"]),
    problems: z.array(z.string()),
  })),
  ready: z.number(),
  existing: z.number(),
  problems: z.number(),
  imported: z.number(),
});

const feedbackPageSchema = z.object({
  items: z.array(z.object({
    id: z.string(),
    created_at: z.string(),
    category: z.enum(["bug", "idea", "content", "other"]),
    message: z.string(),
    page_path: z.string(),
    contact_allowed: z.boolean(),
    display_name: z.string().nullable(),
    email: z.string().nullable(),
  })),
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
});

const voiceSchema = z.object({ id: z.string(), name: z.string() });
const audioUrlSchema = z.object({ url: z.string() });
const actionSchema = z.object({ recording: recordingSchema, message: z.string().nullable().optional() });


export type Recording = z.infer<typeof recordingSchema>;
export type Batch = z.infer<typeof batchSchema>;
export type Summary = z.infer<typeof summarySchema>;
export type Voice = z.infer<typeof voiceSchema>;
export type SentenceImport = z.infer<typeof sentenceImportSchema>;
export type FeedbackItem = z.infer<typeof feedbackPageSchema>["items"][number];

export function apiBase(): string | null {
  return process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "") || null;
}

export function query(params: Record<string, string | number | boolean | undefined | null>): string {
  const parts: string[] = [];
  for (const [name, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    parts.push(`${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

/** Builds the admin API functions for one key. */
export function adminApi(key: string, fetcher: typeof fetch = fetch) {
  async function call<T>(path: string, schema: ZodType<T>, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const base = apiBase();
    if (!base) throw new ApiError("The API address is missing from this build (EXPO_PUBLIC_API_URL).", 0);
    const headers: Record<string, string> = { Accept: "application/json", "X-Admin-Key": key };
    if (init.body !== undefined) headers["Content-Type"] = "application/json";
    let response: Response;
    try {
      response = await fetcher(base + path, {
        method: init.method ?? "GET",
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      });
    } catch {
      throw new ApiError("Could not reach the Fidel API. Check your connection.", 0);
    }
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = payload && typeof payload === "object" && "detail" in payload && typeof payload.detail === "string"
        ? payload.detail : null;
      throw new ApiError(detail ?? `The request failed (${response.status}).`, response.status);
    }
    return schema.parse(payload);
  }

  const review = "/api/audio-review";
  return {
    voices: (language: Language) => call(`${review}/voices${query({ language_code: language })}`, z.array(voiceSchema)),
    summary: (language: Language, speakerId?: string, contentType?: ContentType) =>
      call(`${review}/summary${query({ language_code: language, speaker_id: speakerId, content_type: contentType })}`, summarySchema),
    recordings: (filters: { language: Language; status?: string; batchId?: string }, page: number, pageSize = 20) =>
      call(`${review}/recordings${query({ language_code: filters.language, status: filters.status, batch_id: filters.batchId, page, page_size: pageSize })}`, recordingPageSchema),
    audioUrl: (id: string) => call(`${review}/recordings/${id}/audio`, audioUrlSchema),
    approve: (id: string) => call(`${review}/recordings/${id}/approve`, actionSchema, { method: "POST" }),
    reject: (id: string, reason?: string) =>
      call(`${review}/recordings/${id}/reject`, actionSchema, { method: "POST", body: { reason: reason?.trim() || null } }),
    regenerate: (id: string) => call(`${review}/recordings/${id}/regenerate`, actionSchema, { method: "POST" }),
    retry: (ids: string[]) => call(`${review}/recordings/retry`, z.object({ retried: z.number() }).passthrough(), { method: "POST", body: { recording_ids: ids } }),
    trim: (id: string, startMs: number, endMs: number) =>
      call(`${review}/recordings/${id}/trim`, actionSchema, { method: "POST", body: { start_ms: startMs, end_ms: endMs } }),
    importSentences: (csv: string, write: boolean) =>
      call(`${review}/sentences/import`, sentenceImportSchema, { method: "POST", body: { csv, write } }),
    feedback: (page: number) => call(`/api/v1/feedback/admin${query({ page, page_size: 20 })}`, feedbackPageSchema),
    batches: (language: Language) => call(`${review}/batches${query({ language_code: language })}`, batchListSchema),
    startBatch: (size: number, language: Language, speakerId: string, contentType: ContentType) =>
      call(`${review}/batches`, batchSchema, { method: "POST", body: { batch_size: size, language_code: language, speaker_id: speakerId, content_type: contentType } }),
    cancelBatch: (id: string) => call(`${review}/batches/${id}/cancel`, batchSchema, { method: "POST" }),
  };
}

export type AdminApi = ReturnType<typeof adminApi>;

export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "The admin key was not accepted.";
    if (error.status === 503) return "Admin tools are turned off on the server (no ADMIN_API_KEY).";
    return error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

/** The English meaning shown next to a word, when there is one. */
export function englishMeaning(recording: Recording): string | null {
  return recording.translations.find((t) => t.language_code === "en")?.meaning
    ?? recording.translations[0]?.meaning ?? null;
}
