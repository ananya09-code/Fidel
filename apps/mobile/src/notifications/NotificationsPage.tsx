import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { getDashboard } from "@/lib/api/dashboard";
import type { UserPreferences } from "@/lib/api/preferences";
import { getSpacedReviews } from "@/lib/api/reviews";
import type { LearningLanguage } from "@/lib/languages";
import type { ApiToken } from "../api";
import { requestNotifications } from "../alarms/alarms";
import { buildFeed, type FeedItem, type FeedKind } from "./notificationFeed";
import type { ReminderDestination } from "./reminderPlan";
import { notificationsAllowed, remindersSupported, saveLastSeen } from "./reminders";
import { Icon, Label, Press, ProgressRing, row, grow, usePalette, type IconName } from "../ui";
import { useNotificationFeed } from "./useNotificationFeed";

const softGold = { light: "#fbeacd", dark: "#3e321b", ink: { light: "#a2650f", dark: "#edb45d" } };
const softGreen = { light: "#e3efe3", dark: "#203a2b", ink: { light: "#24583d", dark: "#c5dfb4" } };

const look: Record<FeedKind, { tone: typeof softGold; icon: IconName | "diamond"; action: string }> = {
  streak: { tone: softGold, icon: "diamond", action: "Start lesson" },
  goal: { tone: softGold, icon: "learn", action: "Start lesson" },
  quiz: { tone: softGreen, icon: "cards", action: "Review now" },
  done: { tone: softGreen, icon: "check", action: "" },
};

/**
 * The page behind the header bell: today's numbers at a glance, then the reminders that went off on this
 * phone (and any sent to a web browser), newest first. Opening it clears the bell's dot; rows that were new
 * stay marked until "Mark all read" or the next visit.
 */
