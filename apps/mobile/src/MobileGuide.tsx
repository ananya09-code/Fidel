import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { characterFor } from "@/lib/character-cast";
import type { LearningLanguage } from "@/lib/languages";
import { Character } from "./Character";
import { Button, Icon, Label, Press, row, usePalette } from "./ui";

export type GuideMode = "tour" | "updates";

export const guideStops = [
  { title: "Your day starts here", body: "Your goal, next lesson, and recent practice live on Home.",
    bubble: "A few words today? I’ll keep count with you.", tip: "The goal counts new words, not minutes. Change it any time in Settings.", destination: "Home" },
  { title: "Follow your learning path", body: "Choose a topic and finish its words to move forward.",
    bubble: "See that path? Each stop has words to collect.", tip: "Leave a lesson halfway through and you can continue it later.", destination: "Learn" },
  { title: "Keep words close", body: "Find a word, hear it, and save it for later.",
    bubble: "The Dictionary is our word shelf.", tip: "Mark a word for review when you want more practice with it.", destination: "Dictionary" },
  { title: "Bring words back", body: "Practise familiar words and see what is ready for review.",
    bubble: "Let’s see what you remember.", tip: "Your answers are saved so words can return when you need them.", destination: "Review" },
  { title: "Take your words into the village", body: "Use words you’ve learned in short Quest conversations.",
    bubble: "There’s someone waiting at the next door.", tip: "Choose a word from your bank to reply. More words open more doors.", destination: "Quest" },
] as const;

export function MobileGuide({ mode, step, language, dailyGoal, busy = false, error, onVisit, onClose }: {
  mode: GuideMode | null; step: number; language: LearningLanguage; dailyGoal: number;
  busy?: boolean; error?: string; onVisit: (step: number) => void; onClose: () => void;
}) {
  const color = usePalette();
  const [tipOpen, setTipOpen] = useState(false);
  useEffect(() => setTipOpen(false), [mode, step]);
  if (!mode) return null;
  const stop = guideStops[step];
  const companion = characterFor(language, "student");
  const bubble = mode === "tour"
    ? tipOpen ? stop.tip : step === 0 ? `Your goal is ${dailyGoal} words today. I’ll keep count with you.` : stop.bubble
    : tipOpen ? "Try a village conversation after you collect a few words." : "I’ve found a few new ways for us to practise.";
  return <Modal transparent visible animationType="fade" onRequestClose={onClose}>
    <SafeAreaView style={{ flex: 1, justifyContent: "flex-end", padding: 16,
      backgroundColor: "rgba(9, 24, 18, 0.55)" }}>
      <Pressable accessibilityLabel="Close guide" onPress={onClose}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, maxHeight: "88%",
        borderWidth: 1, borderColor: color.line, borderRadius: 12, backgroundColor: color.panel }}
        contentContainerStyle={{ padding: 16, gap: 13 }}>
        <View style={[row, { justifyContent: "space-between" }]}>
          <Label muted size={11}>A little walk with {companion.name}</Label>
          <Press label={mode === "tour" ? "Close tour" : "Close what's new"} disabled={busy}
            onPress={onClose} style={{ minWidth: 40, minHeight: 40, alignItems: "center", justifyContent: "center" }}>
            <Icon name="close" size={17} />
          </Press>
        </View>
        <View style={[row, { alignItems: "flex-end", gap: 10 }]}>
          <Press label={tipOpen ? `Show message from ${companion.name}` : `Ask ${companion.name} for a tip`}
            selected={tipOpen} onPress={() => setTipOpen(!tipOpen)}
            style={{ borderBottomWidth: 3, borderColor: color.gold, minWidth: 61, alignItems: "center" }}>
            <Character language={language} role="student" width={57} />
          </Press>
          <View style={{ flex: 1, minWidth: 0, padding: 11, borderRadius: 8,
            backgroundColor: color.tint, gap: 3 }} accessibilityLiveRegion="polite">
            <Label strong size={11}>{companion.name}</Label>
            <Label size={12}>{bubble}</Label>
            <Label muted size={10}>{tipOpen ? "Tap to hear the first thought" : "Tap your guide for a tip"}</Label>
          </View>
        </View>
        {mode === "tour" ? <>
          <Label muted size={11}>{step + 1} of {guideStops.length} · {stop.destination}</Label>
          <Label strong size={20}>{stop.title}</Label>
          <Label muted size={13}>{stop.body}</Label>
          <View style={[row, { gap: 6, paddingVertical: 3 }]}>
            {guideStops.map((item, index) => <Press key={item.destination} label={`Go to ${item.destination}`}
              selected={step === index} onPress={() => onVisit(index)}
              style={{ flex: 1, minHeight: 32, justifyContent: "center" }}>
              <View style={{ height: 5, borderRadius: 3,
                backgroundColor: step === index ? color.gold : color.line }} />
            </Press>)}
          </View>
          <View style={[row, { justifyContent: "space-between", flexWrap: "wrap" }]}>
            <Press label="Skip tour" disabled={busy} onPress={onClose}
              style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}>
              <Label size={12}>Skip tour</Label>
            </Press>
            <View style={row}>
              {step > 0 && <Button title="Back" kind="quiet" icon="back" disabled={busy}
                onPress={() => onVisit(step - 1)} />}
              <Button title={step === guideStops.length - 1 ? "Finish" : "Next"}
                primary busy={busy} icon="arrow"
                onPress={() => step === guideStops.length - 1 ? onClose() : onVisit(step + 1)} />
            </View>
          </View>
        </> : <>
          <Label strong size={20}>What’s new in Fidel</Label>
          <Label muted size={13}>More ways to use the words you’ve learned.</Label>
          {([
            ["Village conversations", "Bring words from your bank into Fidel Quest."],
            ["Listening practice", "Hear a word, then build your answer."],
            ["Meet your guides", "Characters now join practice and quests."],
          ] as const).map(([title, detail]) => <View key={title} style={{ gap: 2 }}>
            <Label strong size={13}>{title}</Label><Label muted size={12}>{detail}</Label>
          </View>)}
          <View style={[row, { justifyContent: "space-between" }]}>
            <Label muted size={11}>November 2026</Label>
            <Button title="Got it" primary icon="arrow" busy={busy} onPress={onClose} />
          </View>
        </>}
        {error && <Label size={12} style={{ color: color.error }}>{error}</Label>}
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}
