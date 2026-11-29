import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, useWindowDimensions, View } from "react-native";

/** The landing page's woven diamond lines, laid behind the native auth sheet. */
export function AuthWeave() {
  const { width, height } = useWindowDimensions();
  const [reducedMotion, setReducedMotion] = useState(true);
  const drift = useRef(new Animated.Value(0)).current;
  const columns = Math.ceil(width / 24) + 3;
  const rows = Math.ceil(height / 24) + 8;
  const horizontal = useMemo(() => Array.from({ length: columns }, (_, index) => index), [columns]);
  const vertical = useMemo(() => Array.from({ length: rows }, (_, index) => index), [rows]);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (mounted) setReducedMotion(value); });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReducedMotion);
    return () => { mounted = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (reducedMotion) { drift.setValue(0); return; }
    const motion = Animated.loop(Animated.timing(drift, { toValue: 1, duration: 10000, easing: Easing.linear, useNativeDriver: true }));
    motion.start();
    return () => motion.stop();
  }, [drift, reducedMotion]);
  const diamond = (index: number) => <View key={index} style={{ width: 9, height: 9, marginHorizontal: 7.5, marginVertical: 7.5,
    borderWidth: 1, borderColor: "#c7912e", transform: [{ rotate: "45deg" }] }} />;
  const across = drift.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] });
  const down = drift.interpolate({ inputRange: [0, 1], outputRange: [0, -24] });
  return <View pointerEvents="none" accessible={false} style={{ position: "absolute", top: 0, left: 0, right: 0, height: Math.max(height * 1.5, 1000), overflow: "hidden", opacity: .53 }}>
    {[100, 360, 620, 880].map((top, index) => <Animated.View key={`h${index}`} style={{ position: "absolute", top,
      left: index % 2 ? -12 : -28, flexDirection: "row", width: width + 72, transform: [{ translateX: across }] }}>
      {horizontal.map(diamond)}
    </Animated.View>)}
    {[44, Math.round(width / 2), width - 44].map((left, index) => <Animated.View key={`v${index}`} style={{ position: "absolute", top: -24,
      left, flexDirection: "column", transform: [{ translateY: down }] }}>
      {vertical.map(diamond)}
    </Animated.View>)}
    <View style={{ position: "absolute", top: 352, left: width / 2 - 7, width: 14, height: 14,
      borderWidth: 2, borderColor: "#c7912e", transform: [{ rotate: "45deg" }] }} />
  </View>;
}
