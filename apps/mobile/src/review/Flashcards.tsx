import { infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { getReviewDeck } from "@/lib/api/reviews";
import type { LearningLanguage } from "@/lib/languages";
import type { ApiToken } from "../api";
import { Loading, Problem } from "../ui";
import { t } from "../i18n/translate";
import { FlashcardDeck } from "./FlashcardDeck";

export const flashcardsQuery = (token: ApiToken, language: LearningLanguage) => infiniteQueryOptions({
  queryKey: ["flashcards", language],
  queryFn: ({ pageParam, signal }) => getReviewDeck(token, language, { offset: pageParam }, signal),
  initialPageParam: 0,
  getNextPageParam: (page) => page.next_offset ?? undefined,
});

/** Every learned word as a card, the same deck as the website. Larger decks keep loading while the first cards are in use. */
export function Flashcards({ token, language, goLearn }: { token: ApiToken; language: LearningLanguage; goLearn: () => void }) {
  const deck = useInfiniteQuery(flashcardsQuery(token, language));
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = deck;
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);
  const words = useMemo(() => {
    // A word learned while pages load can push another onto two pages.
    const seen = new Map(deck.data?.pages.flatMap((page) => page.data).map((word) => [word.id, word]));
    return [...seen.values()];
  }, [deck.data]);

  if (deck.isPending) return <Loading label={t("Loading your flashcards")} />;
  if (!deck.data) return <Problem error={deck.error} retry={() => void deck.refetch()} />;
  return <FlashcardDeck words={words} total={deck.data.pages[0].total} loadingMore={hasNextPage} goLearn={goLearn}
    loadError={isFetchNextPageError ? deck.error : undefined} retryLoad={() => void fetchNextPage()} />;
}
