import { useEffect } from "react";
import { useAuth } from "@clerk/tanstack-react-start";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { usePreferences } from "@/hooks/use-preferences";
import { getReviewDeck } from "@/lib/api/reviews";

/** Prefix shared by every deck query, for invalidation when words are learned. */
export const reviewDeckKey = (userId: string | null | undefined) => ["auth", "review-deck", userId ?? "signed-out"] as const;

const PAGE_SIZE = 200;

/** Every learned word for the current course. Later pages load in the background. */
export function useReviewDeck() {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  const preferences = usePreferences();
  const languageCode = preferences.data?.learning_language;
  const query = useInfiniteQuery({
    queryKey: [...reviewDeckKey(userId), languageCode ?? "unselected", "cards"],
    queryFn: ({ pageParam, signal }) => getReviewDeck(getToken, languageCode!, { offset: pageParam, limit: PAGE_SIZE }, signal),
    initialPageParam: 0,
    getNextPageParam: (page) => page.next_offset ?? undefined,
    enabled: isLoaded && Boolean(isSignedIn && userId && languageCode),
    staleTime: 60_000,
    retry: false,
  });
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);
  return { ...query, languageCode, preferences };
}

/** Just the number of learned words, for the Review overview card. */
export function useReviewDeckTotal() {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  const preferences = usePreferences();
  const languageCode = preferences.data?.learning_language;
  return useQuery({
    queryKey: [...reviewDeckKey(userId), languageCode ?? "unselected", "total"],
    queryFn: async ({ signal }) => (await getReviewDeck(getToken, languageCode!, { limit: 1 }, signal)).total,
    enabled: isLoaded && Boolean(isSignedIn && userId && languageCode),
    staleTime: 60_000,
    retry: false,
  });
}
