import { useState } from "react";
import type { DictionaryWord } from "@/lib/api/words";
import type { VocabularyStateUpdate } from "@/lib/api/vocabulary";
import { DictionaryScreen } from "../dictionary/DictionaryScreen";
import type { DictionaryStates } from "../dictionary/dictionary-state";
import { sampleReviewWords } from "./review-preview-data";

export const sampleDictionaryWords: DictionaryWord[] = sampleReviewWords.map(({ id, text, meaning, amharic, category }) => ({
  id, text, meaning, category, language_code: "om", content_type: "word", difficulty: "beginner", transliteration: null,
  translations: [
    { language_code: "en", meaning, context_note: id === "hello" ? "Akkam jirta? — How are you?" : null },
    ...(amharic ? [{ language_code: "am", meaning: amharic, context_note: null }] : []),
  ],
  audio: { available: false, url: null, speaker_id: null, speed: null },
}));

export const sampleDictionaryTopics = Array.from(new Set(sampleDictionaryWords.map((word) => word.category)), (name) => ({
  name, word_count: sampleDictionaryWords.filter((word) => word.category === name).length,
}));
export const sampleDictionaryStates: DictionaryStates = new Map([
  ["hello", { is_favorite: true, learning_state: "learned" }],
  ["water", { is_favorite: false, learning_state: "needs_review" }],
]);

const pageSize = 4;

export function DictionaryPreview({ initialTopic, questWords, states, onSave, onPractice }: {
  initialTopic?: string; questWords?: string[]; states: DictionaryStates;
  onSave: (id: string, change: VocabularyStateUpdate) => void; onPractice: (id: string) => void;
}) {
  const [query, setQuery] = useState(questWords?.[0] ?? "");
  const [topic, setTopic] = useState(initialTopic);
  const [limit, setLimit] = useState(pageSize);
  const search = query.trim().toLowerCase();
  const matching = sampleDictionaryWords.filter((word) => (!topic || word.category === topic) && (!search ||
    [word.text, ...word.translations.map((item) => item.meaning)].some((value) => value.toLowerCase().includes(search))))
    // Same order as the words API (alphabetical), so letter sections read correctly in the preview.
    .sort((a, b) => a.text.toLowerCase().localeCompare(b.text.toLowerCase()));

  return <DictionaryScreen questWords={questWords} language="om" words={matching.slice(0, limit)} states={states} categories={sampleDictionaryTopics}
    query={query} topic={topic} total={matching.length} hasMore={matching.length > limit} preview
    onQueryChange={(value) => { setLimit(pageSize); setQuery(value); }}
    onTopicChange={(value) => { setLimit(pageSize); setTopic(value); }} onSave={onSave}
    onPractice={(word) => { onSave(word.id, { learning_state: "needs_review" }); onPractice(word.id); }}
    onLoadMore={() => setLimit((current) => current + pageSize)} />;
}
