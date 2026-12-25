import { StyleSheet, View } from "react-native";
import { grow, Icon, Press, row, Teacher, usePalette, Text } from "../ui";
import { t } from "../i18n/translate";

/**
 * The learner app bar: the Fidel mark and the bell. The bell opens the notifications page and shows a
 * gold dot when a reminder arrived since the page was last opened. Account actions live on the Me tab.
 */
export function AppHeader({ onHome, onNotifications, unread = false }: {
  onHome: () => void;
  onNotifications: () => void;
  unread?: boolean;
}) {
  const color = usePalette();
  return <View style={[row, styles.bar]}>
    <Press label={t("Fidel home")} onPress={onHome} style={[row, styles.wordmark]}>
      <Teacher size={27} />
      <Text style={[styles.wordmarkText, { color: color.ink }]}>Fidel<Text style={{ color: color.gold }}>.</Text></Text>
    </Press>
    <View style={grow} />
    <Press label={unread ? t("Notifications, new reminders") : t("Notifications")} onPress={onNotifications} style={styles.iconButton}>
      <Icon name="bell" size={21} />
      {unread && <View style={[styles.dot, { backgroundColor: color.gold, borderColor: color.frame }]} />}
    </Press>
  </View>;
}

const styles = StyleSheet.create({
  bar: { minHeight: 54, gap: 2 },
  wordmark: { gap: 6, minHeight: 44, paddingRight: 6 },
  wordmarkText: { fontFamily: "Merriweather", fontSize: 21, letterSpacing: -0.5 },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 9, right: 10, width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
});
