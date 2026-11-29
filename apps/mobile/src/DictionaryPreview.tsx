import { useState } from "react";
import type { DictionaryWord } from "@/lib/api/words";
import type { LearningState, VocabularyState } from "@/lib/api/vocabulary";
import { DictionaryScreen } from "./DictionaryScreen";

function sampleWord(id: string, text: string, english: string, amharic: string, category: string): DictionaryWord {
  return {
    id, language_code: "om", text, transliteration: null, content_type: "word", category,
    difficulty: "beginner", meaning: english,
    translations: [
      { language_code: "en", meaning: english, context_note: null },
      { language_code: "am", meaning: amharic, context_note: null },
    ],
    audio: { available: false, url: null, speaker_id: null, speed: null },
  };
}

const sampleWords = [
  sampleWord("00000000-0000-4000-8000-000000000301", "Akkam", "hello", "ሰላም", "greetings"),
  sampleWord("00000000-0000-4000-8000-000000000302", "galatoomi", "thank you", "አመሰግናለሁ", "greetings"),
  sampleWord("00000000-0000-4000-8000-000000000303", "bishaan", "water", "ውሃ", "everyday"),
  sampleWord("00000000-0000-4000-8000-000000000304", "nyaata", "food", "ምግብ", "food"),
  sampleWord("00000000-0000-4000-8000-000000000305", "mana", "home", "ቤት", "everyday"),
  sampleWord("00000000-0000-4000-8000-000000000306", "nagaa", "peace", "ሰላም", "greetings"),
];
const sampleCategories = ["greetings", "everyday", "food"].map((name) => ({
  name, word_count: sampleWords.filter((word) => word.category === name).length,
}));

export function DictionaryPreview({ goReview, initialTopic }: { goReview: () => void; initialTopic?: string }) {
  const [input, setInput] = useState("");
  const [topic, setTopic] = useState(initialTopic);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [limit, setLimit] = useState(4);
  const [states, setStates] = useState<Map<string, VocabularyState>>(() => new Map([
    [sampleWords[1].id, { word_id: sampleWords[1].id, is_favorite: true, learning_state: "learned", times_seen: 1, times_correct: 1 }],
  ]));
  const query = input.trim().toLowerCase();
  const filtered = sampleWords.filter((word) => (!topic || word.category === topic)
    && (!query || [word.text, word.meaning, word.translations[1].meaning].some((value) => value?.toLowerCase().includes(query))));
  const change = (word: DictionaryWord, update: { is_favorite?: boolean; learning_state?: LearningState }) => {
    setStates((current) => {
      const next = new Map(current);
      const old = next.get(word.id) ?? { word_id: word.id, is_favorite: false, learning_state: "learning", times_seen: 0, times_correct: 0 };
      next.set(word.id, { ...old, ...update });
      return next;
    });
  };
  return <DictionaryScreen preview language="om" input={input} onInputChange={(value) => { setInput(value); setLimit(4); }}
    onSearch={() => undefined} onClearSearch={() => setInput("")}
    topic={topic} onTopicChange={(value) => { setTopic(value); setLimit(4); }} categories={sampleCategories}
    words={filtered.slice(0, limit)} states={states} favoritesOnly={favoritesOnly}
    onToggleFavoritesOnly={() => setFavoritesOnly(!favoritesOnly)}
    onClearFilters={() => { setInput(""); setTopic(undefined); setFavoritesOnly(false); }}
    total={filtered.length} hasNextPage={filtered.length > limit} loadingMore={false} onLoadMore={() => setLimit(limit + 4)}
    loading={false} onRetry={() => undefined} onRetryLoadMore={() => undefined} updating={false}
    onToggleFavorite={(word) => change(word, { is_favorite: !states.get(word.id)?.is_favorite })}
    onSetLearningState={(word, state) => change(word, { learning_state: state })}
    onPractice={(word) => { change(word, { learning_state: "needs_review" }); goReview(); }} />;
}
