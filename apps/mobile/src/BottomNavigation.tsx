import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon, Label, Press, usePalette, type IconName } from "./ui";

const destinations = [
  ["Home", "home"], ["Learn", "learn"], ["Review", "review"], ["Dictionary", "search"], ["Profile", "profile"],
] as const satisfies ReadonlyArray<readonly [string, IconName]>;

export type BottomTab = typeof destinations[number][0];

export function BottomNavigation({ active, onSelect, onLayout }: {
  active: BottomTab;
  onSelect: (tab: BottomTab) => void;
  onLayout: (event: LayoutChangeEvent) => void;
}) {
  const color = usePalette();
  const selectedInk = color.dark ? "#ecfff0" : "#173e2c";
  const selectedSurface = color.dark ? {
    backgroundColor: "rgba(135, 216, 166, 0.28)",
    borderColor: "rgba(191, 246, 210, 0.65)",
  } : {
    backgroundColor: "rgba(95, 165, 122, 0.34)",
    borderColor: "rgba(54, 118, 78, 0.55)",
  };
  const glass = color.dark ? {
    backgroundColor: "rgba(25, 38, 31, 0.78)",
    backgroundImage: "linear-gradient(180deg, rgba(220, 246, 231, 0.16), transparent 65%)",
    borderColor: "rgba(211, 238, 222, 0.27)",
  } : {
    backgroundColor: "rgba(245, 252, 247, 0.76)",
    backgroundImage: "linear-gradient(180deg, rgba(255, 255, 255, 0.7), transparent 65%)",
    borderColor: "rgba(95, 131, 108, 0.30)",
  };

  return <SafeAreaView edges={["bottom"]} style={styles.footer} onLayout={onLayout} pointerEvents="box-none">
    <View accessibilityRole="tablist" accessibilityLabel="Main navigation" style={[styles.tabs, glass]}>
      {destinations.map(([name, icon]) => {
        const selected = name === active;
        return <Press key={name} tab selected={selected} label={name} onPress={() => onSelect(name)}
          style={[styles.tab, selected && selectedSurface]}>
          <View style={styles.iconSlot}>
            <Icon name={icon} size={selected ? 23 : 20} tint={selected ? selectedInk : color.muted} />
          </View>
          <Label size={11} strong={selected} muted={!selected} style={[styles.label, selected && { color: selectedInk }]}>{name}</Label>
        </Press>;
      })}
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  footer: { position: "absolute", bottom: 0, left: 0, right: 0, alignItems: "center", paddingHorizontal: 12, paddingVertical: 8 },
  tabs: { width: "100%", maxWidth: 470, flexDirection: "row", alignItems: "stretch", gap: 2, borderRadius: 32, borderWidth: StyleSheet.hairlineWidth, padding: 4 },
  tab: { flex: 1, minWidth: 0, minHeight: 54, paddingHorizontal: 1, paddingVertical: 5, alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 27, borderWidth: 1, borderColor: "transparent" },
  iconSlot: { height: 25, justifyContent: "center" },
  label: { textAlign: "center", flexShrink: 1 },
});
