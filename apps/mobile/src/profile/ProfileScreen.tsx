import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Image, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import type { DashboardSummary, StudyActivity, StudyActivityDay } from "@/lib/api/dashboard";
import { languageLabel, type LearningLanguage } from "@/lib/languages";
import { activityDate, activityDateLabel, activityLevel, activityRangeStart, activityWeeks, type ActivityRange } from "@/lib/study-activity";
import { grow, Icon, IconButton, Label, Press, Progress, row, usePalette, type IconName, Text } from "../ui";
import { dateLocale, msg, t, tn } from "../i18n/translate";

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

export function ProfileScreen({ name, username, email, imageUrl, joinedLabel, language, dashboard, activity, more, openSettings, goLearn }: {
  name: string; username?: string | null; email?: string | null; imageUrl?: string | null; joinedLabel: string;
  language: LearningLanguage; dashboard: DashboardSummary; activity: ReactNode; more?: ReactNode;
  openSettings: () => void; goLearn: () => void;
}) {
  const color = usePalette();
  const { width } = useWindowDimensions();
  const wide = width > 760;
  const [failedImage, setFailedImage] = useState<string>();
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase() || "F";
  const headline = [
    [t("Words learned"), dashboard.learned_words], [t("Lessons completed"), dashboard.lessons_completed],
    [tn(dashboard.streak_days, "Streak day", "Streak days"), dashboard.streak_days],
  ] as const;
  const detail = [
    [t("Reviews completed"), dashboard.reviews_completed], [t("Correct answers"), dashboard.correct_answers], [t("Words to review"), dashboard.needs_review_words],
  ] as const;
  const remaining = Math.max(0, dashboard.daily_word_goal - dashboard.words_learned_today);
  const card = { backgroundColor: color.panel, borderColor: color.line };
  const kicker = (value: string) => <Text accessibilityRole="header" style={[styles.kicker, { color: color.muted }]}>{value.toUpperCase()}</Text>;

  return <View style={{ gap: 16, width: "100%", maxWidth: 760, alignSelf: "center" }}>
    {/* Profile's own look: a centred learner card, like the cover of a notebook. */}
    <View style={[styles.identity, { backgroundColor: color.tint }]}>
      <View style={[styles.ring, { borderColor: color.gold }]}>
        {imageUrl && imageUrl !== failedImage ? <Image accessible={false} source={{ uri: imageUrl }} onError={() => setFailedImage(imageUrl)} style={styles.avatar} /> :
          <View style={[styles.avatar, { backgroundColor: color.panel, alignItems: "center", justifyContent: "center" }]}><Label strong size={24}>{initials}</Label></View>}
      </View>
      <Text accessibilityRole="header" style={[styles.name, { color: color.ink }]}>{name}</Text>
      <Label size={13} muted style={{ textAlign: "center" }}>{[username && `@${username}`, joinedLabel].filter(Boolean).join(" · ")}</Label>
      {!!email && <Label size={12} muted style={{ textAlign: "center" }}>{email}</Label>}
      <View style={[styles.coursePill, { backgroundColor: color.panel, borderColor: color.line }]}>
        <View style={[styles.diamond, { backgroundColor: color.gold }]} />
        <Label size={13} strong>{t("Learning {language}", { language: t(languageLabel(language)) })}</Label>
      </View>
    </View>

    <View style={[row, styles.headline, card]}>
      {headline.map(([label, value], index) => <View key={label} accessible accessibilityLabel={`${label}: ${value}`}
        style={[styles.headlineCell, index > 0 && { borderLeftWidth: 1, borderColor: color.line }]}>
        <Label size={28} strong style={styles.numeric}>{value}</Label>
        <Label size={12} muted>{label}</Label>
      </View>)}
    </View>

    <View style={wide ? [row, { gap: 16, alignItems: "stretch" }] : { gap: 16 }}>
      <View style={[styles.card, card, wide && grow]}>
        {kicker(t("Today"))}
        <View style={[row, { alignItems: "baseline", gap: 6 }]}>
          <Label size={26} strong style={styles.numeric}>{dashboard.words_learned_today}</Label>
          <Label size={13} muted>{t("of {daily_word_goal} words", { daily_word_goal: dashboard.daily_word_goal })}</Label>
        </View>
        <Progress value={dashboard.words_learned_today} total={dashboard.daily_word_goal} label={t("Today's learned words toward daily goal")} />
        <View style={[row, { justifyContent: "space-between" }]}>
          <Label size={13} muted style={grow}>{remaining ? t("{remaining} more to reach your goal.", { remaining }) : t("Today’s goal reached. Nicely done.")}</Label>
          <TextAction title={t("Keep learning")} onPress={goLearn} />
        </View>
      </View>
      <View style={[styles.card, card, { paddingVertical: 6, gap: 0 }, wide && grow]}>
        {detail.map(([label, value], index) => <View key={label} style={[row, { minHeight: 48 }, index < detail.length - 1 && { borderBottomWidth: 1, borderColor: color.line }]}>
          <Label size={14} style={grow}>{label}</Label><Label size={15} strong style={styles.numeric}>{value}</Label>
        </View>)}
      </View>
    </View>
    {activity}
    {more}
  </View>;
}

