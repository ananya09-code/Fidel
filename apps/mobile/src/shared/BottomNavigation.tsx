import { useEffect, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon, Label, Press, usePalette, type IconName } from "../ui";
import { msg, t } from "../i18n/translate";

// [destination, icon, short label shown under the icon]
const destinations = [
  ["Home", "home", msg("Home")], ["Learn", "learn", msg("Learn")], ["Review", "review", msg("Review")],
  ["Dictionary", "search", msg("Words")], ["Profile", "profile", msg("Me")],
] as const satisfies ReadonlyArray<readonly [string, IconName, string]>;

export type BottomTab = typeof destinations[number][0];

/** Where each tab sits on screen, so the tour can spotlight it. */
export type TabRect = { x: number; y: number; width: number; height: number };
const tabRects = new Map<BottomTab, TabRect>();
const rectListeners = new Set<() => void>();
export const getTabRect = (tab: BottomTab) => tabRects.get(tab);
export function onTabRects(listener: () => void) { rectListeners.add(listener); return () => { rectListeners.delete(listener); }; }

const pillWidth = 54;
const pillHeight = 32;

/** A docked tab bar on a solid surface. A gold pill slides to the selected tab, and the icon gives a small lift. */
export function BottomNavigation({ active, onSelect, onLayout }: {
  active: BottomTab;
  onSelect: (tab: BottomTab) => void;
  onLayout: (event: LayoutChangeEvent) => void;
}) {
  const color = usePalette();
  const index = destinations.findIndex(([name]) => name === active);
  const [width, setWidth] = useState(0);
  const [reduced, setReduced] = useState(true);
  const position = useRef(new Animated.Value(index)).current;
  const placed = useRef(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (mounted) setReduced(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => { mounted = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!width) return;
    if (reduced || !placed.current) { position.setValue(index); placed.current = true; return; }
    const motion = Animated.spring(position, { toValue: index, useNativeDriver: true, damping: 18, stiffness: 210, mass: 0.8 });
    motion.start();
    return () => motion.stop();
  }, [index, position, reduced, width]);

  const tabWidth = width / destinations.length;
  const left = position.interpolate({
    inputRange: destinations.map((_, at) => at),
    outputRange: destinations.map((_, at) => at * tabWidth + (tabWidth - pillWidth) / 2),
  });

  return <SafeAreaView edges={["bottom"]} onLayout={onLayout}
    style={[styles.footer, { backgroundColor: color.panel, borderColor: color.line }]}>
    <View accessibilityRole="tablist" accessibilityLabel={t("Main navigation")} style={styles.tabs}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width - 12)}>
      {width > 0 && <Animated.View pointerEvents="none" style={[styles.pill, { backgroundColor: color.gold, transform: [{ translateX: left }] }]} />}
      {destinations.map(([name, icon, title], at) => <Tab key={name} name={name} icon={icon} title={title} selected={at === index}
        reduced={reduced} onPress={() => onSelect(name)} />)}
    </View>
  </SafeAreaView>;
}

function Tab({ name, icon, title, selected, reduced, onPress }: { name: BottomTab; icon: IconName; title: string; selected: boolean; reduced: boolean; onPress: () => void }) {
  const color = usePalette();
  const lift = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const box = useRef<ComponentRef<typeof View>>(null);
  const measure = () => box.current?.measureInWindow((x: number, y: number, width: number, height: number) => {
    if (!width) return;
    tabRects.set(name, { x, y, width, height });
    rectListeners.forEach((listener) => listener());
  });
  useEffect(() => {
    if (reduced) { lift.setValue(selected ? 1 : 0); return; }
    const motion = Animated.timing(lift, { toValue: selected ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    motion.start();
    return () => motion.stop();
  }, [lift, reduced, selected]);
  return <View ref={box} onLayout={measure} style={styles.tabBox}><Press tab selected={selected} label={t(title)} onPress={onPress} style={styles.tab}>
    <Animated.View style={[styles.iconSlot, { transform: [{ scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }]}>
      <Icon name={icon} size={21} tint={selected ? color.goldInk : color.muted} />
    </Animated.View>
    <Label size={12} strong={selected} muted={!selected} style={styles.label}>{t(title)}</Label>
  </Press></View>;
}

const styles = StyleSheet.create({
  footer: { position: "absolute", bottom: 0, left: 0, right: 0, borderTopWidth: StyleSheet.hairlineWidth },
  tabs: { width: "100%", maxWidth: 560, alignSelf: "center", flexDirection: "row", paddingHorizontal: 6, paddingTop: 7, paddingBottom: 5 },
  pill: { position: "absolute", top: 7, left: 6, width: pillWidth, height: pillHeight, borderRadius: pillHeight / 2 },
  tabBox: { flex: 1, minWidth: 0 },
  tab: { flex: 1, minWidth: 0, minHeight: 56, alignItems: "center", justifyContent: "flex-start", gap: 3 },
  iconSlot: { width: pillWidth, height: pillHeight, alignItems: "center", justifyContent: "center" },
  label: { textAlign: "center" },
});
