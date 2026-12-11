import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Modal, Pressable, StyleSheet, Text, View, useAnimatedValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getNotificationInbox, type NotificationInboxItem } from "@/lib/api/notifications";
import type { ApiToken } from "./api";
import { useReducedLessonMotion } from "./lesson-motion";
import { grow, Icon, Label, Press, row, Teacher, usePalette, type IconName } from "./ui";

export type ReminderDestination = "Home" | "Review" | "Learn";

// Same wording and destinations as the web NotificationMenu.
const reminderCopy = {
  goal: { title: "Daily word goal", detail: "A few words were waiting for you.", destination: "Home" },
  quiz: { title: "Word quiz", detail: "A spaced quiz was ready to practise.", destination: "Review" },
  streak: { title: "Learning streak", detail: "A short lesson could keep your streak going.", destination: "Learn" },
} as const satisfies Record<NotificationInboxItem["kind"], { title: string; detail: string; destination: ReminderDestination }>;

const dayLabel = (value: string) => new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${value}T12:00:00`));

/**
 * The learner app bar: the Fidel mark and notifications. Account actions (settings, feedback,
 * the tour and sign out) live on the Me tab, so the bar stays quiet.
 */
export function AppHeader({ token, onHome, onSettings, onReminder }: {
  token?: ApiToken;
  onHome: () => void;
  onSettings: () => void;
  onReminder: (destination: ReminderDestination) => void;
}) {
  const color = usePalette();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return <View style={[row, styles.bar]}>
    <Press label="Fidel home" onPress={onHome} style={[row, styles.wordmark]}>
      <Teacher size={27} />
      <Text style={[styles.wordmarkText, { color: color.ink }]}>Fidel<Text style={{ color: color.gold }}>.</Text></Text>
    </Press>
    <View style={grow} />
    <Press label="Notifications" expanded={open} onPress={() => setOpen(true)} style={styles.iconButton}>
      <Icon name="bell" size={21} />
    </Press>

    <Menu open={open} onClose={close} label="Notifications">
      <NotificationList token={token} open={open} onReminder={(destination) => { close(); onReminder(destination); }} />
      <Divider />
      <MenuRow label="Notification settings" onPress={() => { close(); onSettings(); }} />
    </Menu>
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
