import { useEffect, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getWordCategories, getWords } from "@/lib/api/words";
import { getVocabularyState, updateVocabularyState, type VocabularyStateUpdate } from "@/lib/api/vocabulary";
import type { LearningLanguage } from "@/lib/languages";
import type { ApiToken } from "../api";
import { DictionaryScreen } from "./DictionaryScreen";

export function Dictionary({ token, language, initialTopic, questWords, goReview }: {
  token: ApiToken; language: LearningLanguage; initialTopic?: string; questWords?: string[]; goReview: () => void;
}) {
  const client = useQueryClient();
  const [input, setInput] = useState(questWords?.[0] ?? "");
  const [search, setSearch] = useState(questWords?.[0] ?? "");
  const [topic, setTopic] = useState(initialTopic);
  const key = ["vocabulary", language];
  const categories = useQuery({
    queryKey: ["categories", language], queryFn: ({ signal }) => getWordCategories(language, signal), staleTime: 300_000,
  });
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
      client.setQueryData<typeof vocabulary.data>(key, (old) => old ? {
        data: [...old.data.filter((item) => item.word_id !== result.word_id), result],
      } : old);
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: ["quests", language] });
      void client.invalidateQueries({ queryKey: ["flashcards", language] });
      void client.invalidateQueries({ queryKey: ["reviews", language] });
      void client.invalidateQueries({ queryKey: ["spaced", language] });
      void client.invalidateQueries({ queryKey: ["dashboard", language] });
    },
  });

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(input.trim()), 250);
    return () => clearTimeout(timeout);
  }, [input]);

  return <DictionaryScreen questWords={questWords} language={language} words={words.data?.pages.flatMap((page) => page.data) ?? []}
    states={new Map(vocabulary.data?.data.map((state) => [state.word_id, state]))}
    categories={categories.data?.data ?? []} query={input} topic={topic}
    total={words.data?.pages.at(-1)?.meta.pagination.total_items ?? 0} hasMore={words.hasNextPage}
    loadingMore={words.isFetchingNextPage} loading={words.isPending || vocabulary.isPending || categories.isPending}
    loadError={(words.isFetchNextPageError ? null : words.error) ?? vocabulary.error ?? categories.error}
    moreError={words.isFetchNextPageError ? words.error : null} saveError={save.error} saving={save.isPending}
    onQueryChange={setInput} onTopicChange={setTopic}
    onSave={(wordId, change) => save.mutate({ wordId, change })}
    onPractice={(word) => save.mutate({ wordId: word.id, change: { learning_state: "needs_review" } }, { onSuccess: goReview })}
    onLoadMore={() => void words.fetchNextPage()}
    onRetry={() => void Promise.all([words.refetch(), vocabulary.refetch(), categories.refetch()])} />;
}
