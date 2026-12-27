import type { QueryClient } from "@tanstack/react-query";
import { getStudyActivity } from "@/lib/api/dashboard";
import { getLearningPath, getLessonWindow, getProgress } from "@/lib/api/learning";
import { getProfile } from "@/lib/api/profile";
import { getReviews } from "@/lib/api/reviews";
import { getVocabularyState } from "@/lib/api/vocabulary";
import { getWordCategories, getWords } from "@/lib/api/words";
import type { LearningLanguage } from "@/lib/languages";
import { homeNextLesson } from "@/lib/lesson-path";
import type { ApiToken } from "../api";

/** Opens the connection to the API while the account is still being checked. */
export function warmConnection() {
  const base = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  if (base) void fetch(`${base}/health`).catch(() => undefined);
}

/**
 * Quietly loads what the other tabs show first, once Home is on screen, so tapping them does
 * not start with a spinner. These are small text answers; recordings are never fetched here.
 * Each key must match the one its screen reads. A failure is ignored: the screen asks again.
 */
export async function warmTabs(client: QueryClient, token: ApiToken, language: LearningLanguage) {
  await Promise.all([
    client.prefetchQuery({ queryKey: ["reviews", language], queryFn: ({ signal }) => getReviews(token, language, signal) }),
    client.prefetchQuery({ queryKey: ["categories", language], staleTime: 300_000, queryFn: ({ signal }) => getWordCategories(language, signal) }),
    client.prefetchInfiniteQuery({
      queryKey: ["dictionary", language, "", undefined], initialPageParam: 1,
      queryFn: ({ pageParam, signal }) => getWords({ language_code: language, category: undefined, search: "", page: pageParam, page_size: 20 }, signal),
    }),
    client.prefetchQuery({ queryKey: ["vocabulary", language], queryFn: ({ signal }) => getVocabularyState(token, language, signal) }),
  ]);
  await Promise.all([
    client.prefetchQuery({ queryKey: ["profile"], queryFn: () => getProfile(token) }),
    client.prefetchQuery({ queryKey: ["activity", language], queryFn: ({ signal }) => getStudyActivity(token, language, signal) }),
    warmNextLesson(client, language),
  ]);
}

async function warmNextLesson(client: QueryClient, language: LearningLanguage) {
  const path = client.getQueryData<Awaited<ReturnType<typeof getLearningPath>>>(["path", language]);
  const progress = client.getQueryData<Awaited<ReturnType<typeof getProgress>>>(["progress", language]);
  const next = path && progress ? homeNextLesson(path, progress) : undefined;
  if (next?.kind !== "lesson") return;
  const ids = progress?.practiced_word_ids_by_lesson[next.id] ?? [];
  await client.prefetchQuery({
    queryKey: ["lesson-window", language, next.id, ids, 20], staleTime: 300_000,
    queryFn: ({ signal }) => getLessonWindow(next.id, language, ids, 20, signal),
  });
}
