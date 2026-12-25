import { useEffect, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, Text, View, useAnimatedValue, useWindowDimensions } from "react-native";
import { useReducedLessonMotion } from "../shared/lesson-motion";
import { Button, grow, Icon, Label, palettes, Press, row, Teacher, Theme } from "../ui";
import { msg, t } from "../i18n/translate";
import { LanguageSwitch } from "../shared/LanguageSwitch";

// Same woven cross pattern as the sign-in art.
const weave = require("../../assets/ui/auth-portraits/weave.png");
const noelBody = require("../../assets/ui/noel-scene-body.png");
const noelArm = require("../../assets/ui/noel-scene-arm.png");
const noelEyes = require("../../assets/ui/noel-scene-eyes.png");
const noelBook = require("../../assets/ui/noel-scene-book.png");
const settle = Easing.bezier(0.22, 1, 0.36, 1);
const sceneInk = "#173b30";
const sceneColors = ["#a8d1a0", "#a8d1a0", "#9acfc0", "#f3bb97", "#efc36b", "#a8c7af", "#eec46e"];
const storyLines = ["", msg("Start with a hello."), msg("Start from where you are."), msg("Keep your reason close."), msg("A few words, every day."), msg("Make this place yours."), msg("Let’s begin.")];

export function NoelFigure({ size, entry, idle, shadow }: { size: number; entry: Animated.Value; idle: Animated.Value; shadow?: string }) {
  return <View style={{ width: size, height: size * 0.96 }}>
    <View style={[styles.shadow, shadow ? { backgroundColor: shadow } : null]} />
    <Animated.View accessible={false} style={[StyleSheet.absoluteFill, {
      opacity: entry.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
      transform: [
        { translateY: Animated.add(idle.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }),
          entry.interpolate({ inputRange: [0, 1], outputRange: [12, 0] })) },
        { scale: entry.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
      ],
    }]}>
        <Animated.Image source={noelArm} style={[styles.layer, { transformOrigin: "74% 57%", transform: [{
          rotate: idle.interpolate({ inputRange: [0, 0.53, 0.68, 0.79, 1], outputRange: ["0deg", "0deg", "-15deg", "6deg", "0deg"] }),
        }] }]} />
        <Animated.Image source={noelBody} style={styles.layer} />
        <Animated.Image source={noelEyes} style={[styles.layer, { transformOrigin: "50% 40%", transform: [{
          scaleY: idle.interpolate({ inputRange: [0, 0.39, 0.44, 0.49, 1], outputRange: [1, 1, 0.12, 1, 1] }),
        }] }]} />
        <Animated.Image source={noelBook} style={[styles.layer, { transformOrigin: "50% 70%", transform: [{
          scaleX: idle.interpolate({ inputRange: [0, 0.62, 0.8, 1], outputRange: [1, 1, 0.9, 1] }),
        }] }]} />
    </Animated.View>
  </View>;
}

