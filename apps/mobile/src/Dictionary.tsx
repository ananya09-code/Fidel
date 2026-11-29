import { useEffect, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getWordCategories, getWords, type DictionaryWord } from "@/lib/api/words";
import { getVocabularyState, updateVocabularyState, type LearningState, type VocabularyStateUpdate } from "@/lib/api/vocabulary";
import type { LearningLanguage } from "@/lib/languages";
import type { ApiToken } from "./api";
import { DictionaryScreen } from "./DictionaryScreen";

export function Dictionary({ token, language, initialTopic, goReview }: {
  token: ApiToken; language: LearningLanguage; initialTopic?: string; goReview: () => void;
}) {
  const client = useQueryClient();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState(initialTopic);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const key = ["vocabulary", language];
  const categories = useQuery({ queryKey: ["categories", language], queryFn: ({ signal }) => getWordCategories(language, signal), staleTime: 300_000 });
  const words = useInfiniteQuery({
    queryKey: ["dictionary", language, search, topic],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => getWords({ language_code: language, category: topic, search, page: pageParam, page_size: 20 }, signal),
    getNextPageParam: ({ meta }) => meta.pagination.has_next ? meta.pagination.page + 1 : undefined,
  });
  const vocabulary = useQuery({ queryKey: key, queryFn: ({ signal }) => getVocabularyState(token, language, signal) });
  const save = useMutation({
    mutationFn: ({ wordId, change }: { wordId: string; change: VocabularyStateUpdate }) => updateVocabularyState(token, wordId, change),
    onSuccess: (result) => {
      client.setQueryData<typeof vocabulary.data>(key, (old) => old
        ? { data: [...old.data.filter((item) => item.word_id !== result.word_id), result] } : old);
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: ["reviews", language] });
      void client.invalidateQueries({ queryKey: ["spaced", language] });
      void client.invalidateQueries({ queryKey: ["dashboard", language] });
    },
  });
  const list = words.data?.pages.flatMap((page) => page.data) ?? [];
  const states = new Map(vocabulary.data?.data.map((state) => [state.word_id, state]));
  const total = words.data?.pages[0]?.meta.pagination.total_items ?? 0;
  useEffect(() => {
    const timeout = setTimeout(() => setSearch(input.trim()), 250);
    return () => clearTimeout(timeout);
  }, [input]);
  const onSetLearningState = (word: DictionaryWord, state: LearningState) =>
    save.mutate({ wordId: word.id, change: { learning_state: state } });

  return <DictionaryScreen language={language} input={input} onInputChange={setInput}
    onSearch={() => setSearch(input.trim())} onClearSearch={() => { setInput(""); setSearch(""); }}
    topic={topic} onTopicChange={setTopic} categories={categories.data?.data ?? []}
    words={list} states={states} favoritesOnly={favoritesOnly} onToggleFavoritesOnly={() => setFavoritesOnly(!favoritesOnly)}
    onClearFilters={() => { setInput(""); setSearch(""); setTopic(undefined); setFavoritesOnly(false); }}
    total={total} hasNextPage={Boolean(words.hasNextPage)} loadingMore={words.isFetchingNextPage}
    onLoadMore={() => void words.fetchNextPage()} loading={words.isPending || categories.isPending || vocabulary.isPending}
    error={words.error ?? categories.error ?? vocabulary.error}
    onRetry={() => { void words.refetch(); void categories.refetch(); void vocabulary.refetch(); }}
    loadMoreError={words.isFetchNextPageError ? words.error : undefined}
    onRetryLoadMore={() => void words.fetchNextPage()} saveError={save.error} updating={save.isPending}
    onToggleFavorite={(word) => save.mutate({ wordId: word.id, change: { is_favorite: !states.get(word.id)?.is_favorite } })}
    onSetLearningState={onSetLearningState}
    onPractice={(word) => save.mutate({ wordId: word.id, change: { learning_state: "needs_review" } }, { onSuccess: goReview })} />;
}
