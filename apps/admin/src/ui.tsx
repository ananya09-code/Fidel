import { createContext, useContext, type ReactNode } from "react";
import {
  ActivityIndicator, Pressable, StyleSheet, Text, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from "react-native";

// Same palette as the Fidel learner app, so both feel like one product.
export const palettes = {
  light: { paper: "#f8faf7", panel: "#ffffff", ink: "#193b31", muted: "#53645c", line: "#dce3dc", tint: "#eff3ed", gold: "#e9a033", goldInk: "#25372c", action: "#203e33", actionInk: "#ffffff", success: "#275f43", successBg: "#e5f1e8", error: "#923b30", errorBg: "#fbefec" },
  dark: { paper: "#171c19", panel: "#252e27", ink: "#e7ede6", muted: "#b0bcb2", line: "#414b43", tint: "#222924", gold: "#e9a033", goldInk: "#25372c", action: "#e7ede6", actionInk: "#17241b", success: "#b4d8c0", successBg: "#24362b", error: "#f1beb4", errorBg: "#392a27" },
};
export type Palette = typeof palettes.light;

export const Theme = createContext<Palette>(palettes.light);
export const usePalette = () => useContext(Theme);

export const fonts = { body: "Manrope", bold: "ManropeBold", ethiopic: "Ethiopic" };

export function Label({ children, style, muted, bold, size = 15 }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; bold?: boolean; size?: number }) {
  const c = usePalette();
  return <Text style={[{ color: muted ? c.muted : c.ink, fontFamily: bold ? fonts.bold : fonts.body, fontSize: size }, style]}>{children}</Text>;
}

type ButtonKind = "primary" | "secondary" | "danger";

export function Button({ label, onPress, kind = "secondary", busy, disabled, style, accessibilityHint }: {
  label: string; onPress: () => void; kind?: ButtonKind; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityHint?: string;
}) {
  const c = usePalette();
  const off = disabled || busy;
  const bg = kind === "primary" ? c.action : kind === "danger" ? c.errorBg : c.panel;
  const fg = kind === "primary" ? c.actionInk : kind === "danger" ? c.error : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      accessibilityHint={accessibilityHint}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, borderColor: kind === "secondary" ? c.line : bg, opacity: off ? 0.5 : pressed ? 0.8 : 1 }, style]}
    >
      {busy ? <ActivityIndicator color={fg} size="small" /> : <Text style={{ color: fg, fontFamily: fonts.bold, fontSize: 15 }}>{label}</Text>}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? c.action : c.panel, borderColor: selected ? c.action : c.line }]}
    >
      <Text style={{ color: selected ? c.actionInk : c.ink, fontFamily: selected ? fonts.bold : fonts.body, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = usePalette();
  return <View style={[styles.card, { backgroundColor: c.panel, borderColor: c.line }, style]}>{children}</View>;
}

export function Notice({ kind, text, onClose }: { kind: "ok" | "error"; text: string; onClose?: () => void }) {
  const c = usePalette();
  return (
    <Pressable
      onPress={onClose}
      accessibilityRole={onClose ? "button" : undefined}
      accessibilityHint={onClose ? "Dismisses this message" : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: kind === "ok" ? c.successBg : c.errorBg }]}
    >
      <Text style={{ color: kind === "ok" ? c.success : c.error, fontFamily: fonts.body, fontSize: 14, flex: 1 }}>{text}</Text>
      {onClose ? <Text style={{ color: kind === "ok" ? c.success : c.error, fontFamily: fonts.bold, fontSize: 14 }}>×</Text> : null}
    </Pressable>
  );
}

export function Stat({ label, value }: { label: string; value: number | string }) {
  const c = usePalette();
  return (
    <View style={[styles.stat, { backgroundColor: c.tint }]}>
      <Text style={{ color: c.ink, fontFamily: fonts.bold, fontSize: 20 }}>{value}</Text>
      <Text style={{ color: c.muted, fontFamily: fonts.body, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  button: { minHeight: 46, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  notice: { flexDirection: "row", gap: 10, alignItems: "center", borderRadius: 12, padding: 12 },
  stat: { flex: 1, borderRadius: 12, padding: 10, gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
