import { useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { restoredMatches, shuffleExercise } from "../../../web/src/components/learn-ui/lesson/exercise-plan";
import type { EncouragementEvent } from "../../../web/src/components/learn-ui/lesson/encouragement";
import { useFeedback } from "../shared/feedback";
import { TeacherFeedback } from "./TeacherFeedback";
import { Button, grow, Icon, Label, Press, Problem, row, usePalette, WordText, Text } from "../ui";
import { meaningLine, orderedMeanings } from "../i18n/labels";
import { t } from "../i18n/translate";

export type MatchingWord = { id: string; text: string; meaning: string; amharic: string | null };

export function MatchingRound({ words, initialAnswers, onAnswer, onComplete, completing, continueLabel = t("Continue practice") }: {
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
  const [matched, setMatched] = useState(() => restoredMatches(initialAnswers));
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
    const [main, second] = orderedMeanings(word.meaning, word.amharic);
    const label = side === "word" ? word.text : `${main}, ${second ?? t("Amharic translation unavailable")}`;
    const ink = wrong ? color.error : done ? color.success : color.ink;
    const background = selected ? color.dark ? "#3a3229" : "#fdf3df" : wrong ? color.errorBg : done ? color.dark ? "#202a23" : "#eef5ef" : color.panel;
    const border = selected ? color.gold : wrong ? color.error : done ? color.dark ? "#36503d" : "#cfe3d4" : color.line;
    return <Press key={`${side}-${word.id}`} onPress={() => void choose(side, word.id)} disabled={saving || done || completing} dimDisabled={false}
      selected={selected} label={`${label}${missed ? `, ${t("saved for review")}` : done ? `, ${t("matched")}` : wrong ? `, ${t("incorrect pair")}` : ""}`}
      style={[row, grow, { flexBasis: 0, minHeight: 68, paddingHorizontal: 12, paddingVertical: 10, gap: 4,
        borderWidth: selected || wrong ? 2 : 1, borderBottomWidth: done ? 1 : 3,
        borderColor: border, borderRadius: 18, backgroundColor: background, opacity: done ? 0.72 : 1 }]}>
      <View style={[grow, { gap: 2 }]}>{side === "word" ?
        <WordText size={word.text.length > 12 ? 15 : 18} selectable={false} style={{ textAlign: "center", color: ink }}>{word.text}</WordText> :
        <><Label size={15} strong style={{ textAlign: "center", color: ink }}>{main}</Label>
          <WordText size={13} selectable={false} style={{ textAlign: "center", color: done || wrong ? ink : color.muted }}>
            {second ?? t("Translation unavailable")}</WordText></>}</View>
      {(done || wrong) && <View style={{ position: "absolute", top: 6, right: 7, width: 18, height: 18, borderRadius: 9,
        alignItems: "center", justifyContent: "center", backgroundColor: wrong ? color.error : color.success }}>
        <Icon name={wrong ? "close" : "check"} size={11} tint={color.panel} />
      </View>}
    </Press>;
  }

  const kicker = { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3, color: color.muted, textAlign: "center" } as const;
  return <View style={{ gap: 10, flexGrow: 1 }}>
    <View style={{ minHeight: 88, justifyContent: "center" }}>
      {error ? <Problem error={error} /> : reaction ? <TeacherFeedback compact event={reaction}>
        {lastWord && <View style={[row, { gap: 6, flexWrap: "wrap" }]}>
          <WordText size={14}>{lastWord.text}</WordText>
          <Label size={13} muted>{meaningLine(lastWord.meaning, lastWord.amharic, t("Translation unavailable"))}</Label>
        </View>}
      </TeacherFeedback> : <View style={[row, { gap: 12, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: color.line, backgroundColor: color.panel }]}>
        <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: color.gold }}>
          <Icon name="help" size={16} tint={color.goldInk} />
        </View>
        <Label size={14} style={grow}>{t("Tap a word, then its meaning, to make a pair.")}</Label>
      </View>}
    </View>
    <View style={[row, { justifyContent: "space-between" }]}>
      <View accessible accessibilityLabel={t("{size} of {count} pairs", { size: matched.size, count: words.length })} style={[row, { gap: 6 }]}>
        {words.map((word, index) => <View key={word.id} style={{ width: 9, height: 9, transform: [{ rotate: "45deg" }],
          backgroundColor: index < matched.size ? color.gold : color.line }} />)}
        <Label strong size={12} style={{ marginLeft: 4 }}>{t("{size} of {count}", { size: matched.size, count: words.length })}</Label>
      </View>
      <Label muted size={12}>{saving ? t("Saving answer…") : t("First answers count")}</Label>
    </View>
    <View style={[row, { marginTop: 4 }]}>
      <Text style={[kicker, grow, { flexBasis: 0 }]}>{t("WORD")}</Text>
      <Text style={[kicker, grow, { flexBasis: 0 }]}>{t("MEANING")}</Text>
    </View>
    {left.map((word, index) => <View key={word.id} style={[row, { alignItems: "stretch" }]}>{tile(word, "word")}{tile(right[index], "meaning")}</View>)}
    {complete && <Button title={continueLabel} kind="gold" icon="arrow" style={{ minHeight: 52, borderRadius: 15, marginTop: 6 }} disabled={saving} busy={completing} onPress={onComplete} />}
  </View>;
}