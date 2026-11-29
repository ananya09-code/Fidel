import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";
import { submitSentenceAnswer, type SentenceExercise } from "@/lib/api/sentences";
import { characterFor } from "@/lib/character-cast";
import type { LearningLanguage } from "@/lib/languages";
import type { ApiToken } from "./api";
import { Character } from "./Character";
import { Audio, Button, Heading, Label, Press, Problem, row, usePalette, WordText } from "./ui";

export function SentenceRound({ token, language, exercise, onContinue }: {
  token: ApiToken; language: LearningLanguage; exercise: SentenceExercise; onContinue: () => void;
}) {
  const color = usePalette();
  const client = useQueryClient();
  const companion = characterFor(language, "student");
  const [selected, setSelected] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () => submitSentenceAnswer(token, exercise.id, selected),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ["dashboard", language] }); },
  });
  const result = save.data;
  const tile = (id: string) => exercise.tiles.find((entry) => entry.id === id)!;
  return <View style={{ gap: 17 }}>
    <View style={[row, { justifyContent: "space-between" }]}><Label muted size={12}>Practice · Use your words</Label><Label muted size={12}>Sentence</Label></View>
    <Heading>Build a sentence</Heading>
    <View style={[row, { alignItems: "center", gap: 12, padding: 15, borderWidth: 1,
      borderColor: color.line, borderRadius: 12, backgroundColor: color.tint }]}>
      <Character language={language} role="student" width={72} />
      <View style={{ flex: 1, gap: 5, borderLeftWidth: 1, borderColor: color.line, paddingLeft: 12 }}>
        <Label muted size={11}>{companion.name} says</Label>
        <Label strong size={16}>{exercise.meaning ?? "Listen and put the words in order."}</Label>
        {exercise.meaning_amharic && <WordText size={14}>{exercise.meaning_amharic}</WordText>}
        {exercise.audio_url && <Audio key={exercise.id} url={exercise.audio_url} label="the sentence" compact />}
      </View>
    </View>
    <Label muted size={13}>Put the words in the order you would say them.</Label>
    <View accessibilityLabel="Your sentence" style={{ minHeight: 72, padding: 12, borderWidth: 1,
      borderColor: color.line, borderRadius: 8, backgroundColor: color.panel }}>
      <View style={[row, { flexWrap: "wrap" }]}>
        {selected.length ? selected.map((id) => <Press key={id} label={`Remove ${tile(id).text}`} disabled={save.isPending}
          onPress={() => { setSelected(selected.filter((item) => item !== id)); save.reset(); }}
          style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: "center", borderRadius: 6,
            backgroundColor: color.tint, borderWidth: 1, borderColor: color.line }}>
          <WordText size={16}>{tile(id).text}</WordText>
        </Press>) : <Label muted size={13}>Choose the first word</Label>}
      </View>
    </View>
    <View accessibilityLabel="Word bank" style={[row, { flexWrap: "wrap", gap: 8 }]}>
      {exercise.tiles.map((entry) => <Press key={entry.id} label={`Add ${entry.text}`}
        disabled={selected.includes(entry.id) || save.isPending || !!result?.is_correct}
        onPress={() => { setSelected([...selected, entry.id]); save.reset(); }}
        style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderRadius: 6,
          borderWidth: 1, borderColor: color.line, backgroundColor: color.panel }}>
        <WordText size={16}>{entry.text}</WordText>
      </Press>)}
    </View>
    {result && <View accessibilityLiveRegion="polite" style={{ padding: 14, borderRadius: 8,
      backgroundColor: result.is_correct ? color.tint : color.errorBg }}>
      <Label strong size={14}>{result.is_correct ? "You built it." : "Hmm, try another order."}</Label>
      <Label muted size={12}>{result.is_correct ? result.sentence ?? "Your sentence is saved." : result.hint ?? "Choose a different order."}</Label>
    </View>}
    {save.error && <Problem error={save.error} />}
    <View style={[row, { justifyContent: "space-between", flexWrap: "wrap" }]}>
      <Button title={result?.is_correct ? "Continue practice" : "Skip for now"} kind="quiet" onPress={onContinue} />
      {!result?.is_correct && <Button title="Check" kind="gold" icon="arrow"
        disabled={selected.length !== exercise.tiles.length} busy={save.isPending} onPress={() => save.mutate()} />}
      {result?.is_correct && <Button title="Continue" kind="gold" icon="arrow" onPress={onContinue} />}
    </View>
  </View>;
}
