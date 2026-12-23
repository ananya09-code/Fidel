import { useAudioPlayer } from "expo-audio";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { learningLanguageCodes, learningLanguages } from "@/lib/languages";
import { hasReminders, proficiencyOptions, proficiencyShort, reminderTimeInput, validReminderTime, type AccountSettingsDraft } from "./account-settings-state";
import { Button, grow, Icon, Label, Press, Problem, Progress, row, usePalette } from "../ui";
import { authPrivacyUrl, authTermsUrl } from "../auth/auth-flow";

const appearances = { light: "Light", dark: "Dark", system: "Device" } as const;
const interfaceLanguages = ["en", ...learningLanguageCodes] as const;
const proficiencyLevels = Object.keys(proficiencyOptions) as (keyof typeof proficiencyOptions)[];
const goals = [5, 10, 15, 20] as const;
const languageName = (code: typeof interfaceLanguages[number]) => code === "en" ? "English" : learningLanguages[code].name;
type Sheet = "language" | "interface" | "level" | "goal" | "time" | "appearance" | "volume";
type Toggle = "reminders_enabled" | "quiz_notifications_enabled" | "streak_notifications_enabled" | "sound_enabled" | "haptics_enabled";
type Status = "idle" | "saving" | "saved" | "error";

/** Settings as grouped list rows. Every change saves on its own; the status line only says "Saved" after the server confirms. */
export function SettingsScreen({ initial, onSave, onAppearance, onSignOut, onDelete, preview, notifications, phoneReminders }: {
  initial: AccountSettingsDraft;
  /** Whether this phone may show reminders, when the device supports them. */
  phoneReminders?: ReactNode;
  /** This phone's full-screen alarm controls, when the device supports them. */
  notifications?: ReactNode;
  onSave: (settings: AccountSettingsDraft) => Promise<AccountSettingsDraft>;
  onAppearance: (appearance: AccountSettingsDraft["appearance"]) => void;
  onSignOut: () => Promise<void>;
  onDelete: () => Promise<void>;
  preview?: boolean;
}) {
  const color = usePalette();
  const [settings, setSettings] = useState(initial);
  const [status, setStatus] = useState<Status>("idle");
  const [saveError, setSaveError] = useState<Error>();
  const [account, setAccount] = useState<"signOut" | "delete">();
  const [accountError, setAccountError] = useState<Error>();
  const [sheet, setSheet] = useState<Sheet>();
  const latest = useRef(initial);
  const saving = useRef(false);
  const queued = useRef(false);
  const locked = account !== undefined;

  // Saves run one at a time; a change made mid-save is sent as soon as the current one finishes.
  async function flush() {
    if (saving.current) { queued.current = true; return; }
    saving.current = true;
    setStatus("saving"); setSaveError(undefined);
    try {
      do {
        queued.current = false;
        const next = await onSave(latest.current);
        if (!queued.current) { latest.current = next; setSettings(next); }
      } while (queued.current);
      setStatus("saved");
    } catch (error) {
      setStatus("error");
      setSaveError(error instanceof Error ? error : new Error("Couldn’t save your settings."));
    } finally { saving.current = false; }
  }

  function change<K extends keyof AccountSettingsDraft>(key: K, value: AccountSettingsDraft[K]) {
    const next = { ...latest.current, [key]: value };
    latest.current = next;
    setSettings(next);
    void flush();
  }

  async function accountAction(action: "signOut" | "delete") {
    if (locked) return;
    setAccount(action); setAccountError(undefined);
    try { await (action === "delete" ? onDelete() : onSignOut()); }
    catch (error) { setAccountError(error instanceof Error ? error : new Error("Couldn’t complete the account action.")); }
    finally { setAccount(undefined); }
  }

  const toggle = (key: Toggle, title: string, detail?: string, last?: boolean) =>
    <SwitchRow title={title} detail={detail} value={settings[key]} disabled={locked} last={last} onChange={(value) => change(key, value)} />;
  const reminders = hasReminders(settings);

  return <View style={{ gap: 6, width: "100%", maxWidth: 640, alignSelf: "center" }}>
    <View accessibilityLiveRegion="polite" style={[row, styles.status]}>
      {status === "saving" ? <><ActivityIndicator size="small" color={color.muted} /><Label muted size={12}>Saving…</Label></> :
        status === "saved" ? <><Icon name="check" size={14} tint={color.success} /><Label size={12} style={{ color: color.success }}>{preview ? "Saved for this preview" : "Saved"}</Label></> :
        status === "error" ? <Label size={12} style={{ color: color.error }}>Not saved</Label> :
        <Label muted size={12}>Changes save as you go.</Label>}
    </View>
    {saveError && <Problem error={saveError} retry={() => void flush()} />}

    <Group title="Learning">
      <ValueRow title="Language" value={learningLanguages[settings.learning_language].name} disabled={locked} onPress={() => setSheet("language")} />
      <ValueRow title="Level" value={proficiencyShort[settings.proficiency_level ?? "beginner"]} disabled={locked} onPress={() => setSheet("level")} />
      <ValueRow title="Daily goal" value={`${settings.daily_goal_words} words`} disabled={locked} onPress={() => setSheet("goal")} />
      <ValueRow title="App language" value={languageName(settings.interface_language)} disabled={locked} onPress={() => setSheet("interface")} last />
    </Group>

    <Group title="Reminders" note={phoneReminders ? "One a day at most, and none once today’s goal is done. They also reach a web device where you turned them on. On days the alarm rings, you get the alarm instead." : "Reminders are sent through Fidel on the web for now."}>
      {toggle("reminders_enabled", "Daily word goal", "When you still have words left today")}
      {toggle("streak_notifications_enabled", "Streak saver", "If you studied yesterday but not yet today")}
      {toggle("quiz_notifications_enabled", "Quiz is due", "When a spaced quiz is ready", !reminders)}
      {reminders && <ValueRow title="Reminder time" value={settings.reminder_time} disabled={locked} onPress={() => setSheet("time")} last={!phoneReminders} />}
      {reminders && phoneReminders}
    </Group>

    {notifications && <Group title="Alarm" note="Rings full screen on this phone, even when it’s locked.">{notifications}</Group>}

    <Group title="App">
      <ValueRow title="Appearance" value={appearances[settings.appearance]} disabled={locked} onPress={() => setSheet("appearance")} />
      {toggle("sound_enabled", "Practice sounds", "Answer and completion cues")}
      {settings.sound_enabled && <ValueRow title="Sound volume" value={`${settings.sound_volume}%`} disabled={locked} onPress={() => setSheet("volume")} />}
      {toggle("haptics_enabled", "Touch feedback", "Gentle taps on supported phones", true)}
    </Group>

    <Group title="About">
      <ValueRow title="Privacy Policy" onPress={() => void openPolicy(authPrivacyUrl)} />
      <ValueRow title="Terms of Use" onPress={() => void openPolicy(authTermsUrl)} last />
    </Group>

    <Group title="Account">
      <ValueRow title="Sign out" busy={account === "signOut"} disabled={locked} onPress={() => void accountAction("signOut")} />
      <ValueRow title="Delete account" danger busy={account === "delete"} disabled={locked} last onPress={() => Alert.alert("Delete your account?",
        preview ? "This is a sample account for the design preview." : "This permanently removes your Fidel account and learning data. This cannot be undone.",
        [{ text: "Cancel", style: "cancel" }, { text: "Delete account", style: "destructive", onPress: () => void accountAction("delete") }])} />
    </Group>
    {accountError && <Problem error={accountError} />}

    <Choices open={sheet === "language"} title="Language" options={learningLanguageCodes} value={settings.learning_language}
      label={(code) => learningLanguages[code].name} onClose={() => setSheet(undefined)} onChange={(value) => change("learning_language", value)} />
    <Choices open={sheet === "interface"} title="App language" options={interfaceLanguages} value={settings.interface_language}
      label={languageName} onClose={() => setSheet(undefined)} onChange={(value) => change("interface_language", value)} />
    <Choices open={sheet === "level"} title="Your level" options={proficiencyLevels} value={settings.proficiency_level ?? "beginner"}
      label={(level) => proficiencyOptions[level]} onClose={() => setSheet(undefined)} onChange={(value) => change("proficiency_level", value)} />
    <Choices open={sheet === "goal"} title="Words to learn each day" options={goals} value={settings.daily_goal_words as typeof goals[number]}
      label={(value) => `${value} words`} onClose={() => setSheet(undefined)} onChange={(value) => change("daily_goal_words", value)} />
    <Choices open={sheet === "appearance"} title="Appearance" options={Object.keys(appearances) as (keyof typeof appearances)[]} value={settings.appearance}
      label={(value) => appearances[value]} onClose={() => setSheet(undefined)} onChange={(value) => { onAppearance(value); change("appearance", value); }} />
    <TimeSheet open={sheet === "time"} value={settings.reminder_time} onClose={() => setSheet(undefined)} onChange={(value) => change("reminder_time", value)} />
    <VolumeSheet open={sheet === "volume"} value={settings.sound_volume} onClose={() => setSheet(undefined)} onChange={(value) => change("sound_volume", value)} />
  </View>;
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const color = usePalette();
  return <View style={{ gap: 7, marginTop: 14 }}>
    <Text accessibilityRole="header" style={[styles.groupTitle, { color: color.muted }]}>{title.toUpperCase()}</Text>
    <View style={[styles.group, { backgroundColor: color.panel, borderColor: color.line }]}>{children}</View>
    {note && <Label muted size={12} style={{ paddingHorizontal: 4 }}>{note}</Label>}
  </View>;
}

