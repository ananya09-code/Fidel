import type { ReactNode } from "react";
import {
  ActivityIndicator, Image, Pressable, Text, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from "react-native";
import { fonts, isEthiopic, radius, space, type, usePalette } from "./theme";

const icons = {
  review: require("../assets/icons/review.png"),
  voices: require("../assets/icons/volume.png"),
  sentences: require("../assets/icons/learn.png"),
  inbox: require("../assets/icons/feedback.png"),
  settings: require("../assets/icons/settings.png"),
  play: require("../assets/icons/play.png"),
  pause: require("../assets/icons/pause.png"),
  check: require("../assets/icons/check.png"),
  close: require("../assets/icons/close.png"),
  chevron: require("../assets/icons/chevron.png"),
  back: require("../assets/icons/back.png"),
  lock: require("../assets/icons/lock.png"),
  alert: require("../assets/icons/alert.png"),
};
export type IconName = keyof typeof icons;

export function Icon({ name, size = 22, color, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const c = usePalette();
  return (
    <View style={[{ width: size, height: size }, style]} accessible={false}>
      <Image source={icons[name]} style={{ width: size, height: size, tintColor: color ?? c.ink }} />
    </View>
  );
}

type TextKind = keyof typeof type;
export function T({ kind = "body", color, style, children, numberOfLines, selectable }: {
  kind?: TextKind; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number; selectable?: boolean;
}) {
  const c = usePalette();
  return <Text selectable={selectable} numberOfLines={numberOfLines} style={[type[kind], { color: color ?? c.ink }, style]}>{children}</Text>;
}

/** A word in the language being reviewed, in the right script font. */
export function Word({ text, size = 17, color, numberOfLines, bold = true }: { text: string; size?: number; color?: string; numberOfLines?: number; bold?: boolean }) {
  const c = usePalette();
  const ethiopic = isEthiopic(text);
  return (
    <Text
      selectable
      numberOfLines={numberOfLines}
      style={{
        color: color ?? c.ink,
        fontSize: size,
        lineHeight: Math.round(size * (ethiopic ? 1.45 : 1.2)),
        fontFamily: ethiopic ? (bold ? fonts.ethiopicBold : fonts.ethiopic) : (bold ? fonts.semibold : fonts.regular),
        letterSpacing: ethiopic ? 0 : size >= 28 ? -0.6 : -0.2,
      }}
    >
      {text}
    </Text>
  );
}

type ButtonKind = "filled" | "tonal" | "outline" | "text" | "danger";
export function Button({ label, onPress, kind = "filled", icon, busy, disabled, style, accessibilityHint, compact }: {
  label: string; onPress: () => void; kind?: ButtonKind; icon?: IconName; busy?: boolean; disabled?: boolean;
  style?: StyleProp<ViewStyle>; accessibilityHint?: string; compact?: boolean;
}) {
  const c = usePalette();
  const off = Boolean(disabled || busy);
  const bg = kind === "filled" ? c.primary : kind === "tonal" ? c.primarySoft : kind === "danger" ? c.dangerSoft : "transparent";
  const fg = kind === "filled" ? c.onPrimary : kind === "tonal" ? c.onPrimarySoft : kind === "danger" ? c.danger : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy: Boolean(busy) }}
      accessibilityHint={accessibilityHint}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [{
        minHeight: compact ? 40 : 52,
        paddingHorizontal: compact ? 14 : 20,
        borderRadius: radius.pill,
        backgroundColor: bg,
        borderWidth: kind === "outline" ? 1 : 0,
        borderColor: c.line,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        opacity: off && !busy ? 0.4 : pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      }, style]}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : (
        <>
          {icon ? <Icon name={icon} size={compact ? 18 : 20} color={fg} /> : null}
          <Text numberOfLines={1} style={{ color: fg, fontFamily: fonts.semibold, fontSize: compact ? 14 : 15 }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, size = 44, tone = "plain", disabled, busy }: {
  icon: IconName; label: string; onPress: () => void; size?: number; tone?: "plain" | "soft" | "filled"; disabled?: boolean; busy?: boolean;
}) {
  const c = usePalette();
  const bg = tone === "filled" ? c.primary : tone === "soft" ? c.surfaceAlt : "transparent";
  const fg = tone === "filled" ? c.onPrimary : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled), busy: Boolean(busy) }}
      disabled={disabled || busy}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size, height: size, borderRadius: size / 2, backgroundColor: bg,
        alignItems: "center", justifyContent: "center", opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
      })}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : <Icon name={icon} size={Math.round(size * 0.45)} color={fg} />}
    </Pressable>
  );
}

