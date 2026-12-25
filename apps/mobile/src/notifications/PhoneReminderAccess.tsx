import { useCallback, useEffect, useState } from "react";
import { AppState, StyleSheet } from "react-native";
import { requestNotifications } from "../alarms/alarms";
import { notificationsAllowed } from "./reminders";
import { SettingRow } from "../profile/SettingsScreen";
import { Button, Label, usePalette } from "../ui";
import { t } from "../i18n/translate";

/** Whether Android lets Fidel show reminders on this phone, re-read when the learner comes back from Settings. */
export function PhoneReminderAccess() {
  const color = usePalette();
  const [allowed, setAllowed] = useState<boolean>();
  const refresh = useCallback(() => { void notificationsAllowed().then(setAllowed).catch(() => undefined); }, []);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") refresh(); });
    return () => sub.remove();
  }, [refresh]);
  if (allowed === undefined) return null;
  return <SettingRow title={t("On this phone")} detail={allowed ? t("Reminders show as notifications.") : t("Allow notifications to get reminders here.")} last>
    {allowed ? <Label size={13} style={{ color: color.success }}>{t("On")}</Label> :
      <Button title={t("Turn on")} onPress={() => void requestNotifications().then(refresh)} style={styles.button} />}
  </SettingRow>;
}

const styles = StyleSheet.create({ button: { minHeight: 44, borderRadius: 6 } });