/** Account actions that used to sit in the header's avatar menu. */
export function ProfileLinks({ openSettings, onTour, onSignOut, feedback, onLeaderboard }: {
  openSettings: () => void; onTour: () => void; onSignOut: () => void; onLeaderboard?: () => void;
  feedback: (row: (open: () => void) => ReactNode) => ReactNode;
}) {
  const color = usePalette();
  const item = (icon: IconName, title: string, onPress: () => void, last = false) => <Press key={title} label={title} onPress={onPress}
    style={[row, styles.link, { gap: 14 }, !last && { borderBottomWidth: 1, borderColor: color.line }]}>
    <View style={[styles.linkIcon, { backgroundColor: color.tint }]}><Icon name={icon} size={18} tint={color.ink} /></View>
    <Label size={15} style={grow}>{title}</Label><Icon name="arrow" size={15} tint={color.muted} />
  </Press>;
  return <View style={[styles.panel, { backgroundColor: color.panel, borderWidth: 1, borderColor: color.line, paddingVertical: 4 }]}>
    {onLeaderboard && item("trophy", t("Leaderboard"), onLeaderboard)}
    {item("settings", t("Settings"), openSettings)}
    {feedback((open) => item("feedback", t("Send feedback"), open))}
    {item("help", t("Take the tour"), onTour)}
    {item("logout", t("Sign out"), onSignOut, true)}
  </View>;
}

const ranges = [["7d", msg("7 days"), msg("7d")], ["30d", msg("30 days"), msg("30d")], ["3m", msg("3 months"), msg("3mo")], ["6m", msg("6 months"), msg("6mo")], ["1y", msg("1 year"), msg("1yr")]] as const;
/** The month above a chart column: the one that starts in that week, or the first column's own month. */
function monthLabel(week: ReturnType<typeof activityWeeks>[number]) {
  const day = week.days.find((item) => item && activityDate(item.date).getUTCDate() === 1) ?? week.days.find((item) => item !== null);
  return day ? activityDate(day.date).toLocaleDateString(dateLocale(), { month: "short", timeZone: "UTC" }) : "";
}
const practiceAnswers = (count: number) => tn(count, "{count} practice answer", "{count} practice answers");
const weekdays = [msg("Sun"), msg("Mon"), msg("Tue"), msg("Wed"), msg("Thu"), msg("Fri"), msg("Sat")] as const;
const practiceColors = {
  light: ["#edf1eb", "#c4dfce", "#83ba9c", "#387758", "#194534"],
  dark: ["#323d36", "#2f5a43", "#3f875b", "#7cc394", "#c4ecd0"],
};

