import type { DictionaryWord, WordCategory } from "@/lib/api/words";
import type { VocabularyState } from "@/lib/api/vocabulary";

export type DictionaryStates = ReadonlyMap<string, Pick<VocabularyState, "is_favorite" | "learning_state">>;

export function dictionaryMeanings(word: DictionaryWord) {
  return {
    english: word.translations.find((item) => item.language_code === "en")?.meaning ?? word.meaning,
    amharic: word.translations.find((item) => item.language_code === "am")?.meaning,
  };
}

export function selectDictionaryWords(words: DictionaryWord[], states: DictionaryStates, favoritesOnly: boolean, query: string, topic?: string) {
  return {
    visible: favoritesOnly ? words.filter((word) => states.get(word.id)?.is_favorite) : words,
    featured: !query && !topic && !favoritesOnly ? words[0] : undefined,
  };
}

export function dictionaryTopics(categories: WordCategory[], active?: string) {
  return active && !categories.some(({ name }) => name === active)
    ? [{ name: active, word_count: undefined }, ...categories] : categories;
}
