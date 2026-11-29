import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Image, View, useWindowDimensions } from "react-native";
import { Button, Icon, Label, Press, Teacher } from "./ui";

const noel = [
  require("../assets/noel/noel-0.png"), require("../assets/noel/noel-1.png"),
  require("../assets/noel/noel-2.png"), require("../assets/noel/noel-3.png"),
  require("../assets/noel/noel-4.png"), require("../assets/noel/noel-5.png"),
] as const;
const wave = [
  require("../assets/noel/noel-0-wave.png"), require("../assets/noel/noel-1-wave.png"),
  require("../assets/noel/noel-2-wave.png"), require("../assets/noel/noel-3-wave.png"),
  require("../assets/noel/noel-4-wave.png"), require("../assets/noel/noel-5-wave.png"),
] as const;
const blink = [
  require("../assets/noel/noel-0-blink.png"), require("../assets/noel/noel-1-blink.png"),
  require("../assets/noel/noel-2-blink.png"), require("../assets/noel/noel-3-blink.png"),
  require("../assets/noel/noel-4-blink.png"), require("../assets/noel/noel-5-blink.png"),
] as const;
const stages = ["#a8d1a0", "#9acfc0", "#f3bb97", "#efc36b", "#a8c7af", "#eec46e"];
const lines = ["Start with a hello.", "Start from where you are.", "Keep your reason close.", "A few words, every day.", "Make this place yours.", "Let's begin."];

/** The latest web Noel illustration, rasterized from its SVG, with restrained native motion. */
export function NoelScene({ step, note, welcome = false, onBegin }: { step: number; note?: string; welcome?: boolean; onBegin?: () => void }) {
  const { height } = useWindowDimensions();
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [frame, setFrame] = useState(0);
  const float = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (paused || reduceMotion) { float.stopAnimation(); drift.stopAnimation(); return; }
    const bob = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 1500, useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 1700, useNativeDriver: true }),
    ]));
    const weave = Animated.loop(Animated.sequence([
      Animated.timing(drift, { toValue: 1, duration: 9000, useNativeDriver: true }),
      Animated.timing(drift, { toValue: 0, duration: 9000, useNativeDriver: true }),
    ]));
    bob.start(); weave.start();
    return () => { bob.stop(); weave.stop(); };
  }, [paused, reduceMotion, float, drift]);
  useEffect(() => {
    if (paused || reduceMotion) { setFrame(0); return; }
    const timer = setInterval(() => setFrame((current) => (current + 1) % 16), 200);
    return () => clearInterval(timer);
  }, [paused, reduceMotion]);
  const ink = "#173b30";
  const expression = Math.min(step, 5);
  const frameImage = frame === 7 ? blink[expression] : frame === 10 || frame === 11 ? wave[expression] : noel[expression];
  const image = <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }}>
    <Image source={frameImage} resizeMode="contain" style={{ width: welcome ? 225 : 154, height: welcome ? 223 : 153 }} />
  </Animated.View>;
  const ground = <Animated.View pointerEvents="none" style={{ position: "absolute", top: -18, left: -45, right: -45, bottom: -18,
    opacity: 0.15, overflow: "hidden", transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-12, 12] }) }] }}>
    {Array.from({ length: welcome ? 23 : 8 }, (_, row) => <View key={row} style={{ flexDirection: "row", gap: 22, marginLeft: row % 2 ? 18 : 0, marginBottom: 18 }}>
      {Array.from({ length: 22 }, (_, column) => <View key={column} style={{ width: 11, height: 11, borderWidth: 1, borderColor: ink, transform: [{ rotate: "45deg" }] }} />)}
    </View>)}
  </Animated.View>;
  if (welcome) return <View style={{ backgroundColor: stages[0], flexGrow: 1, minHeight: Math.max(580, height - 32), padding: 24, overflow: "hidden", justifyContent: "space-between" }}>
    {ground}
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Teacher size={31} /><Label strong size={23} style={{ color: ink }}>Fidel<Label strong style={{ color: "#d88923" }}>.</Label></Label></View>
      <Press label={paused ? "Play Noel's animation" : "Pause Noel's animation"} onPress={() => setPaused(!paused)} style={{ width: 34, height: 34, borderRadius: 18, borderWidth: 1, borderColor: ink, alignItems: "center", justifyContent: "center" }}><Icon name={paused ? "play" : "pause"} size={15} tint={ink} /></Press>
    </View>
    <View style={{ alignItems: "center", gap: 10 }}>{image}
      <Label strong size={35} style={{ color: ink, fontFamily: "AuthSerif", letterSpacing: -1.4, textAlign: "center" }}>Hi, I'm Noel.</Label>
      <Label size={15} style={{ color: ink, textAlign: "center", maxWidth: 330 }}>Tell me a little about yourself. We'll find the right words to start with.</Label>
      {onBegin && <Button title="Let's begin" primary icon="arrow" onPress={onBegin} style={{ marginTop: 14, minWidth: 195, minHeight: 52, backgroundColor: ink, borderColor: ink }} />}
    </View>
    <Label strong size={12} style={{ color: ink, textAlign: "center" }}>A word at a time, together.</Label>
  </View>;
  return <View style={{ margin: 8, marginBottom: 0, height: 235, borderRadius: 16, backgroundColor: stages[Math.min(step, 5)], overflow: "hidden", padding: 15 }}>
    {ground}
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", zIndex: 2 }}>
      <Label strong size={12} style={{ color: ink }}>Noel, your guide</Label>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}><Label strong size={12} style={{ color: ink }}>{String(Math.min(step + 1, 5)).padStart(2, "0")} / 05</Label>
        <Press label={paused ? "Play Noel's animation" : "Pause Noel's animation"} onPress={() => setPaused(!paused)} style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: ink, alignItems: "center", justifyContent: "center" }}><Icon name={paused ? "play" : "pause"} size={13} tint={ink} /></Press></View>
    </View>
    <View style={{ position: "absolute", right: 3, bottom: -12 }}>{image}</View>
    <View style={{ position: "absolute", left: 15, top: 72, maxWidth: 177, borderRadius: 13, borderBottomLeftRadius: 4, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: "#fff9e9", zIndex: 2 }}>
      <Label size={12} style={{ color: ink, textAlign: "center" }}>{note}</Label>
    </View>
    <View style={{ position: "absolute", left: 16, bottom: 17, maxWidth: "55%", zIndex: 2 }}>
      <Label strong size={19} style={{ color: ink, fontFamily: "AuthSerif", lineHeight: 22, letterSpacing: -0.5 }}>{lines[Math.min(step, 5)]}</Label>
    </View>
  </View>;
}