/** A row with a title, a short detail and a control on the right, matching the grouped list. */
export function SettingRow({ title, detail, children, last }: { title: string; detail: string; children?: ReactNode; last?: boolean }) {
  const color = usePalette();
  return <View style={[row, styles.row, !last && { borderBottomWidth: 1, borderColor: color.line }]}>
    <View style={[grow, { gap: 1 }]}><Label size={15}>{title}</Label><Label muted size={12}>{detail}</Label></View>
    {children}
  </View>;
}

async function openPolicy(url: string) {
  try { await Linking.openURL(url); }
  catch { Alert.alert("Couldn’t open the page", url); }
}

function ValueRow({ title, value, onPress, disabled, last, danger, busy }: {
  title: string; value?: string; onPress: () => void; disabled?: boolean; last?: boolean; danger?: boolean; busy?: boolean;
}) {
  const color = usePalette();
  return <Press label={value ? `${title}, ${value}` : title} onPress={onPress} disabled={disabled} dimDisabled={false}
    style={[row, styles.row, !last && { borderBottomWidth: 1, borderColor: color.line }]}>
    <Label size={15} style={[grow, danger && { color: color.error }]}>{title}</Label>
    {busy ? <ActivityIndicator size="small" color={color.muted} /> : <>
      {value && <Label muted size={14} numberOfLines={1} style={{ maxWidth: "55%", textAlign: "right" }}>{value}</Label>}
      {!danger && <View style={{ transform: [{ rotate: "-90deg" }] }}><Icon name="chevron" size={14} tint={color.muted} /></View>}
    </>}
  </Press>;
}