export function NoelScene({ scene, speech, welcome, paused, onToggle }: {
  scene: number; speech?: string; paused: boolean; onToggle: () => void;
  welcome?: { onBegin: () => void; exit?: ReactNode; preview?: boolean };
}) {
  const { width, fontScale } = useWindowDimensions();
  const reduced = useReducedLessonMotion();
  const idle = useAnimatedValue(0);
  const entry = useAnimatedValue(1);
  const reaction = useAnimatedValue(1);
  const moving = !reduced && !paused;

  useEffect(() => {
    idle.setValue(0);
    if (!moving) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(idle, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
      Animated.timing(idle, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [idle, moving]);

  useEffect(() => {
    entry.setValue(moving ? 0 : 1);
    if (!moving) return;
    const animation = Animated.timing(entry, { toValue: 1, duration: 560, easing: settle, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [scene, entry, moving]);

  useEffect(() => {
    reaction.setValue(moving ? 0 : 1);
    if (!moving) return;
    const animation = Animated.timing(reaction, { toValue: 1, duration: 360, easing: settle, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [speech, reaction, moving]);

  const size = welcome ? Math.min(218, width * 0.59) : Math.min(fontScale > 1.35 ? 116 : 154, width * 0.38);
  const guide = <NoelFigure size={size} entry={entry} idle={idle} />;

  return <View style={[welcome ? styles.welcome : styles.scene, { backgroundColor: sceneColors[scene] }]}>
    <Animated.Image source={weave} accessible={false} resizeMode="repeat" style={[styles.weave, {
      transform: [
        { translateX: idle.interpolate({ inputRange: [0, 1], outputRange: [-10, 12] }) },
        { translateY: idle.interpolate({ inputRange: [0, 1], outputRange: [-6, 6] }) },
      ],
    }]} />
    <View style={[row, styles.top]}>
      {welcome ? <Theme.Provider value={palettes.light}><View style={[row, grow]}><Teacher size={33} /><Label strong size={23} style={styles.ink}>Fidel<Label size={23} strong style={styles.dot}>.</Label></Label></View></Theme.Provider> :
        <><Label strong size={12} style={[grow, styles.ink]}>{t("Noel, your guide")}</Label>
          <Label strong size={12} style={styles.ink}>{String(Math.min(scene, 5)).padStart(2, "0")} / 05</Label></>}
      {!reduced && <Press label={paused ? t("Play Noel’s animation") : t("Pause Noel’s animation")} onPress={onToggle} style={styles.motionButton}>
        <View style={styles.motionCircle}><Icon name={paused ? "play" : "pause"} size={15} tint={sceneInk} /></View>
      </Press>}
    </View>
    {welcome ? <Theme.Provider value={palettes.light}>
      <View style={styles.welcomeCenter}>
        {guide}
        <Text accessibilityRole="header" style={[styles.serif, styles.welcomeTitle]}>{t("Hi, I’m Noel.")}</Text>
        <Label style={[styles.ink, styles.welcomeCopy]}>{t("Tell me a little about yourself. We’ll find the right words to start with.")}</Label>
        <Button primary title={t("Let’s begin")} icon="arrow" onPress={welcome.onBegin} style={styles.begin} />
      </View>
      <View style={styles.welcomeFoot}>
        <Label strong size={12} style={styles.ink}>{t("A word at a time, together.")}</Label>
        {welcome.preview && <Label size={11} style={styles.ink}>Design preview</Label>}
        <LanguageSwitch />
        {welcome.exit}
      </View>
    </Theme.Provider> : <>
      <Animated.View accessibilityLiveRegion="polite" style={[styles.bubble, {
        opacity: reaction, transform: [{ translateY: reaction.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
      }]}>
        <Label size={13} style={[styles.ink, styles.center]}>{speech}</Label>
      </Animated.View>
      <View style={[row, styles.story]}>
        <Text style={[grow, styles.serif, styles.storyTitle]}>{t(storyLines[scene])}</Text>
        {guide}
      </View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  scene: { overflow: "hidden", borderRadius: 16, paddingTop: 7, paddingHorizontal: 16, minHeight: 232 },
  weave: { position: "absolute", top: -24, bottom: -24, left: -24, right: -24, opacity: 0.9 },
  ink: { color: sceneInk },
  dot: { color: "#9d5b19" },
  top: { minHeight: 44, gap: 5 },
  motionButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 },
  motionCircle: { width: 31, height: 31, borderRadius: 16, borderWidth: 1, borderColor: sceneInk, alignItems: "center", justifyContent: "center" },
  welcome: { flexGrow: 1, overflow: "hidden", paddingHorizontal: 22, paddingTop: 16, paddingBottom: 10 },
  welcomeCenter: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingVertical: 24 },
  welcomeTitle: { fontSize: 36, marginTop: 10, textAlign: "center" },
  welcomeCopy: { maxWidth: 345, textAlign: "center", marginTop: 12, marginBottom: 22 },
  begin: { minWidth: 194, minHeight: 50, backgroundColor: sceneInk, borderColor: sceneInk },
  welcomeFoot: { alignItems: "center", gap: 2 },
  story: { flexGrow: 1, alignItems: "flex-end", gap: 4 },
  serif: { fontFamily: "Merriweather", color: sceneInk, letterSpacing: -0.6 },
  storyTitle: { fontSize: 18, lineHeight: 23, marginBottom: 16 },
  center: { textAlign: "center" },
  layer: { ...StyleSheet.absoluteFill, width: "100%", height: "100%", resizeMode: "contain" },
  shadow: { position: "absolute", bottom: "5%", left: "25%", right: "25%", height: "7%", borderRadius: 50, backgroundColor: "#fff8e8ba" },
  bubble: { alignSelf: "flex-start", maxWidth: "65%", marginTop: 14, marginBottom: -4, backgroundColor: "#fff9e9", borderRadius: 14, borderBottomLeftRadius: 4, paddingHorizontal: 12, paddingVertical: 8 },
});
