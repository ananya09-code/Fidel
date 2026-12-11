import { useAudioPlayer } from "expo-audio";
import { useState, type ReactNode } from "react";
import { Alert, Modal, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { learningLanguageCodes, learningLanguages } from "@/lib/languages";
import { hasReminders, proficiencyOptions, reminderTimeInput, validReminderTime, type AccountSettingsDraft } from "./account-settings-state";
import { AccountHeading } from "./ProfileScreen";
import { Button, grow, Icon, IconButton, Label, Press, Problem, Progress, row, Teacher, usePalette } from "./ui";

const appearances = [["light", "Light"], ["dark", "Dark"], ["system", "Device"]] as const;
const interfaceLanguages = ["en", ...learningLanguageCodes] as const;
const proficiencyLevels = Object.keys(proficiencyOptions) as (keyof typeof proficiencyOptions)[];
const languageName = (code: typeof interfaceLanguages[number]) => code === "en" ? "English" : learningLanguages[code].name;
type Pending = "save" | "signOut" | "delete";

export function SettingsScreen({ initial, onSave, onAppearance, onSignOut, onDelete, preview, notifications }: {
  initial: AccountSettingsDraft;
  /** This phone's alarm controls. Without them the section explains where reminders work. */
  notifications?: ReactNode;
  onSave: (settings: AccountSettingsDraft) => Promise<AccountSettingsDraft>;
  onAppearance: (appearance: AccountSettingsDraft["appearance"]) => void;
  onSignOut: () => Promise<void>;
  onDelete: () => Promise<void>;
  preview?: boolean;
}) {
  const color = usePalette();
  const { width } = useWindowDimensions();
  const wide = width > 760;
  const [settings, setSettings] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState<Pending>();
  const [saveError, setSaveError] = useState<Error>();
  const [accountError, setAccountError] = useState<Error>();
  const [audioError, setAudioError] = useState<Error>();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [timeFocused, setTimeFocused] = useState(false);
  const sound = useAudioPlayer(require("../assets/feedback/correct.wav"));
  const disabled = pending !== undefined;
  const showTime = hasReminders(settings);

  function change<K extends keyof AccountSettingsDraft>(key: K, value: AccountSettingsDraft[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
    setSaved(false);
    setSaveError(undefined);
  }

  async function save() {
    if (disabled) return;
    if (showTime && !validReminderTime(settings.reminder_time)) {
      setSaveError(new Error("Enter a reminder time in 24-hour HH:MM format, for example 19:00."));
      return;
    }
    setPending("save"); setSaved(false); setSaveError(undefined);
    try {
      const next = await onSave(validReminderTime(settings.reminder_time) ? settings : { ...settings, reminder_time: initial.reminder_time });
      setSettings(next);
      setSaved(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error : new Error("Couldn’t save your preferences."));
    } finally { setPending(undefined); }
  }

  async function accountAction(action: "signOut" | "delete") {
    if (disabled) return;
    setPending(action); setAccountError(undefined);
    try { await (action === "delete" ? onDelete() : onSignOut()); }
    catch (error) { setAccountError(error instanceof Error ? error : new Error("Couldn’t complete the account action.")); }
    finally { setPending(undefined); }
  }

  async function hearSample() {
    setAudioError(undefined);
    try {
      sound.volume = Math.min(1, settings.sound_volume / 75);
      await sound.seekTo(0);
      sound.play();
    } catch { setAudioError(new Error("Couldn’t play the feedback sound.")); }
  }

  function toggle<K extends "reminders_enabled" | "quiz_notifications_enabled" | "streak_notifications_enabled" | "sound_enabled" | "haptics_enabled">(key: K, title: string, detail: string) {
    const enabled = settings[key];
    return <SettingRow title={title} detail={detail}>
      <Press label={`${title}. ${detail}`} checked={enabled} disabled={disabled} onPress={() => change(key, !enabled)} style={styles.stepper}>
        <View style={[styles.switchTrack, { backgroundColor: enabled ? color.ink : color.line, alignItems: enabled ? "flex-end" : "flex-start" }]}>
          <View style={[styles.switchThumb, { backgroundColor: color.paper }]} />
        </View>
      </Press>
    </SettingRow>;
  }

  return <View style={styles.page}>
    <AccountHeading title="Settings" detail="A routine that feels like yours." action={<Teacher size={46} />} />
    <Section title="Languages" detail="Choose what you’re learning." wide={wide}>
      <SettingRow title="Learning language" detail="Your current course">
        <Select label="Learning language" options={learningLanguageCodes} value={settings.learning_language} optionLabel={languageName} disabled={disabled}
          onChange={(value) => change("learning_language", value)} />
      </SettingRow>
      <SettingRow title="Interface preference" detail="Your saved language preference">
        <Select label="Interface preference" options={interfaceLanguages} value={settings.interface_language} optionLabel={languageName} disabled={disabled}
          onChange={(value) => change("interface_language", value)} />
      </SettingRow>
      <SettingRow title="Your level" detail="Your learning starting point" last>
        <Select label="Your level" options={proficiencyLevels} value={settings.proficiency_level ?? "beginner"}
          optionLabel={(value) => proficiencyOptions[value]} disabled={disabled} onChange={(value) => change("proficiency_level", value)} />
      </SettingRow>
    </Section>
    <Section title="Daily goal" detail="A few words, every day." wide={wide}>
      <View style={styles.inner}>
        <Label size={14}>Words to learn each day</Label>
        <View style={styles.goals}>
          {([5, 10, 15, 20] as const).map((value) => {
            const selected = value === settings.daily_goal_words;
            return <Press key={value} label={`${value} words`} selected={selected} disabled={disabled} onPress={() => change("daily_goal_words", value)}
              style={[row, styles.goal, { width: wide ? "23%" : "48%", borderWidth: selected ? 2 : 1,
                borderColor: selected ? color.gold : color.line, backgroundColor: color.paper }]}>
              <Label size={24}>{value}<Label size={12}> words</Label></Label>
              {selected && <Icon name="check" size={14} />}
            </Press>;
          })}
        </View>
        <Label size={13} muted>{settings.daily_goal_words} new words. One small daily habit.</Label>
      </View>
    </Section>
    <Section title="Make it comfortable" detail="Your time, feedback and appearance." wide={wide}>
      {toggle("reminders_enabled", "Daily word goal", "Remind me when I have words left to learn")}
      {toggle("quiz_notifications_enabled", "Word quiz", "Tell me when a spaced quiz is due")}
      {toggle("streak_notifications_enabled", "Learning streak", "Remind me if I studied yesterday but not today")}
      {showTime && <SettingRow title="Reminder time" detail="A time that suits your day (24-hour)">
        <TextInput accessibilityLabel="Reminder time" accessibilityHint="Enter four digits for hours and minutes" keyboardType="number-pad"
          value={settings.reminder_time} onChangeText={(value) => change("reminder_time", reminderTimeInput(value))}
          editable={!disabled} placeholder="HH:MM" placeholderTextColor={color.muted} onFocus={() => setTimeFocused(true)} onBlur={() => setTimeFocused(false)}
          style={[styles.input, { color: color.ink, borderColor: timeFocused ? color.ink : color.line, backgroundColor: color.panel }]} />
      </SettingRow>}
      {toggle("sound_enabled", "Practice sounds", "Answer and completion cues. Word audio plays separately.")}
      <View style={[styles.inner, { borderBottomWidth: 1, borderColor: color.line }]}>
        <View style={row}><View style={grow}><Label size={14}>Feedback volume</Label><Label size={12} muted>Adjust the answer sounds, not word pronunciation.</Label></View>
          <Label size={13}>{settings.sound_volume}%</Label></View>
        <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
          <Press label="Decrease feedback volume" disabled={disabled || !settings.sound_enabled || settings.sound_volume === 0}
            onPress={() => change("sound_volume", Math.max(0, settings.sound_volume - 5))} style={styles.stepper}><Label size={21}>−</Label></Press>
          <View style={grow}><Progress value={settings.sound_volume} total={100} label="Feedback volume" /></View>
          <Press label="Increase feedback volume" disabled={disabled || !settings.sound_enabled || settings.sound_volume === 100}
            onPress={() => change("sound_volume", Math.min(100, settings.sound_volume + 5))} style={styles.stepper}><Label size={21}>+</Label></Press>
          <Button title="Hear sample" disabled={disabled || !settings.sound_enabled || settings.sound_volume === 0} onPress={() => void hearSample()} style={styles.button} />
        </View>
        {audioError && <Problem error={audioError} />}
      </View>
      {toggle("haptics_enabled", "Touch feedback", "Gentle taps on supported phones. Device settings still apply.")}
      <View style={styles.inner}>
        <Label size={14}>Appearance</Label>
        <View style={[row, { gap: 8 }]}>
          {appearances.map(([value, label]) => {
            const selected = value === settings.appearance;
            return <Press key={value} label={label} selected={selected} disabled={disabled}
              onPress={() => { change("appearance", value); onAppearance(value); }}
              style={[styles.choice, { flex: 1, borderWidth: selected ? 2 : 1, backgroundColor: color.panel, borderColor: selected ? color.gold : color.line }]}>
              <Label size={13}>{label}</Label>
            </Press>;
          })}
        </View>
        <Label size={12} muted>Preview now. Save changes to remember it.</Label>
      </View>
    </Section>
    <View style={wide ? [row, { marginLeft: 204, justifyContent: "space-between" }] : { gap: 12 }}>
      <View style={wide ? grow : undefined} accessibilityLiveRegion="polite"><Label size={13} muted>
        {saved ? preview ? "Your sample preferences are saved for this preview." : "Your preferences are saved." : "Save when you’re happy with your choices."}
      </Label></View>
      <Button title={saved ? "Saved" : "Save changes"} kind="gold" icon={saved ? "check" : undefined}
        busy={pending === "save"} disabled={disabled} onPress={() => void save()} style={styles.button} />
    </View>
    {saveError && <Problem error={saveError} />}
    <Section title="Alarm" detail="A full-screen nudge on this phone." wide={wide}>
      {notifications ?? <SettingRow title="This device" detail={preview ? "Sign in on the Android app to set a full-screen alarm."
        : "The full-screen alarm needs the Android Fidel app. Reminders still reach a web device where you enabled them."} last />}
    </Section>
    <Section title="Account" detail="Your account and this device." wide={wide}>
      <SettingRow title="Sign out" detail="End your session on this device">
        <Button title="Sign out" busy={pending === "signOut"} disabled={disabled} onPress={() => void accountAction("signOut")} style={styles.button} />
      </SettingRow>
      <Press label="Delete account" expanded={deleteOpen} onPress={() => setDeleteOpen(!deleteOpen)} disabled={disabled} style={[row, { minHeight: 52 }]}>
        <Label size={14} style={{ color: color.error }}>Delete account</Label><Chevron expanded={deleteOpen} />
      </Press>
      {deleteOpen && <View style={{ gap: 12, paddingBottom: 16 }}>
        <Label size={13} muted>Permanently delete your Clerk account and Fidel profile. This cannot be undone.</Label>
        <Press label="Confirm delete account" disabled={disabled} onPress={() => Alert.alert("Delete your account?",
          preview ? "This is a sample account for the design preview." : "This permanently removes your Fidel account and learning data. This cannot be undone.",
          [{ text: "Cancel", style: "cancel" }, { text: "Delete account", style: "destructive", onPress: () => void accountAction("delete") }])}
          style={[styles.choice, { borderColor: color.line, alignSelf: "flex-start" }]}>
          <Label size={14} style={{ color: color.error }}>{pending === "delete" ? "Deleting…" : "Delete account"}</Label>
        </Press>
      </View>}
      {accountError && <Problem error={accountError} />}
    </Section>
  </View>;
}

function Section({ title, detail, wide, children }: { title: string; detail: string; wide: boolean; children: ReactNode }) {
  const color = usePalette();
  return <View style={wide ? [row, { alignItems: "flex-start", gap: 24 }] : { gap: 12 }}>
    <View style={[{ gap: 5 }, wide && { width: 180, paddingTop: 16 }]}>
      <Label strong size={15}>{title}</Label><Label muted size={13}>{detail}</Label>
    </View>
    <View style={[styles.panel, { backgroundColor: color.tint }, wide && grow]}>{children}</View>
  </View>;
}

export function SettingRow({ title, detail, children, last }: { title: string; detail: string; children?: ReactNode; last?: boolean }) {
  const color = usePalette();
  return <View style={[row, styles.settingRow, { borderBottomWidth: last ? 0 : 1, borderColor: color.line }]}>
    <View style={[grow, { gap: 4 }]}><Label size={14}>{title}</Label><Label size={12} muted>{detail}</Label></View>
    {children}
  </View>;
}

function Select<T extends string>({ label, options, value, disabled, optionLabel, onChange }: {
  label: string; options: readonly T[]; value: T; disabled: boolean; optionLabel: (value: T) => string; onChange: (value: T) => void;
}) {
  const color = usePalette();
  const [open, setOpen] = useState(false);
  return <>
    <Press label={`${label}, ${optionLabel(value)}`} expanded={open} disabled={disabled} onPress={() => setOpen(true)}
      style={[row, styles.select, { borderColor: color.line, backgroundColor: color.panel }]}>
      <Label size={13} style={grow}>{optionLabel(value)}</Label><Chevron />
    </Press>
    {open && <Modal transparent onRequestClose={() => setOpen(false)}>
      <View style={styles.overlay}><View accessibilityViewIsModal onAccessibilityEscape={() => setOpen(false)} style={[styles.modal, { backgroundColor: color.panel }]}>
        <View style={row}><Label strong style={grow}>{label}</Label><IconButton name="close" label="Close options" onPress={() => setOpen(false)} /></View>
        {options.map((option) => <Press key={option} label={optionLabel(option)} selected={value === option}
          onPress={() => { onChange(option); setOpen(false); }} style={[row, styles.option, value === option && { backgroundColor: color.tint }]}>
          <Label style={grow}>{optionLabel(option)}</Label>{value === option && <Icon name="check" size={16} />}
        </Press>)}
      </View></View>
    </Modal>}
  </>;
}

function Chevron({ expanded = false }: { expanded?: boolean }) {
  const color = usePalette();
  return <View style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}><Icon name="chevron" size={15} tint={color.muted} /></View>;
}

const styles = StyleSheet.create({
  page: { gap: 24 },
  panel: { borderRadius: 8, paddingHorizontal: 20 },
  settingRow: { paddingVertical: 16, minHeight: 62, gap: 12 },
  inner: { paddingVertical: 16, gap: 12 },
  goals: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
  goal: { justifyContent: "center", minHeight: 60, borderRadius: 6, gap: 4 },
  choice: { justifyContent: "center", alignItems: "center", minHeight: 44, borderRadius: 6, borderWidth: 1, paddingHorizontal: 10 },
  select: { minHeight: 44, width: 132, borderRadius: 6, borderWidth: 1, paddingHorizontal: 8, gap: 4 },
  input: { minHeight: 44, minWidth: 90, paddingHorizontal: 10, borderRadius: 6, borderWidth: 1, fontSize: 14, fontFamily: "Manrope" },
  stepper: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  switchTrack: { width: 40, height: 24, borderRadius: 12, padding: 3, justifyContent: "center" },
  switchThumb: { width: 18, height: 18, borderRadius: 9 },
  button: { minHeight: 44, borderRadius: 6 },
  overlay: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: "rgba(0,0,0,0.38)" },
  modal: { width: "100%", maxWidth: 440, alignSelf: "center", borderRadius: 8, padding: 12 },
  option: { minHeight: 48, borderRadius: 6, paddingHorizontal: 12 },
});
