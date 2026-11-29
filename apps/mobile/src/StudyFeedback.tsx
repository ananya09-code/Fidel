import { useEffect, useRef, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, View } from "react-native";
import { encouragementFor, type EncouragementEvent } from "../../web/src/components/learn-ui/lesson/encouragement";
import type { LearningLanguage } from "@/lib/languages";
import { Character } from "./Character";
import { Icon, Label, row, Teacher, usePalette } from "./ui";

/** An inline response. It never blocks the learner's next action. */
export function StudyFeedback({ event, language, listening = false, children }: {
  event: EncouragementEvent; language: LearningLanguage; listening?: boolean; children?: ReactNode;
}) {
  const color = usePalette();
  const message = encouragementFor(event);
  const missed = event.outcome === "incorrect" || event.outcome === "retry";
  const positive = !missed && event.outcome !== "ready";
  const border = missed ? color.error : positive ? color.success : color.line;
  const offset = useRef(new Animated.Value(0)).current;
  const side = useRef(new Animated.Value(0)).current;
  const bubble = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!mounted) return;
      if (reduced) { offset.setValue(0); side.setValue(0); bubble.setValue(1); return; }
      offset.setValue(0); side.setValue(0);
      bubble.setValue(0);
      Animated.parallel([
        missed ? Animated.sequence([-4, 3, -2, 0].map((value) =>
          Animated.timing(side, { toValue: value, duration: 105, useNativeDriver: true })))
          : Animated.sequence([
            Animated.timing(offset, { toValue: -7, duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
            Animated.timing(offset, { toValue: 0, duration: 330, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          ]),
        Animated.timing(bubble, { toValue: 1, duration: 330, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    });
    return () => { mounted = false; offset.stopAnimation(); side.stopAnimation(); bubble.stopAnimation(); };
  }, [event.id, offset, side, bubble, missed]);
  const result = missed ? "Not quite" : event.outcome === "recovered" ? "Pair found"
    : event.outcome === "complete" ? "Round complete" : "Correct";
  return <View accessibilityLiveRegion="polite" style={[row, { alignItems: "center", gap: 12, paddingVertical: 8 }]}>
    <Animated.View style={{ width: listening ? 70 : 58, transform: [{ translateY: offset }, { translateX: side }] }}>
      {listening ? <Character language={language} role="student" width={67} /> : <Teacher size={54} />}
    </Animated.View>
    <Animated.View style={{ flex: 1, minWidth: 0, padding: 13, borderWidth: 1, borderColor: border,
      borderRadius: 12, backgroundColor: missed ? color.errorBg : positive ? color.tint : color.panel,
      opacity: bubble.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }),
      transform: [{ translateX: bubble.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }] }}>
      {event.outcome !== "ready" && <View style={[row, { gap: 5, marginBottom: 4 }]}>
        <Icon name={missed ? "close" : "check"} size={14} tint={border} />
        <Label strong size={11} style={{ color: border }}>{result}</Label>
      </View>}
      <Label strong size={15} style={{ color: event.outcome === "ready" ? color.ink : border }}>{message.title}</Label>
      <Label muted size={12}>{message.text}</Label>
      {children && <View style={{ marginTop: 8 }}>{children}</View>}
    </Animated.View>
  </View>;
}
