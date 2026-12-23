import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  getDailyWord,
  getWordCategories,
  getWords,
  type GetWordsParams,
} from "@/lib/api/words";

export function useWords(params: GetWordsParams = {}) {
  return useQuery({
    queryKey: ["words", params],
    queryFn: ({ signal }) => getWords(params, signal),
  });
}

export function useInfiniteWords(params: Omit<GetWordsParams, "page"> = {}) {
  return useInfiniteQuery({
    queryKey: ["words", "infinite", params],
    queryFn: ({ pageParam, signal }) =>
      getWords({ ...params, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.pagination.has_next
        ? lastPage.meta.pagination.page + 1
        : undefined,
  });
}

export function useWordCategories(languageCode: string) {
  return useQuery({
    queryKey: ["words", "categories", languageCode],
    queryFn: ({ signal }) => getWordCategories(languageCode, signal),
    staleTime: 5 * 60_000,
  });
}

export function useDailyWord(languageCode: string) {
  return useQuery({
    queryKey: ["words", "daily", languageCode],
    queryFn: ({ signal }) => getDailyWord(languageCode, signal),
    staleTime: 60 * 60_000,
  });
}