/** Segmented control. Counts sit beside labels in a quieter weight. */
export function Segmented<V extends string>({ value, options, onChange, size = "md" }: {
  value: V; options: { value: V; label: string; count?: number }[]; onChange: (value: V) => void; size?: "sm" | "md";
}) {
  const c = usePalette();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: c.surfaceAlt, borderRadius: radius.pill, padding: 4, gap: 2 }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.count !== undefined ? `${option.label}, ${option.count}` : option.label}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1, minHeight: size === "sm" ? 34 : 40, borderRadius: radius.pill, paddingHorizontal: 6,
              alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 5,
              backgroundColor: selected ? c.raised : "transparent",
              boxShadow: selected ? "0 1px 3px rgba(0,0,0,0.10)" : undefined,
            }}
          >
            <Text numberOfLines={1} style={{ fontFamily: selected ? fonts.semibold : fonts.medium, fontSize: size === "sm" ? 13 : 14, color: selected ? c.ink : c.muted }}>
              {option.label}
            </Text>
            {option.count !== undefined ? (
              <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: c.muted, fontVariant: ["tabular-nums"] }}>{option.count}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function SectionLabel({ children, action }: { children: string; action?: ReactNode }) {
  const c = usePalette();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.xs, minHeight: 28 }}>
      <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: c.muted }}>{children}</Text>
      {action}
    </View>
  );
}

/** A grouped surface for list rows and settings, like a native inset group. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = usePalette();
  return <View style={[{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: "continuous", overflow: "hidden" }, style]}>{children}</View>;
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const c = usePalette();
  return <View style={{ height: 1, backgroundColor: c.line, marginLeft: inset }} />;
}

export function Banner({ kind, text, onClose }: { kind: "ok" | "error"; text: string; onClose?: () => void }) {
  const c = usePalette();
  const fg = kind === "ok" ? c.success : c.danger;
  return (
    <Pressable
      onPress={onClose}
      accessibilityRole={onClose ? "button" : undefined}
      accessibilityHint={onClose ? "Dismisses this message" : undefined}
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: kind === "ok" ? c.successSoft : c.dangerSoft }}
    >
      <Icon name={kind === "ok" ? "check" : "alert"} size={18} color={fg} />
      <Text selectable style={{ flex: 1, color: fg, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 }}>{text}</Text>
      {onClose ? <Icon name="close" size={16} color={fg} /> : null}
    </Pressable>
  );
}

export function Progress({ value, tone = "accent", height = 6 }: { value: number; tone?: "accent" | "primary"; height?: number }) {
  const c = usePalette();
  const pct = Math.max(0, Math.min(100, value * 100));
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }} style={{ height, borderRadius: height, backgroundColor: c.sunken, overflow: "hidden" }}>
      <View style={{ width: `${pct}%`, height: "100%", borderRadius: height, backgroundColor: tone === "accent" ? c.accent : c.primary }} />
    </View>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  const c = usePalette();
  return (
    <View style={{ alignItems: "center", paddingVertical: 56, paddingHorizontal: space.xl, gap: 8 }}>
      <T kind="headline" style={{ textAlign: "center" }}>{title}</T>
      {body ? <T kind="body" style={{ textAlign: "center" }} color={c.muted}>{body}</T> : null}
      {action ? <View style={{ marginTop: 12 }}>{action}</View> : null}
    </View>
  );
}

export function Loading() {
  const c = usePalette();
  return <ActivityIndicator color={c.muted} style={{ paddingVertical: 48 }} />;
}

export function StatusDot({ status }: { status: string }) {
  const c = usePalette();
  const color = status === "approved" ? c.success : status === "pending" ? c.accent : c.danger;
  return <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />;
}

export function formatSeconds(value: number) {
  return `${value.toFixed(2)}s`;
}
