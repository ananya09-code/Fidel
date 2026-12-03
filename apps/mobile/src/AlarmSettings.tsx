import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { AppState, View } from "react-native";
import { updatePreferences, type UserPreferences } from "@/lib/api/preferences";
import type { ApiToken } from "./api";
import { Options, SettingsSection, ToggleRow } from "./AccountScreens";
import { daysLabel, ringsOn, toggleDay, WEEKDAYS } from "./alarmPlan";
import {
  alarmAccess, cancelAlarms, openExactAlarmSettings, openFullScreenIntentSettings, requestNotifications, snooze,
  type AlarmAccess,
} from "./alarms";
import { Button, Label, Press, Problem, row, grow, usePalette } from "./ui";

type AlarmUpdate = Partial<Pick<UserPreferences, "alarm_enabled" | "alarm_days" | "alarm_snooze_minutes">>;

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

function AccessRow({ title, detail, granted, onFix }: { title: string; detail: string; granted: boolean; onFix: () => void }) {
  const color = usePalette();
  return <View style={[row, { borderTopWidth: 1, borderColor: color.line, paddingTop: 12, alignItems: "flex-start" }]}>
    <View style={grow}>
      <Label size={13} strong>{title}</Label>
      <Label muted size={11}>{granted ? "Allowed" : detail}</Label>
    </View>
    {granted ? <Label size={12} style={{ color: color.success }}>✓ On</Label> : <Button title="Turn on" onPress={onFix} />}
  </View>;
}

export function AlarmSettings({ token, prefs }: { token: ApiToken; prefs: UserPreferences }) {
  const color = usePalette();
  const client = useQueryClient();
  const access = useAlarmAccess();
  const save = useMutation({
    mutationFn: (update: AlarmUpdate) => updatePreferences(token, update),
    // The app reschedules alarms whenever saved preferences change.
    onSuccess: (result) => client.setQueryData(["preferences"], result),
  });
  const [tested, setTested] = useState(false);
  const enabled = prefs.alarm_enabled;
  const change = (update: AlarmUpdate) => { if (!save.isPending) save.mutate(update); };

  return <SettingsSection title="Alarm" detail="A full-screen nudge at your time.">
    <ToggleRow title="Full-screen alarm" detail={`Rings at ${prefs.reminder_time} on the days you choose, until you snooze or stop it`}
      enabled={enabled} onChange={(alarm_enabled) => {
        change({ alarm_enabled });
        if (alarm_enabled && access && !access.notifications) void requestNotifications();
        if (!alarm_enabled) void cancelAlarms();
      }} />
    {enabled && <>
      <View style={{ gap: 8, borderTopWidth: 1, borderColor: color.line, paddingTop: 12 }}>
        <Label size={13}>Days</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {WEEKDAYS.map((day, index) => {
            const on = ringsOn(prefs.alarm_days, index);
            return <Press key={day} label={`${day}, ${on ? "on" : "off"}`} selected={on} disabled={save.isPending}
              onPress={() => change({ alarm_days: toggleDay(prefs.alarm_days, index) })}
              style={{ minWidth: 44, minHeight: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center",
                borderColor: on ? color.gold : color.line, backgroundColor: on ? color.tint : color.panel }}>
              <Label size={12} strong={on}>{day}</Label>
            </Press>;
          })}
        </View>
        <Label muted size={11}>{daysLabel(prefs.alarm_days)}. The time comes from Reminder time above.</Label>
      </View>
      <View style={{ gap: 8, borderTopWidth: 1, borderColor: color.line, paddingTop: 12 }}>
        <Label size={13}>Snooze</Label>
        <Options inline items={([5, 10, 15] as const).map((value) => ({ value, label: `${value} min` }))}
          value={prefs.alarm_snooze_minutes} onChoose={(alarm_snooze_minutes) => change({ alarm_snooze_minutes })} />
      </View>
      {access && <>
        <AccessRow title="Notifications" detail="Needed for the alarm to ring." granted={access.notifications}
          onFix={() => void requestNotifications()} />
        <AccessRow title="Alarms & reminders" detail="Lets the alarm ring at the exact time." granted={access.exactAlarms}
          onFix={() => void openExactAlarmSettings()} />
        <AccessRow title="Full-screen notifications" detail="Lets the alarm cover the screen. Without it you get a normal notification."
          granted={access.fullScreen} onFix={openFullScreenIntentSettings} />
      </>}
      <Label muted size={11}>If your phone is unlocked and in use, Android shows the alarm as a banner at the top instead.</Label>
      <Button title={tested ? "Test alarm set for 1 minute" : "Test: ring in 1 minute"} disabled={tested}
        onPress={() => { setTested(true); void snooze(1); }} />
    </>}
    {save.error && <Problem error={save.error} />}
  </SettingsSection>;
}
