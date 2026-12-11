import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Modal, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { characterFor } from "@/lib/character-cast";
import type { LearningLanguage } from "@/lib/languages";
import { getTabRect, onTabRects, type BottomTab, type TabRect } from "./BottomNavigation";
import { CharacterAvatar } from "./Character";
import { useReducedLessonMotion } from "./lesson-motion";
import { Button, IconButton, Label, Press, Problem, row, usePalette } from "./ui";

const stops = [
  { destination: "Home", title: "Your day starts here", body: "Your next lesson, today’s word goal and recent practice live on Home." },
  { destination: "Learn", title: "Follow your path", body: "Pick a topic and finish its words to move forward. You can pause a lesson and continue later." },
  { destination: "Dictionary", title: "Keep words close", body: "Search any word, hear it, and add it to your reviews." },
  { destination: "Review", title: "Bring words back", body: "Quizzes return words right when you’re about to forget them." },
  { destination: "Quest", title: "Use words in the village", body: "Short Quest conversations let you reply with words you’ve learned." },
] as const;

export type TourDestination = typeof stops[number]["destination"];

const pad = 5;
const gap = 14;
const sideMargin = 14;

/** A coach-mark tour: the screen dims, the matching tab is lit up, and a small card points at it. */
export function LearnerTour({ language, goal, onVisit, onClose }: {
  language: LearningLanguage;
  goal: number;
  onVisit: (destination: TourDestination) => void;
  onClose: () => Promise<void>;
}) {
  const color = usePalette();
  const reduced = useReducedLessonMotion();
  const screen = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [, setVersion] = useState(0);
  const [cardHeight, setCardHeight] = useState(180);
  const closing = useRef(false);
  const close = useMutation({ mutationFn: onClose, onSettled: () => { closing.current = false; } });
  const fade = useRef(new Animated.Value(0)).current;
  const stop = stops[index];
  const guide = characterFor(language, "student");
  const lastStop = index === stops.length - 1;
  const spot: TabRect | undefined = stop.destination === "Quest" ? undefined : getTabRect(stop.destination as BottomTab);
  const body = stop.destination === "Home" ? `${stop.body} Your goal is ${goal} words a day.` : stop.body;

  useEffect(() => onTabRects(() => setVersion((value) => value + 1)), []);

  useEffect(() => {
    if (reduced) { fade.setValue(1); return; }
    fade.setValue(0);
    const motion = Animated.timing(fade, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    motion.start();
    return () => motion.stop();
  }, [fade, index, reduced]);

  function visit(next: number) {
    setIndex(next);
    onVisit(stops[next].destination);
  }

  function finish() {
    if (closing.current || close.isPending) return;
    closing.current = true;
    close.mutate();
  }

  // The lit-up box around the tab, kept inside the screen.
  const hole = spot && {
    left: Math.max(2, spot.x - pad), top: spot.y - pad,
    width: Math.min(spot.width + pad * 2, screen.width - 4), height: spot.height + pad * 2,
  };
  const cardWidth = Math.min(300, screen.width - sideMargin * 2);
  const centerX = hole ? hole.left + hole.width / 2 : screen.width / 2;
  const cardLeft = Math.min(Math.max(centerX - cardWidth / 2, sideMargin), screen.width - cardWidth - sideMargin);
  const caretLeft = Math.min(Math.max(centerX - cardLeft - 8, 18), cardWidth - 34);
  const dim = "rgba(7, 18, 12, 0.66)";

  return <Modal transparent statusBarTranslucent navigationBarTranslucent animationType={reduced ? "none" : "fade"} onRequestClose={finish}>
    <View style={StyleSheet.absoluteFill}>
      {hole ? <>
        <View style={[styles.shade, { backgroundColor: dim, left: 0, right: 0, top: 0, height: Math.max(0, hole.top) }]} />
        <View style={[styles.shade, { backgroundColor: dim, left: 0, right: 0, top: hole.top + hole.height, bottom: 0 }]} />
        <View style={[styles.shade, { backgroundColor: dim, left: 0, width: hole.left, top: hole.top, height: hole.height }]} />
        <View style={[styles.shade, { backgroundColor: dim, left: hole.left + hole.width, right: 0, top: hole.top, height: hole.height }]} />
        <Animated.View pointerEvents="none" style={[styles.ring, hole, { borderColor: color.gold, opacity: fade }]} />
      </> : <View style={[StyleSheet.absoluteFill, { backgroundColor: dim }]} />}

      <Animated.View accessibilityViewIsModal onLayout={(event) => setCardHeight(event.nativeEvent.layout.height)}
        style={[styles.card, { width: cardWidth, left: cardLeft, backgroundColor: color.panel, borderColor: color.line, opacity: fade },
          hole ? { top: Math.max(sideMargin, hole.top - gap - cardHeight) } : { top: screen.height * 0.34 },
          !reduced && { transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
        <View style={[row, styles.top]}>
          <CharacterAvatar size={34} language={language} background={color.tint} />
          <Text style={[styles.kicker, { color: color.muted }]}>{guide.name.toUpperCase()} · {index + 1} OF {stops.length}</Text>
          <IconButton name="close" label="Close tour" disabled={close.isPending} onPress={finish} />
        </View>
        <View accessibilityLiveRegion="polite" style={styles.copy}>
          <Text accessibilityRole="header" style={[styles.title, { color: color.ink }]}>{stop.title}</Text>
          <Label muted size={13}>{body}</Label>
        </View>
        {close.error && <Problem error={close.error} />}
        <View style={[row, styles.footer]}>
          <View style={[row, styles.dots]}>
            {stops.map(({ destination }, position) => <Press key={destination} label={"Go to " + destination} selected={position === index}
              disabled={close.isPending} onPress={() => visit(position)} style={styles.dotHit}>
              <View style={[styles.dot, position === index
                ? { width: 16, backgroundColor: color.gold }
                : { backgroundColor: position < index ? color.ink : color.line }]} />
            </Press>)}
          </View>
          {index > 0 && <Button title="Back" kind="quiet" disabled={close.isPending} onPress={() => visit(index - 1)} />}
          <Button title={lastStop ? "Finish" : "Next"} primary busy={close.isPending} style={styles.next}
            onPress={lastStop ? finish : () => visit(index + 1)} />
        </View>
        {hole && <View style={[styles.caret, { left: caretLeft, backgroundColor: color.panel, borderColor: color.line }]} />}
      </Animated.View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  shade: { position: "absolute" },
  ring: { position: "absolute", borderWidth: 2.5, borderRadius: 16 },
  card: { position: "absolute", borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10, gap: 6,
    shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  top: { gap: 8, marginRight: -8 },
  kicker: { flex: 1, fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.2 },
  copy: { gap: 3 },
  title: { fontFamily: "Merriweather", fontSize: 17, lineHeight: 24, letterSpacing: -0.3 },
  footer: { gap: 4, marginTop: 2 },
  dots: { flex: 1, gap: 0 },
  dotHit: { minWidth: 16, minHeight: 36, alignItems: "center", justifyContent: "center" },
  dot: { width: 6, height: 6, borderRadius: 3 },
  next: { minWidth: 88 },
  caret: { position: "absolute", bottom: -7, width: 14, height: 14, borderRightWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth,
    transform: [{ rotate: "45deg" }] },
});