function SwitchRow({ title, detail, value, onChange, disabled, last }: {
  title: string; detail?: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean; last?: boolean;
}) {
  const color = usePalette();
  return <Press label={detail ? `${title}. ${detail}` : title} checked={value} disabled={disabled} onPress={() => onChange(!value)}
    style={[row, styles.row, !last && { borderBottomWidth: 1, borderColor: color.line }]}>
    <View style={[grow, { gap: 1 }]}><Label size={15}>{title}</Label>{detail && <Label muted size={12}>{detail}</Label>}</View>
    <View style={[styles.track, { backgroundColor: value ? (color.dark ? "#3f8f62" : "#275f43") : color.line, alignItems: value ? "flex-end" : "flex-start" }]}>
      <View style={[styles.thumb, { backgroundColor: "#ffffff" }]} />
    </View>
  </Press>;
}

/** A bottom sheet anchored to the safe area. */
function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const color = usePalette();
  const insets = useSafeAreaInsets();
  if (!open) return null;
  return <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
    <Pressable accessibilityLabel={`Close ${title.toLowerCase()}`} style={styles.scrim} onPress={onClose} />
    <View accessibilityViewIsModal onAccessibilityEscape={onClose}
      style={[styles.sheet, { backgroundColor: color.panel, paddingBottom: 16 + insets.bottom }]}>
      <View style={[styles.grabber, { backgroundColor: color.line }]} />
      <View style={[row, { marginBottom: 4 }]}><Label strong size={17} style={grow}>{title}</Label>
        <Press label="Done" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}><Label strong size={15} style={{ color: color.success }}>Done</Label></Press>
      </View>
      {children}
    </View>
  </Modal>;
}

