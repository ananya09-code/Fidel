import { useEffect, useState } from "react";
import { Animated, Easing, Modal, ScrollView, Share, StyleSheet, View, useAnimatedValue, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";
import type { DashboardSummary } from "@/lib/api/dashboard";
import { languageLabel, type LearningLanguage } from "@/lib/languages";
import { studyWeek } from "@/lib/weekly-streak";
import { useReducedLessonMotion } from "../shared/lesson-motion";
import { NoelFigure } from "../startup/NoelScene";
import { celebrationKey, celebrationMilestone, milestoneCopy, milestoneTrack, shareText, type StreakMilestone } from "./streak-celebration";
import { Button, IconButton, Label, Press, row, usePalette, Text } from "../ui";
import { studyDayLabel } from "../i18n/labels";
import { t } from "../i18n/translate";

const seen = new Set<string>();

export function HomeCelebration({ data, userId, language }: {
  data: DashboardSummary; userId: string; language: LearningLanguage;
}) {
  const milestone = celebrationMilestone(data.streak_days, data.weekly_activity);
  const today = data.weekly_activity.at(-1)?.date;
  const key = milestone && today ? celebrationKey(userId, milestone, today) : undefined;
  const [open, setOpen] = useState<string>();

  useEffect(() => {
    if (!key || seen.has(key)) return;
    let cancelled = false;
    void SecureStore.getItemAsync(key).catch(() => null).then((saved) => {
      if (saved || cancelled || seen.has(key)) return;
      seen.add(key);
      setOpen(key);
      void SecureStore.setItemAsync(key, "1").catch(() => undefined);
    });
    return () => { cancelled = true; };
  }, [key]);

  return milestone && key && open === key ? <StreakCelebration milestone={milestone} language={language}
    activity={data.weekly_activity} onClose={() => setOpen(undefined)} /> : null;
}

type Props = {
  milestone: StreakMilestone; language: LearningLanguage; activity: DashboardSummary["weekly_activity"];
  onClose: () => void; onPreview?: (days: StreakMilestone) => void;
};

export function StreakCelebration(props: Props) {
  const color = usePalette();
  return <Modal visible onRequestClose={props.onClose} presentationStyle="fullScreen">
    <SafeAreaView style={{ flex: 1, backgroundColor: color.paper }}>
      <CelebrationContent key={props.milestone} {...props} />
    </SafeAreaView>
  </Modal>;
}

export function CelebrationContent({ milestone, activity, language, onClose, onPreview }: Props) {
  const color = usePalette();
  const { width, height } = useWindowDimensions();
  const compact = height < 730;
  const size = Math.min(width - 36, compact ? 236 : 330);
  const copy = milestoneCopy[milestone];
  const track = milestoneTrack(milestone);
  const week = studyWeek(activity);
  const name = t(languageLabel(language));
  const reduced = useReducedLessonMotion();
  const entrance = useAnimatedValue(1);
  const wave = useAnimatedValue(0);
  const badge = useAnimatedValue(1);
  const trail = useAnimatedValue(1);
  const [replay, setReplay] = useState(0);
  const [count, setCount] = useState<number>(milestone);
  const [shareError, setShareError] = useState(false);
  const final = milestone === 100;
  const ink = final ? color.gold : "#193b31";

  useEffect(() => {
    if (reduced) {
      badge.setValue(1); trail.setValue(1); entrance.setValue(1); wave.setValue(0); setCount(milestone);
      return;
    }
    badge.setValue(0); trail.setValue(0); entrance.setValue(0); wave.setValue(0); setCount(0);
    const counter = new Animated.Value(0);
    const listener = counter.addListener(({ value }) => setCount(Math.round(value)));
    const animation = Animated.parallel([
      Animated.spring(badge, { toValue: 1, speed: 16, bounciness: 5, useNativeDriver: true }),
      Animated.timing(trail, { toValue: 1, delay: 650, duration: 820, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(counter, { toValue: milestone, duration: milestone >= 30 ? 950 : 680, delay: 150,
        easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.timing(entrance, { toValue: 1, delay: 160, duration: 580, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(wave, { toValue: 1, delay: 340, duration: 1750, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]);
    animation.start();
    return () => { counter.removeListener(listener); animation.stop(); };
  }, [milestone, reduced, badge, entrance, wave, trail, replay]);

  async function share() {
    setShareError(false);
    try { await Share.share({ message: shareText(milestone, name) }); }
    catch { setShareError(true); }
  }

  const diamond = { width: size * 0.4, height: size * 0.4, borderRadius: size * 0.085 };
  const studied = week.filter((day) => day.state === "studied").length;
  // Small gold diamonds that pop out around the medal, one after another.
  const sparkles = [
    { left: "4%", top: "10%", size: 9 }, { left: "47%", top: "4%", size: 7 },
    { left: "2%", top: "70%", size: 6 }, { left: "51%", top: "60%", size: 8 },
  ] as const;
  return <>
    <View style={[row, styles.weave]} accessible={false}>
      {Array.from({ length: Math.ceil(width / 16) }, (_, index) =>
        <View key={index} style={[styles.stitch, { borderColor: color.gold }]} />)}
    </View>
    <View style={[row, { paddingHorizontal: 12, justifyContent: "space-between" }]}>
      <Label size={12} muted>{onPreview ? "Sample streak · design preview" : ""}</Label>
      <IconButton name="close" label={t("Close celebration")} onPress={onClose} />
    </View>
    <ScrollView contentContainerStyle={[styles.content, { gap: compact ? 10 : 18 }]}>
      <Press label={reduced ? t("Noel and your streak medal") : t("Replay Noel’s celebration")} disabled={reduced} dimDisabled={false}
        onPress={() => setReplay((value) => value + 1)} style={{ width: size, height: size * 0.6 }}>
        {sparkles.map((spot, index) => <Animated.View key={index} style={[styles.sparkle, {
          left: spot.left, top: spot.top, width: spot.size, height: spot.size, backgroundColor: color.gold,
          opacity: badge.interpolate({ inputRange: [0, 0.5 + index * 0.1, 1], outputRange: [0, 0, 1], extrapolate: "clamp" }),
          transform: [{ rotate: "45deg" }, { scale: badge.interpolate({ inputRange: [0, 0.5 + index * 0.1, 1], outputRange: [0, 0, 1], extrapolate: "clamp" }) }] }]} />)}
        <Animated.View style={[styles.badge, diamond, { transform: [{ scale: badge },
          { rotate: badge.interpolate({ inputRange: [0, 1], outputRange: ["-12deg", "0deg"] }) }] }]}>
          {milestone >= 30 && <View style={[StyleSheet.absoluteFill, { borderWidth: 1.5, borderColor: color.gold, opacity: 0.55,
            borderRadius: diamond.borderRadius * 1.3, transform: [{ rotate: "45deg" }, { scale: 1.2 }] }]} />}
          <View style={[StyleSheet.absoluteFill, diamond, { backgroundColor: final ? "#0e241d" : "#c98a2c",
            transform: [{ translateY: 5 }, { rotate: "45deg" }] }]} />
          <View style={[StyleSheet.absoluteFill, diamond, { backgroundColor: final ? "#193b31" : color.gold, transform: [{ rotate: "45deg" }] }]} />
          <View style={[StyleSheet.absoluteFill, { borderWidth: 1, borderColor: final ? color.gold : "#fbdc9c",
            borderRadius: diamond.borderRadius * 0.8, transform: [{ rotate: "45deg" }, { scale: 0.86 }] }]} />
          <Text allowFontScaling={false} style={{ fontFamily: "Merriweather", color: ink, lineHeight: size * 0.22,
            fontSize: size * (final ? 0.14 : 0.18) }}>{count}</Text>
          <Text allowFontScaling={false} style={{ fontFamily: "Ethiopic", color: ink, opacity: 0.8, fontSize: size * 0.06 }}>{copy.geez}</Text>
        </Animated.View>
        <View style={styles.noel}><NoelFigure size={size * 0.48} entry={entrance} idle={wave}
          shadow={color.dark ? "rgba(0, 0, 0, 0.28)" : "rgba(23, 59, 48, 0.07)"} /></View>
      </Press>
      <View style={styles.center}>
        <Text style={[styles.tag, { color: color.dark ? color.gold : color.goldInk }]}>{t(copy.tag).toUpperCase()}</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: color.ink, fontSize: compact ? 28 : 32 }]}>{t("{count}-day streak!", { count: milestone })}</Text>
      </View>
      <View style={[styles.bubble, { backgroundColor: color.tint }]}>
        <Text style={[styles.speaker, { color: color.muted }]}>{t("NOEL")}</Text>
        <Label size={16} style={{ lineHeight: 23 }}>{copy.line(name)}</Label>
      </View>
      <View style={[styles.card, { backgroundColor: color.panel, borderColor: color.line }, compact && { paddingVertical: 10, gap: 9 }]}>
        {!!week.length && <>
          <View style={[row, styles.cardHead]}>
            <Text style={[styles.kicker, { color: color.muted }]}>{t("THIS WEEK")}</Text>
            <Label size={13} muted>{t("{studied} of 7 days", { studied })}</Label>
          </View>
          <View style={row}>
            {week.map((day, index) => <View key={day.date} accessible accessibilityLabel={studyDayLabel(day)} style={[styles.center, { flex: 1 }]}>
              <Animated.View style={[styles.day, { borderColor: day.isToday ? color.gold : day.state === "studied" ? color.success : color.line,
                backgroundColor: day.state === "studied" ? color.success : color.panel,
                transform: [{ rotate: "45deg" }, { scale: entrance.interpolate({ inputRange: [index / 10, index / 10 + 0.4], outputRange: [0.4, 1], extrapolate: "clamp" }) }] }]} />
              <Label size={12} strong={day.isToday} muted={!day.isToday}>{t(day.label).charAt(0)}</Label>
            </View>)}
          </View>
          <View style={[styles.rule, { backgroundColor: color.line }]} />
        </>}
        <View style={[row, styles.cardHead]}>
          <Text style={[styles.kicker, { color: color.muted }]}>{t("MILESTONES")}</Text>
          <Label size={13} muted>{track.next ? t("Next: {next} days", { next: track.next }) : t("All reached")}</Label>
        </View>
        <View style={[row, { gap: 0 }]}>
          <View style={[styles.rail, { backgroundColor: color.line }]}>
            <Animated.View style={{ height: 3, width: `${track.progress * 100}%`, backgroundColor: color.gold,
              transformOrigin: "left center", transform: [{ scaleX: trail }] }} />
          </View>
          {track.stops.map((stop) => <View key={stop.days} style={[styles.center, { flex: 1, gap: 6 }]}>
            <Animated.View style={[styles.stop, { backgroundColor: stop.state === "now" ? color.gold : stop.state === "done" ? color.success : color.panel,
              transform: [{ scale: stop.state === "now" ? trail.interpolate({ inputRange: [0, 0.8, 0.93, 1], outputRange: [0.85, 0.85, 1.15, 1] }) : 1 }],
              borderColor: stop.state === "ahead" ? color.line : color.panel }]} />
            <Label size={13} muted={stop.state === "ahead"} strong={stop.state === "now"}>{stop.days}</Label>
          </View>)}
        </View>
      </View>
      {onPreview && <View style={[row, { gap: 6, justifyContent: "center", flexWrap: "wrap" }]}>
        {track.stops.map(({ days }) => <Button key={days} title={String(days)} primary={days === milestone}
          style={{ minWidth: 44, paddingHorizontal: 10 }} onPress={() => onPreview(days)} />)}
      </View>}
      <View style={{ width: "100%", gap: 6 }}>
        <Button title={t("Keep going")} primary style={styles.primary} onPress={onClose} />
        {!onPreview && <Button title={t("Share my streak")} kind="quiet" onPress={() => void share()} />}
        {shareError && <Label style={{ color: color.error }}>{t("Couldn’t share. Please try again.")}</Label>}
      </View>
    </ScrollView>
  </>;
}

const styles = StyleSheet.create({
  weave: { height: 14, overflow: "hidden", justifyContent: "center", gap: 7 },
  stitch: { width: 9, height: 9, borderWidth: 1.5, transform: [{ rotate: "45deg" }] },
  content: { flexGrow: 1, width: "100%", maxWidth: 500, alignSelf: "center", alignItems: "center", justifyContent: "center", paddingHorizontal: 18, paddingBottom: 16 },
  badge: { position: "absolute", left: "12%", top: "16%", justifyContent: "center", alignItems: "center" },
  sparkle: { position: "absolute", borderRadius: 1.5 },
  noel: { position: "absolute", right: 0, bottom: 0 },
  center: { alignItems: "center", gap: 7 },
  tag: { fontFamily: "ManropeBold", fontSize: 12, letterSpacing: 1.4 },
  title: { fontFamily: "Merriweather", textAlign: "center", letterSpacing: -0.8 },
  bubble: { width: "100%", borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12, gap: 3 },
  speaker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.2 },
  card: { width: "100%", borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 14, paddingHorizontal: 12, gap: 12 },
  cardHead: { justifyContent: "space-between", paddingHorizontal: 4 },
  kicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.2 },
  rule: { height: StyleSheet.hairlineWidth, marginHorizontal: 4 },
  day: { width: 16, height: 16, borderRadius: 4, borderWidth: 2 },
  rail: { position: "absolute", top: 8, left: "10%", right: "10%", height: 3 },
  stop: { width: 19, height: 19, borderRadius: 10, borderWidth: 3 },
  primary: { minHeight: 52, borderRadius: 16 },
});
