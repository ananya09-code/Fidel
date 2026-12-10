import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Image, Modal, Pressable, StyleSheet, Text, View, useAnimatedValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getNotificationInbox, type NotificationInboxItem } from "@/lib/api/notifications";
import type { ApiToken } from "./api";
import { FeedbackControl } from "./FeedbackControl";
import { useReducedLessonMotion } from "./lesson-motion";
import { grow, Icon, Label, Press, row, Teacher, usePalette, type IconName } from "./ui";

export type HeaderAccount = { name: string; email?: string; imageUrl?: string };
export type ReminderDestination = "Home" | "Review" | "Learn";

// Same wording and destinations as the web NotificationMenu.
const reminderCopy = {
  goal: { title: "Daily word goal", detail: "A few words were waiting for you.", destination: "Home" },
  quiz: { title: "Word quiz", detail: "A spaced quiz was ready to practise.", destination: "Review" },
  streak: { title: "Learning streak", detail: "A short lesson could keep your streak going.", destination: "Learn" },
} as const satisfies Record<NotificationInboxItem["kind"], { title: string; detail: string; destination: ReminderDestination }>;

const dayLabel = (value: string) => new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${value}T12:00:00`));
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "F";

/** The learner app bar: wordmark, learning language, feedback, notifications and the account menu, as on the web. */
export function AppHeader({ token, language, account, feedbackPath, onHome, onProfile, onSettings, onTour, onSignOut, onReminder }: {
  token?: ApiToken;
  language?: string;
  account: HeaderAccount;
  feedbackPath: string;
  onHome: () => void;
  onProfile: () => void;
  onSettings: () => void;
  onTour: () => void;
  onSignOut: () => void;
  onReminder: (destination: ReminderDestination) => void;
}) {
  const color = usePalette();
  const [menu, setMenu] = useState<"notifications" | "account">();
  const close = () => setMenu(undefined);
  const then = (action: () => void) => () => { close(); action(); };

  return <View style={[row, styles.bar]}>
    <Press label="Fidel home" onPress={onHome} style={[row, styles.wordmark]}>
      <Teacher size={27} />
      <Text style={[styles.wordmarkText, { color: color.ink }]}>Fidel<Text style={{ color: color.gold }}>.</Text></Text>
    </Press>
    <View style={grow} />
    <FeedbackControl token={token} pagePath={feedbackPath} />
    <Press label="Notifications" expanded={menu === "notifications"} onPress={() => setMenu("notifications")} style={styles.iconButton}>
      <Icon name="bell" size={21} />
    </Press>
    <Press label="Open profile menu" expanded={menu === "account"} onPress={() => setMenu("account")} style={[row, styles.account]}>
      <Avatar account={account} />
      <View style={{ transform: [{ rotate: menu === "account" ? "180deg" : "0deg" }] }}><Icon name="chevron" size={13} tint={color.muted} /></View>
    </Press>

    <Menu open={menu === "notifications"} onClose={close} label="Notifications">
      <NotificationList token={token} open={menu === "notifications"} onReminder={(destination) => { close(); onReminder(destination); }} />
      <Divider />
      <MenuRow label="Notification settings" onPress={then(onSettings)} />
    </Menu>

    <Menu open={menu === "account"} onClose={close} label="Profile menu">
      <View style={styles.menuHeading}>
        <Label strong size={15} numberOfLines={1}>{account.name}</Label>
        {account.email && <Label muted size={12} numberOfLines={1}>{account.email}</Label>}
        {language && <Label muted size={12}>Learning {language}</Label>}
      </View>
      <Divider />
      <MenuRow icon="profile" label="My profile" onPress={then(onProfile)} />
      <MenuRow icon="settings" label="Settings" onPress={then(onSettings)} />
      <Divider />
      <MenuRow icon="help" label="Take the tour" onPress={then(onTour)} />
      <Divider />
      <MenuRow icon="logout" label="Sign out" onPress={then(onSignOut)} />
    </Menu>
  </View>;
}

function Avatar({ account }: { account: HeaderAccount }) {
  const color = usePalette();
  const [failed, setFailed] = useState(false);
  return <View style={[styles.avatar, { backgroundColor: color.tint, borderColor: color.line }]}>
    {account.imageUrl && !failed ? <Image accessible={false} source={{ uri: account.imageUrl }} onError={() => setFailed(true)} style={styles.avatarImage} /> :
      <Label strong size={12}>{initials(account.name)}</Label>}
  </View>;
}

function NotificationList({ token, open, onReminder }: { token?: ApiToken; open: boolean; onReminder: (destination: ReminderDestination) => void }) {
  const color = usePalette();
  const inbox = useQuery({
    queryKey: ["notification-inbox"],
    queryFn: ({ signal }) => getNotificationInbox(token!, signal),
    enabled: open && !!token,
    staleTime: 60_000,
    retry: false,
  });
  return <>
    <View style={styles.menuHeading}>
      <Label strong size={15}>Notifications</Label>
      <Label muted size={12}>Recent reminders sent to your devices</Label>
    </View>
    <Divider />
    {!token ? <Label muted size={13} style={styles.state}>No reminders in this design preview. Your recent reminders will appear here.</Label> :
      inbox.isPending ? <View style={[row, styles.state]} accessibilityRole="progressbar" accessibilityLabel="Loading reminders">
        <ActivityIndicator color={color.gold} /><Label muted size={13}>Loading reminders</Label>
      </View> :
      inbox.isError ? <Press label="Couldn’t load reminders. Try again" onPress={() => void inbox.refetch()} style={styles.state}>
        <Label size={13}>Couldn’t load reminders · <Label size={13} strong>Try again</Label></Label>
      </Press> :
      inbox.data.items.length ? inbox.data.items.map((item) => {
        const copy = reminderCopy[item.kind];
        return <Press key={`${item.local_date}-${item.kind}`} label={`${copy.title}. ${copy.detail} ${dayLabel(item.local_date)}`}
          onPress={() => onReminder(copy.destination)} style={[row, styles.reminder]}>
          <View style={[styles.reminderMark, { backgroundColor: color.gold }]} />
          <View style={grow}><Label strong size={13}>{copy.title}</Label><Label muted size={12}>{copy.detail}</Label></View>
          <Label muted size={11}>{dayLabel(item.local_date)}</Label>
        </Press>;
      }) :
      <Label muted size={13} style={styles.state}>No reminders sent yet. Your recent reminders will appear here.</Label>}
  </>;
}

/** A small dropdown anchored under the header's right edge, like the web menus. */
function Menu({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const color = usePalette();
  const insets = useSafeAreaInsets();
  const reduced = useReducedLessonMotion();
  const enter = useAnimatedValue(0);
  useEffect(() => {
    if (!open) return;
    enter.setValue(reduced ? 1 : 0);
    if (!reduced) Animated.timing(enter, { toValue: 1, duration: 160, useNativeDriver: true }).start();
  }, [open, enter, reduced]);
  if (!open) return null;
  return <Modal transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
    <Pressable accessibilityLabel={`Close ${label.toLowerCase()}`} style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={onClose} />
    <Animated.View accessibilityViewIsModal onAccessibilityEscape={onClose} style={[styles.menu, {
      top: insets.top + 54, backgroundColor: color.panel, borderColor: color.line, opacity: enter,
      transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }],
    }]}>{children}</Animated.View>
  </Modal>;
}

function MenuRow({ icon, label, onPress }: { icon?: IconName; label: string; onPress: () => void }) {
  return <Press label={label} onPress={onPress} style={[row, styles.menuRow]}>
    {icon && <Icon name={icon} size={17} />}
    <Label size={14}>{label}</Label>
  </Press>;
}

function Divider() {
  const color = usePalette();
  return <View style={[styles.divider, { backgroundColor: color.line }]} />;
}

const styles = StyleSheet.create({
  bar: { minHeight: 54, gap: 2 },
  wordmark: { gap: 6, minHeight: 44, paddingRight: 6 },
  wordmarkText: { fontFamily: "Merriweather", fontSize: 21, letterSpacing: -0.5 },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  account: { minHeight: 44, paddingLeft: 4, gap: 3 },
  avatar: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  avatarImage: { width: "100%", height: "100%" },
  backdrop: { backgroundColor: "rgba(13, 33, 25, 0.18)" },
  menu: { position: "absolute", right: 12, width: 300, maxWidth: "92%", borderRadius: 12, borderWidth: 1, paddingVertical: 6,
    shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  menuHeading: { paddingHorizontal: 14, paddingVertical: 8, gap: 1 },
  menuRow: { minHeight: 46, paddingHorizontal: 14, gap: 11 },
  divider: { height: 1, marginVertical: 4 },
  state: { paddingHorizontal: 14, paddingVertical: 12, gap: 9 },
  reminder: { minHeight: 56, paddingHorizontal: 14, paddingVertical: 8, gap: 10 },
  reminderMark: { width: 7, height: 7, borderRadius: 4 },
});
