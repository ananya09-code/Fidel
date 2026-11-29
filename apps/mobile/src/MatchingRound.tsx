import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import type { LearningLanguage } from "@/lib/languages";
import { shuffleExercise } from "../../web/src/components/learn-ui/lesson/exercise-plan";
import type { EncouragementEvent } from "../../web/src/components/learn-ui/lesson/encouragement";
import { useFeedback } from "./feedback";
import { StudyFeedback } from "./StudyFeedback";
import { Button, Card, Copy, grow, Icon, Label, Press, Problem, row, usePalette, WordText } from "./ui";

export type MatchingWord = { id: string; text: string; meaning: string; amharic: string | null };

export function MatchingRound({ words, initialAnswers, onAnswer, onComplete, language, continueLabel = "Continue practice", completing = false }: {
  words: MatchingWord[];
  initialAnswers: Record<string, boolean>;
  onAnswer: (wordId: string, selectedWordId: string) => Promise<void>;
  onComplete: () => void;
  language: LearningLanguage;
  continueLabel?: string;
  completing?: boolean;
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
  const [reaction, setReaction] = useState<EncouragementEvent>({ id: "matching-ready", outcome: "ready", turn: 0 });
  const [lastWord, setLastWord] = useState<MatchingWord>();
  const [wrong, setWrong] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const run = useRef(0);
  const turn = useRef(0);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  async function choose(side: "word" | "meaning", id: string) {
    if (busy.current || saving || matched.has(id)) return;
    const wordId = side === "word" ? selectedWord === id ? undefined : id : selectedWord;
    const meaningId = side === "meaning" ? selectedMeaning === id ? undefined : id : selectedMeaning;
    setSelectedWord(wordId);
    setSelectedMeaning(meaningId);
    if (!wordId || !meaningId) return;
    busy.current = true;
    setSaving(true);
    setError(undefined);
    try {
      if (!(wordId in results)) {
        await onAnswer(wordId, meaningId);
        setResults((previous) => ({ ...previous, [wordId]: wordId === meaningId }));
      }
      if (wordId === meaningId) {
        void playFeedback(matched.size + 1 === words.length ? "complete" : "correct");
        setMatched((previous) => new Set([...previous, wordId]));
        setLastWord(words.find((word) => word.id === wordId));
        const recovered = results[wordId] === false;
        run.current = recovered ? 0 : run.current + 1;
        turn.current++;
        setReaction({ id: `${wordId}-${turn.current}`, outcome: matched.size + 1 === words.length
          ? "complete" : recovered ? "recovered" : "correct", turn: turn.current, streak: run.current });
        setSelectedWord(undefined);
        setSelectedMeaning(undefined);
        busy.current = false;
      } else {
        void playFeedback("retry");
        run.current = 0;
        turn.current++;
        setLastWord(undefined);
        setReaction({ id: `${wordId}-${turn.current}`, outcome: "retry", turn: turn.current });
        setWrong(true);
        timer.current = setTimeout(() => {
          setWrong(false); setSelectedWord(undefined); setSelectedMeaning(undefined); busy.current = false;
        }, 650);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure : new Error("Your pair could not be saved."));
      setSelectedWord(undefined);
      setSelectedMeaning(undefined);
      busy.current = false;
    } finally {
      setSaving(false);
    }
  }

  function tile(word: MatchingWord, side: "word" | "meaning") {
    const selected = side === "word" ? selectedWord === word.id : selectedMeaning === word.id;
    const done = matched.has(word.id);
    return <Press key={`${side}-${word.id}`} onPress={() => void choose(side, word.id)} disabled={saving || wrong || done}
      selected={selected} label={side === "word" ? word.text : `${word.meaning}, ${word.amharic ?? "Amharic translation unavailable"}`}
      style={[row, { minHeight: 76, padding: 12, borderWidth: 1, borderBottomWidth: 3,
        borderColor: selected ? wrong ? color.error : color.gold : done ? color.success : color.line,
        borderRadius: 9, backgroundColor: selected && wrong ? color.errorBg : done ? color.tint : color.panel,
        justifyContent: "space-between", opacity: done ? 0.65 : 1 }]}>
      <View style={grow}>{side === "word" ? <WordText size={16}>{word.text}</WordText> :
        <View><Label size={15} strong>{word.meaning}</Label><WordText size={12}>{word.amharic ?? "Translation unavailable"}</WordText></View>}</View>
      {done && <Icon name={results[word.id] ? "check" : "close"} size={15} tint={results[word.id] ? color.success : color.error} />}
    </Press>;
  }

  return <View style={{ gap: 17 }}>
    {saving ? <Label muted size={13}>Saving your answer…</Label> :
      <StudyFeedback key={reaction.id} event={reaction} language={language}>
        {lastWord && <><Label size={13}>{lastWord.text} — {lastWord.meaning}</Label>
          <WordText size={12}>{lastWord.amharic ?? "Translation unavailable"}</WordText></>}
      </StudyFeedback>}
    <View style={[row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
      <Copy>Tap one on each side to make a pair.</Copy>
      <Label muted size={12}>{matched.size} / {words.length} pairs</Label>
    </View>
    <View style={[row, { alignItems: "flex-start" }]}>
      <View style={[grow, { gap: 7 }]}><Label muted size={12}>Words</Label>{left.map((word) => tile(word, "word"))}</View>
      <View style={[grow, { gap: 7 }]}><Label muted size={12}>English · Amharic</Label>{right.map((word) => tile(word, "meaning"))}</View>
    </View>
    {error && <Problem error={error} />}
    <Label muted size={12}>First answers count. Missed words stay in review.</Label>
    <Button title={continueLabel} kind="gold" icon="arrow" busy={completing}
      disabled={matched.size !== words.length || saving} onPress={onComplete} />
  </View>;
}