export function NotificationsPage({ token, userId, language, prefs, onOpen, onSettings }: {
  token: ApiToken; userId: string | null | undefined; language: LearningLanguage; prefs: UserPreferences;
  onOpen: (to: ReminderDestination) => void; onSettings: () => void;
}) {
  const color = usePalette();
  const feed = useNotificationFeed(token, userId);
  const dashboard = useQuery({ queryKey: ["dashboard", language], queryFn: ({ signal }) => getDashboard(token, language, signal) });
  const spaced = useQuery({ queryKey: ["spaced", language], queryFn: ({ signal }) => getSpacedReviews(token, language, signal) });
  const [allowed, setAllowed] = useState<boolean>();
  useEffect(() => { if (remindersSupported) void notificationsAllowed().then(setAllowed).catch(() => undefined); }, []);

  // Remember what was new when the page opened, then clear the bell straight away.
  const seenAtOpen = useRef<number>(undefined);
  const [readAll, setReadAll] = useState(false);
  useEffect(() => {
    if (!feed.loaded || seenAtOpen.current !== undefined || !userId) return;
    seenAtOpen.current = feed.lastSeen;
    void saveLastSeen(userId).catch(() => undefined);
  }, [feed.loaded, feed.lastSeen, userId]);

  const goal = dashboard.data?.daily_word_goal ?? prefs.daily_goal_words;
  const learned = dashboard.data?.words_learned_today ?? 0;
  const lastSeen = readAll ? Date.now() : seenAtOpen.current ?? feed.lastSeen ?? 0;
  const { today, earlier } = buildFeed({ history: feed.history, web: feed.web, goalMetToday: !!dashboard.data && learned >= goal, lastSeen, now: new Date() });
  const unread = [...today, ...earlier].filter((item) => item.unread).length;
  const remindersOn = prefs.reminders_enabled || prefs.streak_notifications_enabled || prefs.quiz_notifications_enabled;

  return <View style={{ gap: 0 }}>
    <View style={[row, styles.titleRow]}>
      <Text accessibilityRole="header" style={[styles.title, { color: color.ink }]}>Notifications</Text>
      {unread > 0 && <Press label="Mark all read" onPress={() => setReadAll(true)} style={styles.markAll}>
        <Label strong size={13} style={{ color: color.dark ? softGreen.ink.dark : softGreen.ink.light }}>Mark all read</Label>
      </Press>}
    </View>

    <View style={[styles.stats, { backgroundColor: color.panel, borderColor: color.line }]}>
      <Press label={`${learned} of ${goal} words today. Open Learn`} onPress={() => onOpen("learn")} style={styles.stat}>
        <ProgressRing value={learned} total={goal} label="Today’s words" tint={color.gold} size={30} stroke={4}><View /></ProgressRing>
        <Text style={[styles.statValue, { color: color.ink }]}>{learned}/{goal}</Text>
        <Label muted size={11}>words today</Label>
      </Press>
      <View style={[styles.statDivider, { backgroundColor: color.line }]} />
      <Press label={`${dashboard.data?.streak_days ?? 0} day streak. Open Learn`} onPress={() => onOpen("learn")} style={styles.stat}>
        <View style={[row, { gap: 5, height: 30 }]}>
          {[0, 1, 2, 3].map((index) => <View key={index} style={[styles.diamond, index === 3 && (dashboard.data?.words_learned_today ?? 0) === 0
            ? { borderWidth: 1.5, borderColor: color.gold } : { backgroundColor: color.gold }]} />)}
        </View>
        <Text style={[styles.statValue, { color: color.ink }]}>{dashboard.data?.streak_days ?? 0} {dashboard.data?.streak_days === 1 ? "day" : "days"}</Text>
        <Label muted size={11}>streak</Label>
      </Press>
      <View style={[styles.statDivider, { backgroundColor: color.line }]} />
      <Press label={`${spaced.data?.due_count ?? 0} words to review. Open Review`} onPress={() => onOpen("review")} style={styles.stat}>
        <View style={{ height: 30, justifyContent: "center" }}><Icon name="cards" size={24} /></View>
        <Text style={[styles.statValue, { color: color.ink }]}>{spaced.data?.due_count ?? 0}</Text>
        <Label muted size={11}>to review</Label>
      </Press>
    </View>

    {remindersSupported && allowed === false && remindersOn && <Press label="Notifications are off on this phone. Turn on"
      onPress={() => void requestNotifications().then(() => notificationsAllowed().then(setAllowed))}
      style={[row, styles.banner, { backgroundColor: color.dark ? softGold.dark : softGold.light }]}>
      <Icon name="bell" size={18} />
      <Label size={13} style={grow}>Notifications are off on this phone.</Label>
      <Label strong size={13}>Turn on</Label>
    </Press>}

    {today.length > 0 && <Section title="Today" items={today} onOpen={onOpen} />}
    {earlier.length > 0 && <Section title="Earlier" items={earlier} onOpen={onOpen} />}
    {!today.length && !earlier.length && feed.loaded && <View style={[styles.empty, { backgroundColor: color.panel }]}>
      <Label strong size={15}>No reminders yet</Label>
      <Label muted size={13} style={{ textAlign: "center" }}>{remindersOn
        ? `Noel checks in once a day at ${prefs.reminder_time} if you still have words to learn. They’ll show up here.`
        : "Turn on a reminder and Noel will check in once a day."}</Label>
    </View>}

    <Press label={remindersOn ? `Daily reminder at ${prefs.reminder_time}. Change` : "Reminders are off. Turn on"} onPress={onSettings}
      style={[row, styles.footer, { borderColor: color.line }]}>
      <Icon name="bell" size={17} tint={color.muted} />
      <Label strong size={13} style={grow}>{remindersOn ? `Daily reminder at ${prefs.reminder_time}` : "Reminders are off"}</Label>
      <Label strong size={13} style={{ color: color.dark ? softGreen.ink.dark : softGreen.ink.light }}>{remindersOn ? "Change" : "Turn on"}</Label>
    </Press>
  </View>;
}