export function PracticePattern({ activity }: { activity: StudyActivity }) {
  const color = usePalette();
  const threadColors = practiceColors[color.dark ? "dark" : "light"];
  const { width, fontScale } = useWindowDimensions();
  const [chartWidth, setChartWidth] = useState(Math.min(760, width - 36) - 30);
  const [range, setRange] = useState<ActivityRange>("30d");
  const [selectedDate, setSelectedDate] = useState<string>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const start = activityRangeStart(activity.end_date, range, activity.start_date);
  const days = activity.days.filter((day) => day.date >= start && day.date <= activity.end_date);
  const weeks = activityWeeks(days);
  const selectedIndex = days.findIndex((day) => day.date === selectedDate);
  const index = selectedIndex < 0 ? days.length - 1 : selectedIndex;
  const chosen = days[index];
  const total = days.reduce((sum, day) => sum + day.answers, 0);
  const active = days.filter((day) => day.answers > 0).length;
  const short = range === "7d" || range === "30d";
  const axis = Math.min(chartWidth / 3, Math.ceil(30 * fontScale));
  const viewport = chartWidth - axis;
  const columns = Math.max(1, Math.min(weeks.length, Math.floor(viewport / 40)));
  const pitch = short ? Math.min(58, chartWidth / 7) : Math.min(54, viewport / columns);
  const overflow = !short && pitch * weeks.length > viewport;
  const monthHeight = Math.ceil(24 * fontScale);
  const centerDay = (day: StudyActivityDay) => {
    if (overflow) {
      const column = weeks.findIndex((week) => week.days.includes(day));
      scroll.current?.scrollTo({ x: Math.max(0, Math.round(column - (columns - 1) / 2) * pitch), animated: false });
    }
  };
  const select = (position: number) => {
    if (!days[position]) return;
    setSelectedDate(days[position].date);
    centerDay(days[position]);
  };

  const dateLabel = (date: string, year = false, month: "short" | "long" = "short") => activityDate(date).toLocaleDateString(dateLocale(), {
    timeZone: "UTC", month, day: "numeric", year: year ? "numeric" : undefined,
  });
  const cell = (day: StudyActivityDay | null, position: number) => {
    const layout = short ? { flex: 1, minHeight: Math.max(44, pitch) } : { width: pitch, height: pitch };
    if (!day) return <View key={position} style={layout} />;
    const selected = day.date === chosen?.date;
    const today = day.date === activity.end_date;
    const side = Math.floor(pitch * 0.75);
    const level = activityLevel(day.answers);
    return <Press key={day.date} onPress={() => setSelectedDate(day.date)} selected={selected}
      onFocusChange={(focused) => { if (focused) setSelectedDate(day.date); }}
      label={`${today ? `${t("Today")}, ` : ""}${dateLabel(day.date, true, "long")}: ${practiceAnswers(day.answers)}`}
      style={[layout, styles.center]}>
      <View style={[styles.diamond, { width: side, height: side, borderRadius: side * 0.24,
        backgroundColor: threadColors[level], borderWidth: selected ? 2 : today ? 1.5 : 0,
        borderColor: selected ? color.gold : color.muted }]}>
        {selected && <View style={[StyleSheet.absoluteFill, { borderWidth: 1, borderRadius: side * 0.24 - 2, borderColor: color.panel }]} />}
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ position: "absolute", textAlign: "center", width: side - 4,
        fontFamily: level || selected ? "ManropeBold" : "Manrope", fontSize: Math.min(16, side * 0.5),
        color: (color.dark ? level < 3 : level > 2) ? "#ffffff" : "#133327" }}>{activityDate(day.date).getUTCDate()}</Text>
    </Press>;
  };

  return <View style={{ gap: 8 }}>
    <View style={[row, { paddingHorizontal: 3, paddingTop: 4 }]}>
      <Text accessibilityRole="header" style={[styles.journalTitle, { color: color.ink, flexShrink: 1 }]}>{t("Your practice rhythm")}</Text>
      <View style={[grow, { height: 1, backgroundColor: color.line }]} />
      <View style={[styles.diamond, { backgroundColor: color.gold }]} />
    </View>
    <View style={[row, { gap: 4, backgroundColor: color.tint, padding: 3, borderRadius: 16 }]}>
      {ranges.map(([value, label, shortLabel]) => <Press key={value} label={t(label)} selected={range === value}
        onPress={() => { setRange(value); setSelectedDate(undefined); }}
        style={[grow, styles.center, { minHeight: 44, borderRadius: 13, backgroundColor: range === value ? color.action : "transparent" }]}>
        <Label strong={range === value} size={13} style={{ color: range === value ? color.actionInk : color.muted }}>
          {chartWidth > 530 * fontScale ? t(label) : t(shortLabel)}
        </Label>
      </Press>)}
    </View>
    <View style={[styles.card, { backgroundColor: color.panel, borderColor: color.line, padding: 0, gap: 0, overflow: "hidden" }]}>
      <View style={{ padding: 14, backgroundColor: color.panel, gap: 14 }}>
        <View style={[row, { gap: 14, flexWrap: "wrap", paddingBottom: 12, borderBottomWidth: 1, borderColor: color.line }]}>
          <View style={styles.metric}>
            <Text style={[styles.journalTitle, { color: color.ink }]}>{active}</Text>
            <Label size={12} muted>{tn(active, "active day", "active days")}</Label>
          </View>
          <View style={[styles.metric, { borderLeftWidth: 1, borderColor: color.line, paddingLeft: 16 }]}>
            <Text style={[styles.journalTitle, { color: color.ink }]}>{total.toLocaleString(dateLocale())}</Text>
            <Label size={12} muted>{tn(total, "answer", "answers")}</Label>
          </View>
        </View>
        <View onLayout={({ nativeEvent }) => setChartWidth(nativeEvent.layout.width)}>
          {short ? <View style={{ gap: 3 }}>
            <View style={{ flexDirection: "row" }}>
              {(range === "7d" ? days.map((day) => weekdays[activityDate(day.date).getUTCDay()]) : weekdays).map((name) =>
                <Label key={name} strong muted style={{ flex: 1, textAlign: "center" }} size={12}>{t(name)}</Label>)}
            </View>
            {(range === "7d" ? [days] : weeks.map((week) => week.days)).map((week, position) =>
              <View key={position} style={{ flexDirection: "row" }}>{week.map(cell)}</View>)}
          </View> : <View style={{ flexDirection: "row" }}>
            <View style={{ width: axis, paddingTop: monthHeight }}>
              {weekdays.map((name, position) => <View key={name} style={{ height: pitch, justifyContent: "center" }}>
                <Label size={11} muted>{t(name)}</Label>
              </View>)}
            </View>
            <ScrollView key={range} ref={scroll} horizontal onContentSizeChange={() => { if (chosen) centerDay(chosen); }}
              style={grow} snapToInterval={pitch} decelerationRate="fast"
              showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: "space-between" }}>
              {weeks.map((week, column) => <View key={column} style={{ width: pitch }}>
                <View style={[styles.center, { height: monthHeight }]}>
                  {week.month || column === 0 ?
                    <Label size={12} strong numberOfLines={1} style={{ color: color.ink }}>
                      {monthLabel(week)}
                    </Label> :
                    <View style={{ height: 1, width: "100%", backgroundColor: color.line }} />}
                </View>
                {week.days.map(cell)}
              </View>)}
            </ScrollView>
          </View>}
        </View>
        <View style={[row, { justifyContent: "space-between", flexWrap: "wrap", gap: 10 }]}>
          <Label size={11} muted>{dateLabel(start, start.slice(0, 4) !== activity.end_date.slice(0, 4))} – {dateLabel(activity.end_date, true)}</Label>
          <View style={[row, { gap: 5 }]} accessibilityLabel={t("Less to more practice answers")}>
            <Label size={11} muted>{t("Less")}</Label>
            {threadColors.map((value) => <View key={value} style={[styles.diamond, { width: 10, height: 10, borderRadius: 2, backgroundColor: value }]} />)}
            <Label size={11} muted>{t("More")}</Label>
          </View>
        </View>
        {overflow && <Label muted size={11}>{t("Swipe to explore weeks")}</Label>}
      </View>
      {chosen && <View style={[row, { padding: 8, gap: 4, backgroundColor: color.dark ? color.panel : color.paper }]}>
        <IconButton name="back" label={t("Previous day")} disabled={index <= 0} onPress={() => select(index - 1)} />
        <View accessibilityLiveRegion="polite" style={[grow, styles.center]}>
          <Label strong size={15} style={{ textAlign: "center" }}>{practiceAnswers(chosen.answers)}</Label>
          <Label muted size={12} style={{ textAlign: "center" }}>{chosen.date === activity.end_date ? `${t("Today")} · ` : ""}{dateLabel(chosen.date, true)}</Label>
        </View>
        <IconButton name="arrow" label={t("Next day")} disabled={index >= days.length - 1} onPress={() => select(index + 1)} />
      </View>}
    </View>
    {!total && <Label size={12} muted>{t("Your saved lesson and review answers will appear here.")}</Label>}
  </View>;
}

