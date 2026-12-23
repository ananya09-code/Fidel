import { useEffect } from "react";
import { Animated, Easing, Image, StyleSheet, useAnimatedValue, View } from "react-native";
import { useReducedLessonMotion } from "../shared/lesson-motion";
import { NoelFigure } from "../startup/NoelScene";

const weave = require("../../assets/ui/auth-portraits/weave.png");
const envelopeBack = require("../../assets/ui/code-envelope-back.png");
const envelopeFront = require("../../assets/ui/code-envelope-front.png");

/** Noel in the envelope that brought the code. He climbs a little higher with every digit, and the envelope shakes at a wrong code. */
export function CodeEnvelope({ progress, failed, height }: { progress: number; failed: boolean; height: number }) {
  const reduced = useReducedLessonMotion();
  const idle = useAnimatedValue(0);
  const entry = useAnimatedValue(1);
  const climb = useAnimatedValue(progress);
  const shake = useAnimatedValue(0);
  const envelope = { width: height * 1.14, height: height * 1.14 * 150 / 220 };
  const noel = height * 0.86;

  useEffect(() => {
    idle.setValue(0);
    if (reduced) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(idle, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
      Animated.timing(idle, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [idle, reduced]);

  useEffect(() => {
    if (reduced) { climb.setValue(progress); return; }
    const animation = Animated.spring(climb, { toValue: progress, speed: 16, bounciness: 9, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [climb, progress, reduced]);

  useEffect(() => {
    shake.setValue(0);
    if (!failed || reduced) return;
    const animation = Animated.timing(shake, { toValue: 1, duration: 420, easing: Easing.linear, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [failed, reduced, shake]);

  return <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
    pointerEvents="none" style={[styles.scene, { height }]}>
    <Image source={weave} resizeMode="repeat" style={styles.weave} />
    <Animated.View style={[styles.letter, envelope, { bottom: -height * 0.09, transform: [{
      translateX: shake.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -8, 8, -5, 5, 0] }),
    }] }]}>
      <Image source={envelopeBack} style={styles.layer} />
      <Animated.View style={{ position: "absolute", left: (envelope.width - noel) / 2, bottom: 0, transform: [{
        translateY: climb.interpolate({ inputRange: [0, 1], outputRange: [height * 0.12, -height * 0.16] }),
      }] }}>
        <NoelFigure size={noel} entry={entry} idle={idle} shadow="transparent" />
      </Animated.View>
      <Image source={envelopeFront} style={styles.layer} />
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  scene: { overflow: "hidden", borderRadius: 22, backgroundColor: "#a8d1a0", alignItems: "center" },
  weave: { ...StyleSheet.absoluteFill, width: "100%", height: "100%", opacity: 0.9 },
  letter: { position: "absolute" },
  layer: { ...StyleSheet.absoluteFill, width: "100%", height: "100%", resizeMode: "contain" },
});
