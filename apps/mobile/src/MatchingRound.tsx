import { useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { shuffleExercise } from "../../web/src/components/learn-ui/lesson/exercise-plan";
import type { EncouragementEvent } from "../../web/src/components/learn-ui/lesson/encouragement";
import { useFeedback } from "./feedback";
import { TeacherFeedback } from "./TeacherFeedback";
import { Button, Card, grow, Icon, Label, Press, Problem, row, usePalette, WordText } from "./ui";

export type MatchingWord = { id: string; text: string; meaning: string; amharic: string | null };

export function MatchingRound({ words, initialAnswers, onAnswer, onComplete, completing, continueLabel = "Continue practice" }: {
  words: MatchingWord[];
  initialAnswers: Record<string, boolean>;
  onAnswer: (wordId: string, selectedWordId: string) => Promise<void>;
  onComplete: () => void;
  completing?: boolean;
  continueLabel?: string;
}) {
  const color = usePalette();
  const playFeedback = useFeedback();
  const seed = words.map((word) => word.id).join("|");
  const left = useMemo(() => shuffleExercise(words, seed + "-words"), [seed, words]);
  const right = useMemo(() => {
    const mixed = shuffleExercise(words, seed + "-meanings");
    return mixed.every((word, index) => word.id === left[index]?.id) ? [...mixed.slice(1), mixed[0]] : mixed;
  }, [left, seed, words]);
  const [results, setResults] = useState<Record<string, boolean>>(initialAnswers);
  const [matched, setMatched] = useState(() => new Set(Object.keys(initialAnswers)));
  const [selectedWord, setSelectedWord] = useState<string>();
  const [selectedMeaning, setSelectedMeaning] = useState<string>();
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState<Error>();
  const [reaction, setReaction] = useState<EncouragementEvent>();
  const [lastWord, setLastWord] = useState<MatchingWord>();
  const [missedPair, setMissedPair] = useState<{ word: string; meaning: string }>();
  const turns = useRef(0);
  const streak = useRef(0);
  const complete = matched.size === words.length;

  async function choose(side: "word" | "meaning", id: string) {
    if (busy.current || saving || completing || matched.has(id)) return;
    setMissedPair(undefined);
    setError(undefined);
    const wordId = side === "word" ? selectedWord === id ? undefined : id : selectedWord;
    const meaningId = side === "meaning" ? selectedMeaning === id ? undefined : id : selectedMeaning;
    setSelectedWord(wordId);
    setSelectedMeaning(meaningId);
    if (!wordId || !meaningId) return;
    busy.current = true;
    setSaving(true);
    try {
      if (!(wordId in results)) {
        await onAnswer(wordId, meaningId);
        setResults((previous) => ({ ...previous, [wordId]: wordId === meaningId }));
      }
      const turn = ++turns.current;
      if (wordId === meaningId) {
        const recovered = results[wordId] === false;
        streak.current = recovered ? 0 : streak.current + 1;
        void playFeedback("correct");
        setMatched((previous) => new Set([...previous, wordId]));
        setLastWord(words.find((word) => word.id === wordId));
        setReaction({ id: `${wordId}-${turn}`, outcome: matched.size + 1 === words.length ? "complete" : recovered ? "recovered" : "correct", turn, streak: streak.current });
      } else {
        streak.current = 0;
        void playFeedback("retry");
        setLastWord(undefined);
        setMissedPair({ word: wordId, meaning: meaningId });
        setReaction({ id: `${wordId}-${turn}`, outcome: "retry", turn });
      }
      setSelectedWord(undefined);
      setSelectedMeaning(undefined);
    } catch (failure) {
      setError(failure instanceof Error ? failure : new Error("Your pair could not be saved."));
      setSelectedWord(undefined);
      setSelectedMeaning(undefined);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function tile(word: MatchingWord, side: "word" | "meaning") {
    const selected = side === "word" ? selectedWord === word.id : selectedMeaning === word.id;
    const done = matched.has(word.id);
    const wrong = missedPair?.[side] === word.id;
    const missed = done && results[word.id] === false;
    const label = side === "word" ? word.text : `${word.meaning}, ${word.amharic ?? "Amharic translation unavailable"}`;
    return <Press key={`${side}-${word.id}`} onPress={() => void choose(side, word.id)} disabled={saving || done || completing} dimDisabled={false}
      selected={selected} label={`${label}${missed ? ", saved for review" : done ? ", matched" : wrong ? ", incorrect pair" : ""}`}
      style={[row, grow, { minHeight: 70, padding: 9, borderWidth: selected ? 2 : 1, borderColor: wrong ? color.error : selected ? color.gold : color.line,
        borderRadius: 8, backgroundColor: wrong ? color.errorBg : done ? color.tint : color.panel }]}>
      <View style={grow}>{side === "word" ? <WordText size={18} selectable={false}>{word.text}</WordText> :
        <><Label size={14} strong>{word.meaning}</Label><WordText size={12} selectable={false}>{word.amharic ?? "Translation unavailable"}</WordText></>}</View>
      {(done || wrong) && <Icon name={missed || wrong ? "close" : "check"} size={16} tint={missed || wrong ? color.error : color.success} />}
    </Press>;
  }

  return <Card style={{ gap: 14 }}>
    {!error && <TeacherFeedback event={reaction ?? { id: "matching", outcome: complete ? "complete" : "ready", turn: 0 }} animate={!!reaction}>
      {lastWord && <><Label>{lastWord.text} — {lastWord.meaning}</Label><WordText size={14}>{lastWord.amharic ?? "Translation unavailable"}</WordText></>}
    </TeacherFeedback>}
    {saving && <View accessibilityLiveRegion="polite"><Label muted>Saving your answer…</Label></View>}
    <Label muted size={13}>{matched.size} / {words.length} pairs</Label>
    <View style={row}>
      <Label muted size={12} style={grow}>Words</Label><Label muted size={12} style={grow}>English · Amharic</Label>
    </View>
    {left.map((word, index) => <View key={word.id} style={row}>{tile(word, "word")}{tile(right[index], "meaning")}</View>)}
    {error && <Problem error={error} />}
    <Label muted size={12}>First answers count. Missed words stay in review.</Label>
    <Button title={continueLabel} kind="gold" icon="arrow" disabled={!complete || saving} busy={completing} onPress={onComplete} />
  </Card>;
}
