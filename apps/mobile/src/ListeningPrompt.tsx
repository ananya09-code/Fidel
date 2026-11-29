import { useEffect, useState } from "react";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { View } from "react-native";
import type { LearningLanguage } from "@/lib/languages";
import { characterFor } from "@/lib/character-cast";
import { Character } from "./Character";
import { Button, Heading, Label, Press, row, usePalette } from "./ui";

export function ListeningPrompt({ audioUrl, language, onRead }: {
  audioUrl: string; language: LearningLanguage; onRead: () => void;
}) {
  const color = usePalette();
  const companion = characterFor(language, "student");
  const player = useAudioPlayer(audioUrl);
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState(false);
  useEffect(() => () => { player.pause(); }, [player]);
  async function play(rate: number) {
    setError(false);
    try {
      player.pause();
      await player.seekTo(0);
      player.setPlaybackRate(rate);
      player.play();
    } catch { setError(true); }
  }
  return <View style={[row, { alignItems: "center", gap: 14, padding: 15, borderWidth: 1,
    borderColor: color.line, borderRadius: 12, backgroundColor: color.tint }]}>
    <View style={{ width: 76, alignItems: "center", borderRightWidth: 1, borderColor: color.line, paddingRight: 12 }}>
      <Character language={language} role="student" width={65} />
      <Label muted size={11}>{companion.name}</Label>
    </View>
    <View style={{ flex: 1, gap: 5 }}>
      <Label muted size={11}>Listen with {companion.name}</Label>
      <Heading>What did you hear?</Heading>
      <Label muted size={12}>Listen, then choose its meaning.</Label>
      <View style={[row, { gap: 6, flexWrap: "wrap", marginTop: 8 }]}>
        <Button primary title={status.playing ? "Replay audio" : "Play audio"} icon="volume" onPress={() => void play(1)} />
        <Button title="Slower" onPress={() => void play(0.8)} />
      </View>
      {error && <Label size={12} style={{ color: color.error }}>Audio couldn’t play. Try again or read the question.</Label>}
      <Press label="Read the question instead" onPress={onRead} style={{ minHeight: 44, justifyContent: "center" }}>
        <Label muted size={11} style={{ textDecorationLine: "underline" }}>Can’t listen right now? Read the question</Label>
      </Press>
    </View>
  </View>;
}