function Section({ title, items, onOpen }: { title: string; items: FeedItem[]; onOpen: (to: ReminderDestination) => void }) {
  const color = usePalette();
  return <>
    <Text accessibilityRole="header" style={[styles.section, { color: color.muted }]}>{title.toUpperCase()}</Text>
    <View style={[styles.list, { backgroundColor: color.panel }]}>
      {items.map((item, index) => <FeedRow key={item.key} item={item} first={index === 0} onOpen={onOpen} />)}
    </View>
  </>;
}

function FeedRow({ item, first, onOpen }: { item: FeedItem; first: boolean; onOpen: (to: ReminderDestination) => void }) {
  const color = usePalette();
  const style = look[item.kind];
  const mode = color.dark ? "dark" : "light";
  const ink = style.tone.ink[mode];
  const action = item.today && item.unread && style.action;
  return <Press label={`${item.unread ? "New. " : ""}${item.title}. ${item.body} ${item.when}`} onPress={() => onOpen(item.to)}
    style={[row, styles.item, { alignItems: "flex-start" }]}>
    {!first && <View style={[styles.rowLine, { backgroundColor: color.line }]} />}
    <View style={[styles.badge, { backgroundColor: style.tone[mode] }]}>
      {style.icon === "diamond" ? <View style={[styles.diamondIcon, { backgroundColor: ink }]} /> : <Icon name={style.icon} size={18} tint={ink} />}
      {item.unread && <View style={[styles.unread, { backgroundColor: color.gold, borderColor: color.panel }]} />}
    </View>
    <View style={[grow, { gap: 2 }]}>
      <Label strong={item.unread} size={14.5}>{item.title}</Label>
      <Label muted size={13}>{item.body}</Label>
      {action && <View style={[row, { gap: 6, marginTop: 6 }]}>
        <Label strong size={12.5} style={{ color: softGreen.ink[mode] }}>{action}</Label>
        <Icon name="arrow" size={13} tint={softGreen.ink[mode]} />
      </View>}
    </View>
    <Label muted size={12}>{item.when}</Label>
  </Press>;
}

const styles = StyleSheet.create({
  titleRow: { justifyContent: "space-between", marginTop: 4 },
  title: { fontFamily: "Merriweather", fontSize: 30, lineHeight: 38, letterSpacing: -1.2 },
  markAll: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4 },
  stats: { flexDirection: "row", marginTop: 14, borderRadius: 22, borderWidth: 1, paddingVertical: 14 },
  stat: { flex: 1, alignItems: "center", gap: 5, minHeight: 44 },
  statDivider: { width: 1, marginVertical: 8 },
  statValue: { fontFamily: "Merriweather", fontSize: 18, lineHeight: 24, letterSpacing: -0.6 },
  diamond: { width: 8, height: 8, borderRadius: 1.5, transform: [{ rotate: "45deg" }] },
  banner: { marginTop: 12, borderRadius: 16, paddingHorizontal: 14, minHeight: 48 },
  section: { fontFamily: "ManropeBold", fontSize: 12, letterSpacing: 1.4, marginTop: 24, marginBottom: 10, marginLeft: 6 },
  list: { borderRadius: 22, paddingVertical: 4, overflow: "hidden" },
  item: { paddingHorizontal: 16, paddingVertical: 13, gap: 13, minHeight: 64 },
  rowLine: { position: "absolute", top: 0, left: 69, right: 16, height: 1 },
  badge: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  diamondIcon: { width: 12, height: 12, borderRadius: 2, transform: [{ rotate: "45deg" }] },
  unread: { position: "absolute", right: -1, top: -1, width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
  empty: { marginTop: 18, borderRadius: 22, padding: 22, alignItems: "center", gap: 6 },
  footer: { marginTop: 16, minHeight: 50, borderRadius: 999, borderWidth: 1, paddingHorizontal: 16 },
});
