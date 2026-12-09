import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { characterFor } from "@/lib/character-cast";
import type { LearningLanguage } from "@/lib/languages";
import { Character } from "./Character";
import { useReducedLessonMotion } from "./lesson-motion";
import { Button, grow, IconButton, Label, PageHeading, Press, Problem, row, usePalette, WordText } from "./ui";

const stops = [
  { destination: "Home", title: "Your day starts here", body: "Your goal, next lesson, and recent practice live on Home.", tip: "Your goal counts new words. You can change it anytime in Settings." },
  { destination: "Learn", title: "Follow your learning path", body: "Choose a topic and finish its words to move forward.", bubble: "See that path? Each stop has words to collect.", tip: "Leave a lesson halfway through and you can continue it later." },
  { destination: "Dictionary", title: "Keep words close", body: "Find a word, hear it, and save it for later.", bubble: "The Dictionary is our word shelf.", tip: "Mark a word for review when you want more practice with it." },
  { destination: "Review", title: "Bring words back", body: "Practise familiar words and see what is ready for review.", bubble: "Let’s see what you remember.", tip: "Your answers are saved so words can return when you need them." },
  { destination: "Quest", title: "Take your words into the village", body: "Use words you’ve learned in short Quest conversations.", bubble: "There’s someone waiting at the next door.", tip: "Choose a word from your bank to reply. More words open more doors." },
] as const;

export type TourDestination = typeof stops[number]["destination"];

export function LearnerTour({ language, goal, onVisit, onClose }: {
  language: LearningLanguage;
  goal: number;
  onVisit: (destination: TourDestination) => void;
  onClose: () => Promise<void>;
}) {
  const color = usePalette();
  const reduced = useReducedLessonMotion();
  const [index, setIndex] = useState(0);
  const [tipOpen, setTipOpen] = useState(false);
  const closing = useRef(false);
  const close = useMutation({ mutationFn: onClose, onSettled: () => { closing.current = false; } });
  const stop = stops[index];
  const guide = characterFor(language, "student");
  const message = tipOpen ? stop.tip : "bubble" in stop ? stop.bubble : `Your goal is ${goal} words today. I’ll keep count with you.`;
  const lastStop = index === stops.length - 1;

  function visit(next: number) {
    setTipOpen(false);
    setIndex(next);
    onVisit(stops[next].destination);
  }

  function finish() {
    if (closing.current || close.isPending) return;
    closing.current = true;
    close.mutate();
  }

  return <Modal transparent statusBarTranslucent navigationBarTranslucent animationType={reduced ? "none" : "fade"} onRequestClose={finish}>
    <SafeAreaProvider style={styles.overlay}>
      <SafeAreaView style={styles.safeArea}>
        <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: color.panel, borderColor: color.line }]}>
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={row}>
              <Label muted size={12} style={grow}>A little walk with {guide.name}</Label>
              <IconButton name="close" label="Close tour" disabled={close.isPending} onPress={finish} />
            </View>
            <View style={row}>
              <Press label={tipOpen ? "Show the first message from " + guide.name : "Ask " + guide.name + " for a tip"}
                selected={tipOpen} onPress={() => setTipOpen(!tipOpen)} style={[styles.guide, { borderColor: color.gold }]}>
                <Character language={language} width={58} />
              </Press>
              <View accessibilityLiveRegion="polite" style={[grow, styles.bubble, { backgroundColor: color.tint }]}>
                <WordText size={13} selectable={false}>{guide.name}</WordText>
                <Label size={13}>{message}</Label>
                <Label muted size={11}>{tipOpen ? "Tap your guide to go back" : "Tap your guide for a tip"}</Label>
              </View>
            </View>
            <Label muted size={12}>{index + 1} of {stops.length} · {stop.destination}</Label>
            <PageHeading title={stop.title} detail={stop.body} />
            <View style={styles.markers}>
              {stops.map(({ destination }, position) => <Press key={destination} label={"Go to " + destination} selected={position === index}
                disabled={close.isPending} onPress={() => visit(position)} style={styles.marker}>
                <View style={[styles.markerLine, { backgroundColor: position === index ? color.gold : color.line }]} />
              </Press>)}
            </View>
            {close.error && <Problem error={close.error} />}
            <View style={[row, styles.actions]}>
              <Button title="Skip tour" kind="quiet" onPress={finish} disabled={close.isPending} />
              <View style={[row, styles.steps]}>
                {index > 0 && <Button title="Back" icon="back" kind="quiet" disabled={close.isPending} onPress={() => visit(index - 1)} />}
                <Button title={lastStop ? "Finish" : "Next"} icon="arrow" primary busy={close.isPending}
                  onPress={lastStop ? finish : () => visit(index + 1)} />
              </View>
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(7, 18, 12, 0.62)" },
  safeArea: { flex: 1, justifyContent: "flex-end", alignItems: "center", paddingHorizontal: 15, paddingBottom: 14 },
  sheet: { width: "100%", maxWidth: 440, maxHeight: "95%", borderRadius: 15, borderWidth: 1, overflow: "hidden" },
  content: { gap: 13, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 15 },
  guide: { minWidth: 60, borderBottomWidth: 3, paddingBottom: 3 },
  bubble: { padding: 10, borderRadius: 10, gap: 2 },
  markers: { flexDirection: "row", gap: 7 },
  marker: { flex: 1, minHeight: 44, justifyContent: "center" },
  markerLine: { height: 5, borderRadius: 4 },
  actions: { justifyContent: "space-between", flexWrap: "wrap", gap: 3 },
  steps: { flexShrink: 1, marginLeft: "auto", flexWrap: "wrap", gap: 2 },
});