const styles = StyleSheet.create({
  linkIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  metric: { flexDirection: "row", alignItems: "baseline", gap: 6, flexWrap: "wrap" },
  journalTitle: { fontFamily: "Merriweather", fontSize: 21, letterSpacing: -0.5 },
  panel: { padding: 18, borderRadius: 18, gap: 12 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  kicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  identity: { borderRadius: 22, paddingVertical: 22, paddingHorizontal: 18, alignItems: "center", gap: 4 },
  ring: { padding: 3, borderRadius: 46, borderWidth: 2, marginBottom: 8 },
  avatar: { width: 80, height: 80, borderRadius: 40 },
  name: { fontFamily: "Merriweather", fontSize: 25, lineHeight: 34, letterSpacing: -0.6, textAlign: "center" },
  coursePill: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, minHeight: 32, marginTop: 10 },
  diamond: { width: 8, height: 8, borderRadius: 1, transform: [{ rotate: "45deg" }] },
  headline: { borderWidth: 1, borderRadius: 18, paddingVertical: 14, gap: 0 },
  headlineCell: { flex: 1, alignItems: "center", gap: 2 },
  numeric: { fontVariant: ["tabular-nums"] },
  link: { minHeight: 54, gap: 13 },
  center: { alignItems: "center", justifyContent: "center" },
});
