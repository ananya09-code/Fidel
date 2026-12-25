import { useCallback, useEffect, useState } from "react";
import { AppState, StyleSheet, TextInput, View } from "react-native";
import { reminderTimeInput, validReminderTime } from "../profile/account-settings-state";
import { daysLabel, ringsOn, toggleDay, WEEKDAYS } from "./alarmPlan";
import {
  alarmAccess, cancelAlarms, openExactAlarmSettings, openFullScreenIntentSettings, requestNotifications, snooze,
  type AlarmAccess,
} from "./alarms";
import { saveAlarm, useAlarmSettings, type AlarmSettings as Settings } from "./alarmStore";
import { SettingRow } from "../profile/SettingsScreen";
import { Button, grow, Label, Loading, Press, Problem, row, usePalette } from "../ui";
import { t } from "../i18n/translate";

/** Re-reads Android's permission state whenever the learner comes back from Settings. */
function useAlarmAccess() {
  const [access, setAccess] = useState<AlarmAccess>();
  const refresh = useCallback(() => { void alarmAccess().then(setAccess).catch(() => undefined); }, []);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") refresh(); });
    return () => sub.remove();
  }, [refresh]);
  return access;
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  const color = usePalette();
  return <Press label={label} checked={on} onPress={() => onChange(!on)} style={styles.stepper}>
    <View style={[styles.switchTrack, { backgroundColor: on ? color.ink : color.line, alignItems: on ? "flex-end" : "flex-start" }]}>
      <View style={[styles.switchThumb, { backgroundColor: color.paper }]} />
    </View>
  </Press>;
}

/** This phone's alarm. Settings are saved on the device for the signed-in account. */
export function AlarmSettings({ userId, fallbackTime }: { userId: string; fallbackTime?: string }) {
  const color = usePalette();
  const settings = useAlarmSettings(userId, fallbackTime);
  const access = useAlarmAccess();
  const [time, setTime] = useState<string>();
  const [error, setError] = useState<Error>();
  const [tested, setTested] = useState(false);
  if (!settings) return <Loading label={t("Loading alarm")} />;
  const shownTime = time ?? settings.time;

  async function change(update: Partial<Settings>) {
    setError(undefined);
    try {
      await saveAlarm(userId, { ...settings!, ...update });
      if (update.enabled === false) await cancelAlarms();
      if (update.enabled && access && !access.notifications) await requestNotifications();
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error("Couldn’t save the alarm on this phone."));
    }
  }

  return <>
    <SettingRow title={t("Full-screen alarm")} detail={t("Rings until you snooze or stop it, even when the phone is locked")} last={!settings.enabled}>
      <Switch label={t("Full-screen alarm")} on={settings.enabled} onChange={(enabled) => void change({ enabled })} />
    </SettingRow>
    {settings.enabled && <>
      <SettingRow title={t("Alarm time")} detail={t("24-hour, on this phone’s clock")}>
        <TextInput accessibilityLabel={t("Alarm time")} keyboardType="number-pad" value={shownTime} placeholder={t("HH:MM")} placeholderTextColor={color.muted}
          onChangeText={(value) => setTime(reminderTimeInput(value))}
          onBlur={() => { if (time && validReminderTime(time)) void change({ time }); else setTime(undefined); }}
          style={[styles.input, { color: color.ink, borderColor: validReminderTime(shownTime) ? color.line : color.error, backgroundColor: color.panel }]} />
      </SettingRow>
      <View style={[styles.inner, { borderBottomWidth: 1, borderColor: color.line }]}>
        <Label size={14}>{t("Days")}</Label>
        <View style={[row, { flexWrap: "wrap", gap: 6 }]}>
          {WEEKDAYS.map((day, index) => {
            const on = ringsOn(settings.days, index);
            return <Press key={day} label={`${t(day)}, ${on ? t("on") : t("off")}`} selected={on} onPress={() => void change({ days: toggleDay(settings.days, index) })}
              style={[styles.day, { borderWidth: on ? 2 : 1, borderColor: on ? color.gold : color.line, backgroundColor: color.panel }]}>
              <Label size={12} strong={on}>{t(day)}</Label>
            </Press>;
          })}
        </View>
        <Label size={12} muted>{t("{days}. Skipped once today’s word goal is done.", { days: daysLabel(settings.days) })}</Label>
      </View>
      <View style={[styles.inner, { borderBottomWidth: 1, borderColor: color.line }]}>
        <Label size={14}>{t("Snooze")}</Label>
        <View style={[row, { gap: 8 }]}>
          {([5, 10, 15] as const).map((value) => {
            const selected = settings.snooze === value;
            return <Press key={value} label={t("{minutes} minutes", { minutes: value })} selected={selected} onPress={() => void change({ snooze: value })}
              style={[styles.choice, { flex: 1, borderWidth: selected ? 2 : 1, borderColor: selected ? color.gold : color.line, backgroundColor: color.panel }]}>
              <Label size={13}>{t("{minutes} min", { minutes: value })}</Label>
            </Press>;
          })}
        </View>
      </View>
      {access && <>
        <SettingRow title={t("Notifications")} detail={access.notifications ? t("Allowed") : t("Needed for the alarm to ring.")}>
          {access.notifications ? <Label size={13} style={{ color: color.success }}>{t("On")}</Label> :
            <Button title={t("Turn on")} onPress={() => void requestNotifications()} style={styles.button} />}
        </SettingRow>
        <SettingRow title={t("Alarms & reminders")} detail={access.exactAlarms ? t("Allowed") : t("Lets the alarm ring at the exact time.")}>
          {access.exactAlarms ? <Label size={13} style={{ color: color.success }}>{t("On")}</Label> :
            <Button title={t("Turn on")} onPress={() => void openExactAlarmSettings()} style={styles.button} />}
        </SettingRow>
        <SettingRow title={t("Full-screen notifications")} detail={access.fullScreen ? t("Allowed") : t("Lets the alarm cover the screen. Without it you get a normal notification.")}>
          {access.fullScreen ? <Label size={13} style={{ color: color.success }}>{t("On")}</Label> :
            <Button title={t("Turn on")} onPress={openFullScreenIntentSettings} style={styles.button} />}
        </SettingRow>
      </>}
      <View style={styles.inner}>
        <Label size={12} muted>{t("While the phone is unlocked and in use, Android shows the alarm as a banner at the top instead.")}</Label>
        <View style={[row, { flexWrap: "wrap" }]}>
          <View style={grow}><Label size={13}>{tested ? t("The test alarm rings in about a minute.") : t("Check it works on this phone.")}</Label></View>
          <Button title={t("Test: ring in 1 minute")} disabled={tested} onPress={() => { setTested(true); void snooze(1); }} style={styles.button} />
        </View>
      </View>
    </>}
    {error && <Problem error={error} />}
  </>;
}

const styles = StyleSheet.create({
  inner: { paddingVertical: 16, gap: 12 },
  day: { minWidth: 44, minHeight: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  choice: { justifyContent: "center", alignItems: "center", minHeight: 44, borderRadius: 6, paddingHorizontal: 10 },
  input: { minHeight: 44, minWidth: 90, paddingHorizontal: 10, borderRadius: 6, borderWidth: 1, fontSize: 14, fontFamily: "Manrope" },
  stepper: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  switchTrack: { width: 40, height: 24, borderRadius: 12, padding: 3, justifyContent: "center" },
  switchThumb: { width: 18, height: 18, borderRadius: 9 },
  button: { minHeight: 44, borderRadius: 6 },
});
