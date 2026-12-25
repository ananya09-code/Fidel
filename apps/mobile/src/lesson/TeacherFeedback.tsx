import { useLayoutEffect, type ReactNode } from "react";
import { Animated, Easing, Image, StyleSheet, View, useAnimatedValue } from "react-native";
import type { CharacterRole } from "@/lib/character-cast";
import type { LearningLanguage } from "@/lib/languages";
import { encouragementFor, type EncouragementEvent } from "../../../web/src/components/learn-ui/lesson/encouragement";
import { Character } from "../shared/Character";
import { useReducedLessonMotion } from "../shared/lesson-motion";
import { grow, Icon, Label, row, usePalette } from "../ui";
import { t } from "../i18n/translate";

const teacherHead = require("../../assets/ui/teacher-head.png");
const teacherBody = require("../../assets/ui/teacher-body.png");
const teacherWhisk = require("../../assets/ui/teacher-whisk.png");
const teacherBook = require("../../assets/ui/teacher-book.png");
const arrive = Easing.bezier(0.22, 1, 0.36, 1);

export function TeacherFeedback({ event, children, companion, role, animate = true, compact = false }: {
  event: EncouragementEvent; children?: ReactNode; companion?: LearningLanguage; role?: CharacterRole; animate?: boolean; compact?: boolean;
}) {
  const color = usePalette();
  const reduced = useReducedLessonMotion();
  const bubble = useAnimatedValue(1);
  const figure = useAnimatedValue(1);
  const check = useAnimatedValue(1);
  const whisk = useAnimatedValue(1);
  const book = useAnimatedValue(1);
  const copy = encouragementFor(event);
  const message = { tone: copy.tone, text: t(copy.text),
    title: copy.tone === "streak" ? t("{count} right in a row!", { count: event.streak ?? 0 }) : t(copy.title) };
  const missed = event.outcome === "incorrect" || event.outcome === "retry";
  const positive = !missed && event.outcome !== "ready";
  const streak = message.tone === "streak";
  const accent = missed ? color.error : positive ? color.success : color.line;
  const background = missed ? color.errorBg : positive ? color.dark ? "#23382a" : "#eaf3ec" : color.panel;
  const label = missed ? t("Not quite") : event.outcome === "recovered" ? t("Pair found") : event.outcome === "complete" ? t("Round complete") : t("Correct");
  const width = compact ? 44 : companion ? 64 : 54;
  const height = compact ? 54 : companion ? 78 : 66;

  useLayoutEffect(() => {
    const animateFeedback = animate && !reduced && (missed || positive);
    const values = [bubble, figure, check, whisk, book];
    values.forEach((value) => value.setValue(animateFeedback ? 0 : 1));
    if (!animateFeedback) return;
    const timing = (value: Animated.Value, duration: number, easing = arrive) => Animated.timing(value, { toValue: 1, duration, easing, useNativeDriver: true });
    const motion = Animated.parallel([
      timing(bubble, missed ? 420 : 330, missed ? Easing.out(Easing.ease) : arrive),
      timing(figure, missed ? 680 : streak ? 850 : 650, missed ? Easing.inOut(Easing.ease) : arrive),
      timing(check, 480), timing(whisk, 720, Easing.inOut(Easing.ease)), timing(book, 620, Easing.inOut(Easing.ease)),
    ]);
    motion.start();
    return () => motion.stop();
  }, [event.id, animate, reduced, missed, positive, streak, bubble, figure, check, whisk, book]);

  const nod = figure.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: ["0deg", "5deg", "-2deg", "0deg"] });
  const bodyRotation = positive ? figure.interpolate({ inputRange: [0, 0.3, 0.55, 0.75, 1], outputRange:
    streak ? ["0deg", "-7deg", "5deg", "-2deg", "0deg"] : ["0deg", "-4deg", "2deg", "0deg", "0deg"] }) : companion ? nod : "0deg";
  const bodyShift = positive ? figure.interpolate({ inputRange: [0, 0.3, 0.55, 0.75, 1], outputRange: streak ? [0, -10, -3, -5, 0] : [0, -7, -2, 0, 0] }) : 0;

  return <View accessibilityLiveRegion="polite" style={[row, { width: "100%", maxWidth: 640, gap: compact ? 8 : 12, paddingVertical: compact ? 0 : 4 }]}>
    <Animated.View accessible={false} style={{ width, height, justifyContent: "center", alignItems: "center", transformOrigin: "50% 92%",
      transform: [{ translateY: bodyShift }, { rotate: bodyRotation }] }}>
      {companion ? <Character language={companion} role={role} width={compact ? 40 : 56} /> : <>
        <Animated.Image accessible={false} source={teacherHead} style={[styles.layer, { tintColor: color.ink, transformOrigin: "65% 43%", transform: [{ rotate: missed ? nod : "0deg" }] }]} />
        <Image accessible={false} source={teacherBody} style={[styles.layer, { tintColor: color.ink }]} />
        <Animated.Image accessible={false} source={teacherWhisk} style={[styles.layer, { tintColor: color.ink, transformOrigin: "19% 58%", transform: [{ rotate: positive && event.outcome !== "recovered" ?
          whisk.interpolate({ inputRange: [0, 0.3, 0.65, 1], outputRange: ["0deg", "-9deg", "6deg", "0deg"] }) : "0deg" }] }]} />
        <Animated.Image accessible={false} source={teacherBook} style={[styles.layer, { transformOrigin: "71% 71%", transform: [{ scaleX: positive ?
          book.interpolate({ inputRange: [0, 0.4, 0.7, 1], outputRange: [1, 1.06, 0.98, 1] }) : 1 }] }]} />
      </>}
    </Animated.View>
    <Animated.View style={[grow, { borderWidth: 1.5, borderColor: accent, backgroundColor: background, borderRadius: 18, padding: compact ? 11 : 14,
      opacity: missed ? 1 : bubble, transformOrigin: "0% 65%", transform: [{ translateX: missed ?
        bubble.interpolate({ inputRange: [0, 0.2, 0.45, 0.7, 1], outputRange: [0, -4, 3, -2, 0] }) :
        bubble.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }, { scale: missed ? 1 : bubble.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) }] }]}>
      <View style={{ position: "absolute", top: "50%", left: -7, marginTop: -6, width: 12, height: 12, borderBottomWidth: 1,
        borderLeftWidth: 1, borderColor: accent, backgroundColor: background, transform: [{ rotate: "45deg" }] }} />
      {event.outcome !== "ready" && <View style={[row, { gap: 6, marginBottom: compact ? 2 : 6 }]}>
        <Animated.View style={{ opacity: missed ? 1 : check, transform: [{ scale: missed ? 1 : check.interpolate({ inputRange: [0, 0.65, 1], outputRange: [0.5, 1.18, 1] }) }] }}>
          <Icon name={missed ? "close" : "check"} size={16} tint={accent} />
        </Animated.View>
        <Label strong size={12} style={{ color: accent }}>{label}</Label>
      </View>}
      <Label strong size={15} style={{ color: event.outcome === "ready" ? color.ink : accent }}>{message.title}</Label>
      {!compact && <Label muted size={13} style={{ marginTop: 4, lineHeight: 20 }}>{message.text}</Label>}
      {!!children && <View style={{ gap: 3, marginTop: compact ? 4 : 9 }}>{children}</View>}
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({ layer: { ...StyleSheet.absoluteFill, width: "100%", height: "100%", resizeMode: "contain" } });