function Choices<T extends string | number>({ open, title, options, value, label, onChange, onClose }: {
  open: boolean; title: string; options: readonly T[]; value: T; label: (value: T) => string; onChange: (value: T) => void; onClose: () => void;
}) {
  const color = usePalette();
  return <Sheet open={open} title={title} onClose={onClose}>
    <ScrollView style={{ maxHeight: 420 }}>
      {options.map((option, index) => {
        const selected = option === value;
        return <Press key={String(option)} label={label(option)} selected={selected} onPress={() => { if (!selected) onChange(option); onClose(); }}
          style={[row, styles.row, index < options.length - 1 && { borderBottomWidth: 1, borderColor: color.line }]}>
          <Label size={15} strong={selected} style={grow}>{label(option)}</Label>
          {selected && <Icon name="check" size={17} tint={color.success} />}
        </Press>;
      })}
    </ScrollView>
  </Sheet>;
}

function TimeSheet({ open, value, onChange, onClose }: { open: boolean; value: string; onChange: (value: string) => void; onClose: () => void }) {
  const color = usePalette();
  const [draft, setDraft] = useState(value);
  useEffect(() => { if (open) setDraft(value); }, [open, value]);
  const valid = validReminderTime(draft);
  return <Sheet open={open} title="Reminder time" onClose={onClose}>
    <View style={{ gap: 12 }}>
      <Label muted size={13}>24-hour time, for example 19:00.</Label>
      <TextInput accessibilityLabel="Reminder time" keyboardType="number-pad" autoFocus value={draft} placeholder="HH:MM" placeholderTextColor={color.muted}
        onChangeText={(text) => setDraft(reminderTimeInput(text))}
        style={[styles.timeInput, { color: color.ink, borderColor: valid || draft.length < 5 ? color.line : color.error, backgroundColor: color.tint }]} />
      {!valid && draft.length >= 5 && <Label size={12} style={{ color: color.error }}>Use a time between 00:00 and 23:59.</Label>}
      <Button kind="gold" title="Set time" disabled={!valid} onPress={() => { if (draft !== value) onChange(draft); onClose(); }} />
    </View>
  </Sheet>;
}

function VolumeSheet({ open, value, onChange, onClose }: { open: boolean; value: number; onChange: (value: number) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState(false);
  const sound = useAudioPlayer(require("../../assets/feedback/correct.wav"));
  useEffect(() => { if (open) setDraft(value); }, [open, value]);
  // The volume is saved once, when the sheet closes, rather than on every step.
  const close = () => { if (draft !== value) onChange(draft); onClose(); };
  async function sample() {
    setError(false);
    try { sound.volume = Math.min(1, draft / 75); await sound.seekTo(0); sound.play(); } catch { setError(true); }
  }
  return <Sheet open={open} title="Sound volume" onClose={close}>
    <View style={{ gap: 14 }}>
      <Label muted size={13}>For answer sounds. Word recordings play at their own volume.</Label>
      <View style={[row, { gap: 10 }]}>
        <Press label="Decrease volume" disabled={draft === 0} onPress={() => setDraft(Math.max(0, draft - 5))} style={styles.step}><Label size={22}>−</Label></Press>
        <View style={grow}><Progress value={draft} total={100} label="Sound volume" /></View>
        <Press label="Increase volume" disabled={draft === 100} onPress={() => setDraft(Math.min(100, draft + 5))} style={styles.step}><Label size={22}>+</Label></Press>
        <Label size={14} style={{ width: 44, textAlign: "right", fontVariant: ["tabular-nums"] }}>{draft}%</Label>
      </View>
      <Button title="Hear a sample" icon="volume" iconBefore disabled={draft === 0} onPress={() => void sample()} />
      {error && <Label muted size={12}>Couldn’t play the sample sound.</Label>}
    </View>
  </Sheet>;
}

const styles = StyleSheet.create({
  status: { minHeight: 22, gap: 6, justifyContent: "flex-end" },
  groupTitle: { fontFamily: "ManropeBold", fontSize: 12, letterSpacing: 1.2, paddingHorizontal: 4 },
  group: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, overflow: "hidden" },
  row: { minHeight: 56, paddingVertical: 10, gap: 10 },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3, justifyContent: "center" },
  thumb: { width: 22, height: 22, borderRadius: 11, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(10, 24, 18, 0.4)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 8,
    maxWidth: 560, alignSelf: "center", width: "100%" },
  grabber: { width: 40, height: 5, borderRadius: 3, alignSelf: "center", marginBottom: 8 },
  timeInput: { minHeight: 56, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 24, fontFamily: "Manrope", letterSpacing: 2 },
  step: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
});
