import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { DashboardSummary, StudyActivity, StudyActivityDay } from "@/lib/api/dashboard";
import { languageLabel, type LearningLanguage } from "@/lib/languages";
import { activityDateLabel, activityLevel, activityRangeStart, activityWeeks, type ActivityRange } from "@/lib/study-activity";
import { grow, Icon, Label, Press, Progress, row, usePalette } from "./ui";

export function AccountHeading({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  const color = usePalette();
  return <View style={[row, { gap: 12 }]}>
    <View style={[grow, { gap: 6 }]}>
      <Text accessibilityRole="header" style={{ fontFamily: "Manrope", fontSize: 24, letterSpacing: -0.8, color: color.ink }}>{title}</Text>
      <Label size={13} muted>{detail}</Label>
    </View>
    {action}
  </View>;
}

function TextAction({ title, onPress }: { title: string; onPress: () => void }) {
  return <Press label={title} onPress={onPress} style={[row, { alignSelf: "flex-start", minHeight: 44 }]}>
    <Label size={13}>{title}</Label><Icon name="arrow" size={16} />
  </Press>;
}

export function ProfileScreen({ name, username, email, imageUrl, joinedLabel, language, dashboard, activity, openSettings, goLearn }: {
  name: string; username?: string | null; email?: string | null; imageUrl?: string | null; joinedLabel: string;
  language: LearningLanguage; dashboard: DashboardSummary; activity: ReactNode;
  openSettings: () => void; goLearn: () => void;
}) {
  const color = usePalette();
  const { width } = useWindowDimensions();
  const wide = width > 760;
  const [failedImage, setFailedImage] = useState<string>();
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase() || "F";
  const stats = [
    ["Words learned", dashboard.learned_words], ["Lessons completed", dashboard.lessons_completed],
    ["Current streak", dashboard.streak_days, dashboard.streak_days === 1 ? " day" : " days"],
    ["Reviews completed", dashboard.reviews_completed], ["Correct answers", dashboard.correct_answers],
    ["Words to review", dashboard.needs_review_words],
  ] as const;
  const remaining = Math.max(0, dashboard.daily_word_goal - dashboard.words_learned_today);
  const course = <View style={{ gap: 4 }}><Label size={12} muted>Learning</Label><Label size={14} strong>{languageLabel(language)}</Label></View>;

  return <View style={{ gap: 24 }}>
    <AccountHeading title="Your profile" detail="Look how far your words have taken you."
      action={<TextAction title="Your settings" onPress={openSettings} />} />
    <View style={[row, styles.panel, { backgroundColor: color.tint, alignItems: "flex-start", gap: 16 }]}>
      {imageUrl && imageUrl !== failedImage ? <Image accessible={false} source={{ uri: imageUrl }} onError={() => setFailedImage(imageUrl)} style={styles.avatar} /> :
        <View style={[styles.avatar, { backgroundColor: color.line, alignItems: "center", justifyContent: "center" }]}><Label strong size={20}>{initials}</Label></View>}
      <View style={[grow, { gap: 4 }]}>
        <Label size={22}>{name}</Label>
        {!!username && <Label size={13} muted>@{username}</Label>}
        {!!email && <Label size={13} muted>{email}</Label>}
        <Label size={12} muted style={{ marginTop: 4 }}>{joinedLabel}</Label>
        {!wide && <View style={{ marginTop: 10 }}>{course}</View>}
      </View>
      {wide && course}
    </View>
    <View style={wide ? [row, { gap: 24, alignItems: "flex-start" }] : { gap: 24 }}>
      <View style={[styles.panel, { borderWidth: 1, borderColor: color.line }, wide && grow]}>
        <Label size={15} strong>Your progress</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 20, marginTop: 6 }}>
          {stats.map(([label, value, unit]) => <View key={label} style={{ width: wide ? "33.33%" : "50%", paddingRight: 8, gap: 6 }}>
            <Label size={12} muted>{label}</Label><Label size={24} style={styles.numeric}>{value}<Label size={13} muted>{unit}</Label></Label>
          </View>)}
        </View>
      </View>
      <View style={[styles.panel, { backgroundColor: color.tint }, wide && { width: 260 }]}>
        <Label size={15} strong>Today’s word goal</Label>
        <Label size={28} style={styles.numeric}>{dashboard.words_learned_today}<Label size={13} muted> / {dashboard.daily_word_goal} words</Label></Label>
        <Progress value={dashboard.words_learned_today} total={dashboard.daily_word_goal} label="Today's learned words toward daily goal" />
        <Label size={13} muted>{remaining ? `${remaining} more ${remaining === 1 ? "word" : "words"} to reach your goal.` : "Today’s goal reached. Nicely done."}</Label>
        <TextAction title="Keep learning" onPress={goLearn} />
      </View>
    </View>
    {activity}
  </View>;
}

const ranges = [["7d", "7 days", "7d"], ["30d", "30 days", "30d"], ["3m", "3 months", "3mo"], ["6m", "6 months", "6mo"], ["1y", "1 year", "1yr"]] as const;
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const activityColors = {
  light: ["#e2e9df", "#bfd4b7", "#8db584", "#548c5b", "#24583d"],
  dark: ["#344137", "#496a4c", "#6e9a69", "#a0c18e", "#c8e0ad"],
};

