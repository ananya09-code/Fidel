import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";
import type { SentenceAnswerResult, SentenceExercise } from "@/lib/api/sentences";
import type { CharacterRole } from "@/lib/character-cast";
import type { LearningLanguage } from "@/lib/languages";
import { Character } from "../shared/Character";
import { Audio, Button, Card, Copy, grow, Heading, Label, Press, Problem, row, usePalette, WordText, Text } from "../ui";
import { useFeedback } from "../shared/feedback";
import { TeacherFeedback } from "./TeacherFeedback";
import { orderedMeanings } from "../i18n/labels";
import { t } from "../i18n/translate";

/** The API's hint is "Start with <word>." */
function hintText(hint: string | null) {
  const word = /^Start with (.+)\.$/.exec(hint ?? "")?.[1];
  return word ? t("Start with {word}.", { word }) : hint ?? t("Choose a different order.");
}

export function SentenceRound({ language, role, exercise, onSubmit, onContinue }: {
  language: LearningLanguage; role?: CharacterRole; exercise: SentenceExercise; onSubmit: (ids: string[]) => Promise<SentenceAnswerResult>; onContinue: () => void;
}) {
  const color = usePalette();
  const client = useQueryClient();
  const playFeedback = useFeedback();
  const [selected, setSelected] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () => onSubmit(selected),
    onSuccess: (answer) => {
      void client.invalidateQueries({ queryKey: ["dashboard", language] });
      void playFeedback(answer.is_correct ? "correct" : "retry");
    },
  });
  const result = save.data;
  // What each part of the exercise means, in reading order.
  const [meaning, secondMeaning] = orderedMeanings(exercise.meaning ?? "", exercise.meaning_amharic);
  const [resultMeaning, secondResultMeaning] = orderedMeanings(result?.meaning ?? "", result?.meaning_amharic);
  return <>
    <Text accessibilityRole="header" style={{ fontFamily: "Merriweather", fontSize: 23, lineHeight: 32, color: color.ink }}>{t("Build a sentence")}</Text>
    {result ? <TeacherFeedback companion={language} role={role} event={{ id: result.attempt_id, outcome: result.is_correct ? "correct" : "incorrect", turn: 0 }}>
      {result.is_correct ? <>
        {result.sentence && <WordText size={19}>{result.sentence}</WordText>}
        {!!resultMeaning && <Label>{resultMeaning}</Label>}
        {!!secondResultMeaning && <WordText size={15}>{secondResultMeaning}</WordText>}
      </> : <>
        <Label size={14}>{hintText(result.hint)}</Label>
        {!!meaning && <Label size={14} strong>{meaning}</Label>}
        {!!secondMeaning && <WordText size={14} regular>{secondMeaning}</WordText>}
      </>}
    </TeacherFeedback> : <Card style={{ backgroundColor: color.panel, borderRadius: 22 }}>
      <View style={[row, { alignItems: "flex-start" }]}>
        <Character language={language} role={role} width={82} />
        <View style={grow}><Label muted size={12}>{t("Your companion says")}</Label>
          <Heading>{meaning || t("Listen and put the words in order.")}</Heading>
          {!!secondMeaning && <WordText size={15}>{secondMeaning}</WordText>}
        </View>
      </View>
      {exercise.audio_url && <Audio url={exercise.audio_url} label={t("the sentence")} />}
    </Card>}
    {!result?.is_correct && <Copy>{t("Tap words in order. Tap again to remove them.")}</Copy>}
    <Card style={{ borderRadius: 18, borderStyle: "dashed", minHeight: 112 }}><Label muted strong size={12}>{t("Your sentence")}</Label>
      <View style={[row, { flexWrap: "wrap" }]}>
        {selected.length ? selected.map((id) => {
          const tile = exercise.tiles.find((entry) => entry.id === id)!;
          return <Press key={id} label={t("Remove {text}", { text: tile.text })} disabled={save.isPending || !!result?.is_correct} onPress={() => { setSelected(selected.filter((item) => item !== id)); save.reset(); }}
            style={{ minHeight: 48, maxWidth: "100%", paddingHorizontal: 14, justifyContent: "center", borderRadius: 13, backgroundColor: color.action, borderWidth: 1, borderColor: color.line }}>
            <WordText selectable={false} style={{ color: color.actionInk }} size={17}>{tile.text}</WordText>
          </Press>;
        }) : <Label muted>{t("Choose the first word")}</Label>}
      </View>
    </Card>
    <View style={{ gap: 10, paddingVertical: 6 }}><Label muted strong size={12}>{t("Word bank")}</Label><View style={[row, { flexWrap: "wrap" }]}>
      {exercise.tiles.map((tile) => <Press key={tile.id} label={t("Add {text}", { text: tile.text })} disabled={selected.includes(tile.id) || save.isPending || !!result?.is_correct}
        onPress={() => { setSelected([...selected, tile.id]); save.reset(); }} style={{ minHeight: 48, maxWidth: "100%", paddingHorizontal: 14,
          justifyContent: "center", borderRadius: 13, borderWidth: 1, borderBottomWidth: 3, borderColor: color.line, backgroundColor: color.panel }}>
        <WordText selectable={false} size={17}>{tile.text}</WordText>
      </Press>)}
    </View></View>
    {save.error && <Problem error={save.error} />}
    {!result?.is_correct && <Button title={t("Check sentence")} style={{ minHeight: 52, borderRadius: 15 }} kind="gold" icon="arrow" disabled={selected.length !== exercise.tiles.length} busy={save.isPending} onPress={() => save.mutate()} />}
    <Button title={result?.is_correct ? t("Continue practice") : t("Skip for now")} kind={result?.is_correct ? "gold" : "quiet"} style={{ minHeight: 52, borderRadius: 15 }} disabled={save.isPending} onPress={onContinue} />
  </>;
}