export function PracticePattern({ activity }: { activity: StudyActivity }) {
  const color = usePalette();
  const palette = activityColors[color.dark ? "dark" : "light"];
  const { width } = useWindowDimensions();
  const wide = width > 760;
  const [range, setRange] = useState<ActivityRange>("30d");
  const [selectedDate, setSelectedDate] = useState<string>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const start = activityRangeStart(activity.end_date, range, activity.start_date);
  const days = activity.days.filter((day) => day.date >= start && day.date <= activity.end_date);
  const weeks = activityWeeks(days);
  const chosen = days.find((day) => day.date === selectedDate);
  const total = days.reduce((sum, day) => sum + day.answers, 0);
  const active = days.filter((day) => day.answers > 0).length;
  const short = range === "7d" || range === "30d";
  const cell = (day: StudyActivityDay | null, index: number) => {
    const layout = short ? { flex: 1, minHeight: 49 } : { width: 32, height: 32 };
    if (!day) return <View key={`blank-${index}`} style={layout} />;
    const selected = day.date === selectedDate;
    const level = activityLevel(day.answers);
    const today = day.date === activity.end_date;
    return <Press key={day.date} onPress={() => setSelectedDate(day.date)} selected={selected} onFocusChange={(focused) => { if (focused) setSelectedDate(day.date); }}
      label={`${activityDateLabel(day.date)}: ${day.answers} practice ${day.answers === 1 ? "answer" : "answers"}`}
      style={[layout, styles.center]}>
      <View style={[styles.mark, { width: short ? 22 : 15, backgroundColor: palette[level], borderWidth: selected || today ? 2 : 0,
        borderColor: selected ? color.ink : color.gold }]}>
        {level === 4 && <View style={{ width: 5, height: 5, borderRadius: 1, backgroundColor: color.gold }} />}
      </View>
    </Press>;
  };
  return <View style={[styles.panel, { backgroundColor: color.tint }]}>
    <View style={wide ? [row, { alignItems: "flex-start" }] : { gap: 14 }}>
      <View style={wide ? grow : undefined}>
        <Label size={23} strong>Your practice pattern.</Label>
        <Label size={13} muted>Each mark is a day you came back to practise.</Label>
      </View>
      <View style={[row, { gap: 28 }]}>
        <View><Label size={26} style={styles.numeric}>{active}</Label><Label size={12} muted>active {active === 1 ? "day" : "days"}</Label></View>
        <View><Label size={26} style={styles.numeric}>{total.toLocaleString("en-US")}</Label><Label size={12} muted>practice {total === 1 ? "answer" : "answers"}</Label></View>
      </View>
    </View>
    <View style={[row, { gap: 3, borderBottomWidth: 1, borderColor: color.line }]}>
      {ranges.map(([value, label, shortLabel]) => <Press key={value} label={label} selected={range === value}
        onPress={() => { setRange(value); setSelectedDate(undefined); }}
        style={[styles.center, { flex: 1, minHeight: 44, borderBottomWidth: 2, borderColor: range === value ? color.gold : "transparent" }]}>
        <Label strong={range === value} size={13} muted={range !== value}>{wide ? label : shortLabel}</Label>
      </Press>)}
    </View>
    {short ? <View>
      <View style={{ flexDirection: "row", paddingBottom: 8 }}>{weekdays.map((name) => <Label key={name} style={{ flex: 1, textAlign: "center" }} size={11} muted>{name}</Label>)}</View>
      {weeks.map((week, index) => <View key={index} style={{ flexDirection: "row", borderTopWidth: 1, borderColor: color.line }}>{week.days.map(cell)}</View>)}
    </View> : <View style={[row, { alignItems: "flex-start" }]}>
      <View style={{ paddingTop: 18 }}>{weekdays.map((name, index) => <View key={name} style={[styles.center, { height: 32 }]}>
        <Label size={10} muted>{index % 2 ? name : ""}</Label></View>)}</View>
      <ScrollView key={range} ref={scroll} horizontal onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        {weeks.map((week, index) => <View key={index} style={{ width: 32, alignItems: "center" }}>
          <View style={{ minHeight: 18 }}><Label size={10} muted>{week.month}</Label></View>{week.days.map(cell)}
        </View>)}
      </ScrollView>
    </View>}
    <Label size={12} muted style={{ textAlign: "right" }}>{activityDateLabel(start)} – {activityDateLabel(activity.end_date)}</Label>
    <View accessibilityLiveRegion="polite"><Label strong size={14}>{chosen ? activityDateLabel(chosen.date) : "Choose a day"}</Label>
      <Label size={12} muted>{chosen ? `${chosen.answers} practice ${chosen.answers === 1 ? "answer" : "answers"}` : "Tap a mark to see its practice answers."}</Label></View>
    <View style={[row, { gap: 8, flexWrap: "wrap" }]} accessibilityLabel="A fuller mark means more practice answers">
      <Label size={11} muted>Fewer answers</Label>
      {palette.map((value) => <View key={value} style={[styles.mark, { width: 9, backgroundColor: value }]} />)}
      <Label size={11} muted>More answers</Label>
    </View>
    <Label size={12} muted style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 12 }}>
      {total ? "Saved lesson and review answers build this pattern." : "Your first saved answer will start the pattern."} Dates use {activity.timezone.replaceAll("_", " ")} time.
    </Label>
  </View>;
}

const styles = StyleSheet.create({
  panel: { padding: 20, borderRadius: 8, gap: 12 },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  numeric: { fontVariant: ["tabular-nums"] },
  center: { alignItems: "center", justifyContent: "center" },
  mark: { aspectRatio: 1, borderRadius: 2, transform: [{ rotate: "45deg" }], alignItems: "center", justifyContent: "center" },
});
