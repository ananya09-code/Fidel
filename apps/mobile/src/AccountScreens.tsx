import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { useAudioPlayer } from "expo-audio";
import { useUser } from "@clerk/expo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Image, Pressable, ScrollView, TextInput, View } from "react-native";
import { getDashboard, getStudyActivity, type DashboardSummary, type StudyActivity } from "@/lib/api/dashboard";
import { updatePreferences, type UserPreferences } from "@/lib/api/preferences";
import { deleteProfile, getProfile } from "@/lib/api/profile";
import { learningLanguageCodes, learningLanguages } from "@/lib/languages";
import { activityDateLabel, activityLevel, activityRangeStart, activityWeeks, type ActivityRange } from "@/lib/study-activity";
import type { ApiToken } from "./api";
import { AlarmSettings } from "./AlarmSettings";
import { alarmSupported } from "./alarms";
import { Character } from "./Character";
import type { Course } from "./LearnerScreens";
import { Button, Card, Copy, grow, Heading, Icon, Label, Loading, PageHeading, Press, Problem, Progress, row, Teacher, usePalette, WordText } from "./ui";

const ranges = [
  ["7d", "7 days", "7d"], ["30d", "30 days", "30d"], ["3m", "3 months", "3mo"], ["6m", "6 months", "6mo"], ["1y", "1 year", "1yr"],
] as const;

function PracticePattern({ activity }: { activity: StudyActivity }) {
  const color = usePalette();
  const [range, setRange] = useState<ActivityRange>("30d");
  const [selectedDate, setSelectedDate] = useState<string>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const start = activityRangeStart(activity.end_date, range, activity.start_date);
  const days = activity.days.filter((day) => day.date >= start && day.date <= activity.end_date);
  const weeks = activityWeeks(days);
  const chosen = days.find((day) => day.date === selectedDate);
  const total = days.reduce((sum, day) => sum + day.answers, 0);
  const active = days.filter((day) => day.answers > 0).length;
  const short = range === "7d" || range === "30d";
  const cell = (day: (typeof days)[number] | null, index: number) => {
    const layout = short ? { flex: 1, minHeight: 46 } : { width: 28, minHeight: 28 };
    if (!day) return <View key={index} style={layout} />;
    const selected = day.date === selectedDate;
    const level = activityLevel(day.answers);
    return <Press key={day.date} onPress={() => setSelectedDate(day.date)} selected={selected}
      label={`${activityDateLabel(day.date)}: ${day.answers} practice ${day.answers === 1 ? "answer" : "answers"}`}
      style={[layout, { alignItems: "center", justifyContent: "center" }]}>
      <View style={{ width: short ? 26 : 13, aspectRatio: 1, backgroundColor: color.activity[level],
        borderColor: selected || day.date === activity.end_date ? color.gold : color.line,
        borderWidth: selected ? 2 : 1, transform: [{ rotate: "45deg" }], borderRadius: 2 }} />
    </Press>;
  };
  return <Card style={{ backgroundColor: color.tint, borderWidth: 0, borderRadius: 14, padding: 18, gap: 16 }}>
    <View style={{ gap: 5 }}><Label size={22} strong>Your practice pattern.</Label>
      <Label muted size={12}>Each mark is a day you came back to practise.</Label></View>
    <View style={[row, { gap: 28 }]}>
      <View><Label size={25}>{active}</Label><Label muted size={11}>active {active === 1 ? "day" : "days"}</Label></View>
      <View><Label size={25}>{total.toLocaleString()}</Label><Label muted size={11}>practice {total === 1 ? "answer" : "answers"}</Label></View>
    </View>
    <View style={[row, { gap: 2, borderBottomWidth: 1, borderColor: color.line }]}>
      {ranges.map(([value, label, shortLabel]) => <Press key={value} label={label} selected={range === value}
        onPress={() => { setRange(value); setSelectedDate(undefined); }}
        style={{ flex: 1, minHeight: 44, justifyContent: "center", alignItems: "center",
          borderBottomWidth: range === value ? 2 : 0, borderColor: color.gold }}>
        <Label strong={range === value} size={13}>{shortLabel}</Label>
      </Press>)}
    </View>
    {short ? <View style={{ gap: 5 }}>
      <View style={{ flexDirection: "row", paddingVertical: 4 }}>{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name) =>
        <Label key={name} style={{ flex: 1, textAlign: "center" }} size={11} muted>{name}</Label>)}</View>
      {weeks.map((week, index) => <View key={index} style={{ flexDirection: "row",
        borderTopWidth: 1, borderColor: color.line }}>{week.days.map(cell)}</View>)}
    </View> : <ScrollView key={range} ref={scroll} horizontal onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      contentContainerStyle={{ paddingBottom: 8 }}>
      {weeks.map((week, index) => <View key={index} style={{ width: 28, alignItems: "center" }}>
        <View style={{ minHeight: 18 }}><Label size={10} muted>{week.month}</Label></View>{week.days.map(cell)}
      </View>)}
    </ScrollView>}
    <View style={{ gap: 12 }}>
      <Label size={11} muted style={{ textAlign: "right" }}>{activityDateLabel(start)} – {activityDateLabel(activity.end_date)}</Label>
      <View accessibilityLiveRegion="polite" style={{ minHeight: 44, gap: 3 }}>
        <Label strong size={13}>{chosen ? activityDateLabel(chosen.date) : "Choose a day"}</Label>
        <Label muted size={11}>{chosen ? `${chosen.answers} practice ${chosen.answers === 1 ? "answer" : "answers"}` : "Tap a diamond to see your answers."}</Label>
      </View>
      <Label muted size={11} style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 12 }}>
        {total === 0 ? "Your first saved answer will start the pattern. " : "Saved lesson and review answers build this pattern. "}
        Dates use {activity.timezone.replaceAll("_", " ")} time.
      </Label>
    </View>
  </Card>;
}

export function Profile({ token, language, goLearn }: Course & { goLearn: () => void }) {
  const { user } = useUser();
  const dashboard = useQuery({ queryKey: ["dashboard", language], queryFn: ({ signal }) => getDashboard(token, language, signal) });
  const activity = useQuery({ queryKey: ["activity", language], queryFn: ({ signal }) => getStudyActivity(token, language, signal) });
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => getProfile(token) });
  const name = user?.fullName || profile.data?.display_name || user?.username || "Fidel learner";
  const username = user?.username || profile.data?.username;
  const email = user?.primaryEmailAddress?.emailAddress || profile.data?.email;
  const joined = profile.data?.created_at ? new Date(profile.data.created_at) : null;
  const joinedLabel = joined && !Number.isNaN(joined.getTime())
    ? `Joined ${new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(joined)}`
    : "Fidel learner";
  return <ProfileView name={name} username={username ?? undefined} email={email ?? undefined}
    imageUrl={user?.hasImage ? user.imageUrl : profile.data?.image_url ?? undefined} joinedLabel={joinedLabel} language={language}
    profileError={profile.error} retryProfile={() => void profile.refetch()}
    data={dashboard.data} progressPending={dashboard.isPending} progressError={dashboard.error}
    retryProgress={() => void dashboard.refetch()} activity={activity.data}
    activityPending={activity.isPending} activityError={activity.error}
    retryActivity={() => void activity.refetch()} goLearn={goLearn} />;
}

export function ProfileView({ name, username, email, imageUrl, joinedLabel, language, data,
  profileError, retryProfile, progressPending, progressError, retryProgress, activity, activityPending, activityError,
  retryActivity, goLearn }: {
  name: string; username?: string; email?: string; imageUrl?: string; joinedLabel: string;
  profileError?: unknown; retryProfile?: () => void;
  language: Course["language"]; data?: DashboardSummary; progressPending?: boolean; progressError?: unknown;
  retryProgress?: () => void; activity?: StudyActivity; activityPending?: boolean; activityError?: unknown;
  retryActivity?: () => void; goLearn: () => void;
}) {
  const color = usePalette();
  const [imageFailed, setImageFailed] = useState(false);
  return <View style={{ gap: 22 }}>
    <PageHeading title="Your profile" detail="Look how far your words have taken you." />
    {Boolean(profileError) && <Problem error={profileError} retry={retryProfile} />}
    <View style={{ padding: 18, borderRadius: 14, backgroundColor: color.panel,
      borderWidth: 1, borderColor: color.line, gap: 18 }}>
      <View style={[row, { alignItems: "flex-start", gap: 14 }]}>
        {imageUrl && !imageFailed ? <Image source={{ uri: imageUrl }} onError={() => setImageFailed(true)} style={{ width: 64, height: 64, borderRadius: 32 }} /> :
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: color.tint,
            alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.line }}>
            <Label size={22} strong>{name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "F"}</Label>
          </View>}
        <View style={[grow, { gap: 3 }]}><Label size={19} strong>{name}</Label>
          {username && <Label muted size={12}>@{username}</Label>}
          {email && <Label muted size={12}>{email}</Label>}
          <Label muted size={11}>{joinedLabel}</Label></View>
      </View>
      <View style={[row, { borderTopWidth: 1, borderColor: color.line, paddingTop: 13,
        justifyContent: "space-between" }]}>
        <Label muted size={12}>Learning now</Label>
        <Label strong size={13}>{learningLanguages[language].name}</Label>
      </View>
    </View>
    {progressPending ? <Loading label="Loading your progress" /> : progressError || !data ?
      <Problem error={progressError} retry={retryProgress} /> : <>
        <View style={{ borderWidth: 1, borderColor: color.line, borderRadius: 14,
          padding: 18, backgroundColor: color.panel, gap: 14 }}><Heading>Your progress</Heading>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {([["Words learned", data.learned_words], ["Lessons completed", data.lessons_completed],
              ["Current streak", data.streak_days, data.streak_days === 1 ? " day" : " days"],
              ["Reviews completed", data.reviews_completed], ["Correct answers", data.correct_answers],
              ["Words to review", data.needs_review_words]] as const).map(([label, value, unit], index) =>
              <View key={label} style={{ width: "50%", minHeight: 90, paddingTop: 14,
                paddingLeft: index % 2 ? 14 : 0, paddingRight: index % 2 ? 0 : 14,
                borderTopWidth: index >= 2 ? 1 : 0, borderColor: color.line, gap: 6 }}>
                <Label muted size={12}>{label}</Label>
                <View style={row}><Label size={25} style={{ fontVariant: ["tabular-nums"] }}>{value}</Label>
                  {unit && <Label muted size={12}>{unit.trim()}</Label>}</View>
              </View>)}
          </View>
        </View>
        <View style={{ padding: 18, borderRadius: 14, backgroundColor: color.tint, gap: 14 }}>
          <Heading>Today’s word goal</Heading>
          <View style={[row, { alignItems: "baseline" }]}><Label size={34} strong>{data.words_learned_today}</Label>
            <Label muted size={14}>/ {data.daily_word_goal} words</Label></View>
          <Progress value={data.words_learned_today} total={data.daily_word_goal} label="Today's word goal" />
          <Label muted size={12}>{data.words_learned_today >= data.daily_word_goal
            ? "Today’s goal reached. Nicely done." : `${data.daily_word_goal - data.words_learned_today} more words to reach your goal.`}</Label>
          <Button title="Keep learning" icon="arrow" onPress={goLearn} style={{ alignSelf: "flex-start" }} />
        </View>
      </>}
    {activityPending ? <Loading label="Loading study activity" /> : activityError || !activity ?
      <Problem error={activityError} retry={retryActivity} /> : <PracticePattern activity={activity} />}
  </View>;
}

export function Options<T extends string | number>({ items, value, onChoose, inline, grid }: {
  items: readonly { value: T; label: string; detail?: string }[]; value: T; onChoose: (value: T) => void;
  inline?: boolean; grid?: boolean;
}) {
  const color = usePalette();
  return <View style={{ flexDirection: inline || grid ? "row" : "column", flexWrap: inline || grid ? "wrap" : "nowrap", gap: 8 }}>
    {items.map((item) => {
      const chosen = value === item.value;
      return <Press key={item.value} label={item.detail ? `${item.label}, ${item.detail}` : item.label} selected={chosen} onPress={() => onChoose(item.value)}
        style={[row, { flex: inline ? 1 : undefined, width: grid ? "48%" : undefined,
          minWidth: inline ? 60 : undefined, minHeight: grid ? 67 : 48, paddingHorizontal: 12, paddingVertical: 9,
          justifyContent: inline || grid ? "center" : "space-between", borderRadius: 9, borderWidth: 1, borderColor: chosen ? color.gold : color.line,
          backgroundColor: chosen ? color.tint : color.panel }]}>
        <View style={inline || grid ? undefined : grow}><View style={grid ? [row, { justifyContent: "center", gap: 4 }] : undefined}>
          <Label strong={chosen} size={grid ? 22 : 14} style={inline || grid ? { textAlign: "center" } : undefined}>{item.label}</Label>
          {grid && <Label size={11}>words</Label>}</View>
          {item.detail && <WordText size={14}>{item.detail}</WordText>}</View>
        {chosen && grid && <View style={{ position: "absolute", right: 8, top: 7 }}><Icon name="check" size={13} tint={color.success} /></View>}
        {chosen && !inline && !grid && <Icon name="check" size={17} tint={color.success} />}
      </Press>;
    })}
  </View>;
}

export function SettingsSection({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  const color = usePalette();
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 3 }}><Heading>{title}</Heading><Label muted size={12}>{detail}</Label></View>
    <View style={{ padding: 16, borderRadius: 14, backgroundColor: color.tint, gap: 18 }}>{children}</View>
  </View>;
}

export function ToggleRow({ title, detail, enabled, onChange }: { title: string; detail: string; enabled: boolean; onChange: (value: boolean) => void }) {
  const color = usePalette();
  return <Press label={`${title}, ${enabled ? "on" : "off"}`} selected={enabled} onPress={() => onChange(!enabled)}
    style={[row, { minHeight: 54, borderTopWidth: 1, borderColor: color.line, paddingVertical: 10 }]}>
    <View style={grow}><Label strong size={14}>{title}</Label><Label muted size={12}>{detail}</Label></View>
    <View style={{ width: 42, height: 24, borderRadius: 12, backgroundColor: enabled ? color.action : color.line,
      padding: 3, justifyContent: "center", alignItems: enabled ? "flex-end" : "flex-start" }}>
      <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: color.panel }} />
    </View>
  </Press>;
}

const levels = [
  { value: "beginner", label: "Just starting" },
  { value: "some", label: "I know a little" },
  { value: "conversational", label: "I can have a conversation" },
  { value: "improving", label: "I’m polishing my skills" },
] as const;
const themes = [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "Device" }] as const;

function ChoiceRow<T extends string>({ title, detail, value, items, onChoose }: {
  title: string; detail: string; value: T; items: readonly { value: T; label: string }[];
  onChoose: (value: T) => void;
}) {
  const color = usePalette();
  const [open, setOpen] = useState(false);
  const selected = items.find((item) => item.value === value)?.label ?? value;
  return <View style={{ gap: 9 }}>
    <View style={[row, { justifyContent: "space-between", gap: 12, minHeight: 50 }]}>
      <View style={grow}><Label size={13}>{title}</Label><Label muted size={11}>{detail}</Label></View>
      <Press label={`${title}: ${selected}. ${open ? "Close" : "Choose"}`} expanded={open}
        onPress={() => setOpen(!open)} style={[row, { width: "52%", minHeight: 46, paddingHorizontal: 10,
          justifyContent: "space-between", borderWidth: 1, borderColor: color.line, borderRadius: 8,
          backgroundColor: color.panel }]}>
        <Label size={12} style={{ flex: 1 }}>{selected}</Label>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}><Icon name="chevron" size={15} /></View>
      </Press>
    </View>
    {open && <View style={{ borderWidth: 1, borderColor: color.line, borderRadius: 8,
      backgroundColor: color.panel, overflow: "hidden" }}>
      {items.map((item, index) => <Press key={item.value} label={item.label} selected={item.value === value}
        onPress={() => { onChoose(item.value); setOpen(false); }}
        style={[row, { minHeight: 46, paddingHorizontal: 12, justifyContent: "space-between",
          borderTopWidth: index ? 1 : 0, borderColor: color.line }]}>
        <Label size={13} strong={item.value === value}>{item.label}</Label>
        {item.value === value && <Icon name="check" size={16} tint={color.success} />}
      </Press>)}
    </View>}
  </View>;
}

function VolumeControl({ value, onChange, enabled }: { value: number; onChange: (value: number) => void; enabled: boolean }) {
  const color = usePalette();
  const player = useAudioPlayer(require("../assets/feedback/correct.wav"));
  const [width, setWidth] = useState(1);
  const sample = async () => {
    try { player.volume = Math.min(1, value / 75); await player.seekTo(0); player.play(); }
    catch { Alert.alert("Sound unavailable", "The sample could not play on this device."); }
  };
  const move = (x: number) => onChange(Math.max(0, Math.min(100, Math.round(x / width * 20) * 5)));
  return <View style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 17, gap: 12 }}>
    <View style={[row, { alignItems: "flex-start" }]}>
      <View style={grow}><Label size={13}>Feedback volume</Label>
        <Label muted size={11}>Adjust answer sounds, not word pronunciation.</Label></View>
      <Label size={12}>{value}%</Label>
    </View>
    <View style={[row, { gap: 14 }]}>
      <Pressable accessibilityRole="adjustable" accessibilityLabel="Feedback volume"
        accessibilityState={{ disabled: !enabled }} accessibilityValue={{ min: 0, max: 100, now: value }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(event) => onChange(Math.max(0, Math.min(100, value + (event.nativeEvent.actionName === "increment" ? 5 : -5))))}
        disabled={!enabled} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onPress={(event) => move(event.nativeEvent.locationX)}
        onTouchMove={(event) => { if (enabled) move(event.nativeEvent.locationX); }}
        style={{ flex: 1, height: 44, justifyContent: "center", opacity: enabled ? 1 : 0.45 }}>
        <View style={{ height: 5, borderRadius: 3, backgroundColor: color.line }}>
          <View style={{ width: `${value}%`, height: 5, borderRadius: 3, backgroundColor: color.gold }} />
          <View style={{ position: "absolute", left: `${value}%`, top: -6, marginLeft: -8,
            width: 17, height: 17, borderRadius: 9, backgroundColor: color.gold }} />
        </View>
      </Pressable>
      <Button title="Hear sample" disabled={!enabled || value === 0} onPress={() => void sample()} />
    </View>
  </View>;
}

type SettingsPanelValues = Pick<UserPreferences, "learning_language" | "interface_language" | "daily_goal_words" |
  "reminders_enabled" | "quiz_notifications_enabled" | "streak_notifications_enabled" | "reminder_time" |
  "sound_enabled" | "sound_volume" | "haptics_enabled" | "appearance">;

function SettingsPanels({ values, onChange, onAppearancePreview, preview = false }: {
  values: SettingsPanelValues; onChange: (update: Partial<SettingsPanelValues>) => void;
  onAppearancePreview: (value: UserPreferences["appearance"]) => void; preview?: boolean;
}) {
  const color = usePalette();
  const timeValid = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(values.reminder_time);
  return <>
    <SettingsSection title="Languages" detail="Choose what you’re learning.">
      <ChoiceRow title="Learning language" detail="Your current course" value={values.learning_language}
        items={learningLanguageCodes.map((code) => ({ value: code, label: learningLanguages[code].name }))}
        onChoose={(learning_language) => onChange({ learning_language })} />
      <View style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 16 }}>
        <ChoiceRow title="Interface preference" detail="Your saved language preference" value={values.interface_language}
          items={[{ value: "en" as const, label: "English" }, ...learningLanguageCodes.map((code) => ({ value: code, label: learningLanguages[code].name }))]}
          onChoose={(interface_language) => onChange({ interface_language })} />
      </View>
    </SettingsSection>
    <SettingsSection title="Daily goal" detail="A few words, every day.">
      <Label size={13}>Words to learn each day</Label>
      <Options grid items={([5, 10, 15, 20] as const).map((value) => ({ value, label: String(value) }))}
        value={values.daily_goal_words} onChoose={(daily_goal_words) => onChange({ daily_goal_words })} />
      <Label muted size={12}>{values.daily_goal_words} new words. One small daily habit.</Label>
    </SettingsSection>
    <SettingsSection title="Make it comfortable" detail="Your time, feedback and appearance.">
      <ToggleRow title="Daily word goal" detail="Remind me when I have words left to learn"
        enabled={values.reminders_enabled} onChange={(reminders_enabled) => onChange({ reminders_enabled })} />
      <ToggleRow title="Word quiz" detail="Tell me when a spaced quiz is due"
        enabled={values.quiz_notifications_enabled} onChange={(quiz_notifications_enabled) => onChange({ quiz_notifications_enabled })} />
      <ToggleRow title="Learning streak" detail="Remind me if I studied yesterday but not today"
        enabled={values.streak_notifications_enabled} onChange={(streak_notifications_enabled) => onChange({ streak_notifications_enabled })} />
      {(values.reminders_enabled || values.quiz_notifications_enabled || values.streak_notifications_enabled) &&
        <View style={[row, { borderTopWidth: 1, borderColor: color.line, paddingTop: 16 }]}>
          <View style={grow}><Label size={13}>Reminder time</Label><Label muted size={11}>A time that suits your day</Label></View>
          <TextInput accessibilityLabel="Reminder time in 24-hour format" value={values.reminder_time}
            onChangeText={(reminder_time) => onChange({ reminder_time })} maxLength={5}
            keyboardType="numbers-and-punctuation" placeholder="19:00" placeholderTextColor={color.muted}
            style={{ width: 94, minHeight: 46, paddingHorizontal: 13, borderWidth: 1,
              borderColor: timeValid ? color.line : color.error, borderRadius: 8, backgroundColor: color.panel,
              color: color.ink, fontFamily: "Manrope", fontSize: 13, textAlign: "center" }} />
        </View>}
      {!timeValid && <Label size={11} style={{ color: color.error }}>Use a time like 19:00.</Label>}
      <ToggleRow title="Practice sounds" detail="Answer and completion cues. Word audio plays separately."
        enabled={values.sound_enabled} onChange={(sound_enabled) => onChange({ sound_enabled })} />
      <VolumeControl value={values.sound_volume} enabled={values.sound_enabled}
        onChange={(sound_volume) => onChange({ sound_volume })} />
      <ToggleRow title="Touch feedback" detail="Gentle taps on supported phones. Device settings still apply."
        enabled={values.haptics_enabled} onChange={(haptics_enabled) => onChange({ haptics_enabled })} />
      <View style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 16, gap: 10 }}>
        <Label size={13}>Appearance</Label>
        <Options inline items={themes} value={values.appearance}
          onChoose={(appearance) => { onChange({ appearance }); onAppearancePreview(appearance); }} />
        <Label muted size={11}>{values.appearance === "system" ? "Follows your device’s appearance." : `Use ${values.appearance} mode across Fidel.`}</Label>
        <Label muted size={11}>{preview ? "Selection preview only. Sign in to save it." : "Preview now. Save changes to remember it."}</Label>
      </View>
    </SettingsSection>
  </>;
}

function NotificationsSection({ token, prefs }: { token?: ApiToken; prefs?: UserPreferences }) {
  if (token && prefs && alarmSupported) return <AlarmSettings token={token} prefs={prefs} />;
  return <SettingsSection title="Alarm" detail="A full-screen nudge at your time.">
    <Label size={13}>Phone alarm</Label>
    <Label muted size={11}>{token ? "The full-screen alarm needs the Android Fidel app. Reminders can still reach a web device where you enabled them."
      : "Sign in on the Android app to set a full-screen alarm."}</Label>
  </SettingsSection>;
}
const motivations = [
  { value: "family", label: "Family & friends", detail: "Connect with the people I care about." },
  { value: "conversation", label: "Everyday conversations", detail: "Speak more naturally in daily life." },
  { value: "culture", label: "Culture & heritage", detail: "Connect with my roots and culture." },
  { value: "work", label: "Work & education", detail: "Use the language at work or school." },
  { value: "travel", label: "Travel", detail: "Feel confident visiting new places." },
  { value: "literacy", label: "Reading & writing", detail: "Build my reading and writing skills." },
  { value: "personal", label: "Personal growth", detail: "Learn something new for myself." },
] as const;

export function SignOut({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const signOut = useMutation({ mutationFn: onSignOut });
  return <>
    <Button title="Sign out" busy={signOut.isPending} onPress={() => signOut.mutate()} />
    {signOut.error && <Problem error={signOut.error} />}
  </>;
}

export function Settings({ token, prefs, onboarding = false, onSignOut, onStepChange, onAppearancePreview }: {
  token: ApiToken; prefs: UserPreferences; onboarding?: boolean; onSignOut: () => Promise<void>; onStepChange: () => void;
  onAppearancePreview: (value: UserPreferences["appearance"]) => void;
}) {
  const color = usePalette();
  const client = useQueryClient();
  const { user } = useUser();
  const [language, setLanguage] = useState(prefs.learning_language);
  const [goal, setGoal] = useState(prefs.daily_goal_words);
  const [appearance, setAppearance] = useState(prefs.appearance);
  const [level, setLevel] = useState(prefs.proficiency_level ?? "beginner");
  const [selectedMotivations, setSelectedMotivations] = useState<UserPreferences["motivations"]>(prefs.motivations);
  const [interfaceLanguage, setInterfaceLanguage] = useState(prefs.interface_language);
  const [remindersEnabled, setRemindersEnabled] = useState(prefs.reminders_enabled);
  const [quizNotificationsEnabled, setQuizNotificationsEnabled] = useState(prefs.quiz_notifications_enabled);
  const [streakNotificationsEnabled, setStreakNotificationsEnabled] = useState(prefs.streak_notifications_enabled);
  const [reminderTime, setReminderTime] = useState(prefs.reminder_time);
  const [soundEnabled, setSoundEnabled] = useState(prefs.sound_enabled);
  const [soundVolume, setSoundVolume] = useState(prefs.sound_volume);
  const [hapticsEnabled, setHapticsEnabled] = useState(prefs.haptics_enabled);
  const [step, setStep] = useState(0);
  const save = useMutation({
    mutationFn: () => updatePreferences(token, {
      learning_language: language, daily_goal_words: goal, appearance, proficiency_level: level,
      motivations: selectedMotivations, interface_language: interfaceLanguage,
      reminders_enabled: remindersEnabled, quiz_notifications_enabled: quizNotificationsEnabled,
      streak_notifications_enabled: streakNotificationsEnabled, reminder_time: reminderTime,
      sound_enabled: soundEnabled, sound_volume: soundVolume, haptics_enabled: hapticsEnabled,
      ...(onboarding ? { onboarding_completed: true } : {}),
    }),
    onSuccess: (result) => {
      client.setQueryData(["preferences"], result);
      void client.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  const remove = useMutation({ mutationFn: async () => {
    if (!user) throw new Error("Your account could not be loaded.");
    await deleteProfile(token);
    await user.delete();
    await onSignOut();
  } });
  const hasChanges = language !== prefs.learning_language || goal !== prefs.daily_goal_words ||
    appearance !== prefs.appearance || level !== (prefs.proficiency_level ?? "beginner") ||
    interfaceLanguage !== prefs.interface_language || selectedMotivations.join("|") !== prefs.motivations.join("|") ||
    remindersEnabled !== prefs.reminders_enabled || quizNotificationsEnabled !== prefs.quiz_notifications_enabled ||
    streakNotificationsEnabled !== prefs.streak_notifications_enabled || reminderTime !== prefs.reminder_time ||
    soundEnabled !== prefs.sound_enabled || soundVolume !== prefs.sound_volume || hapticsEnabled !== prefs.haptics_enabled;
  const languagePicker = <View style={{ gap: 10 }}><Label strong size={14}>Learning language</Label>
    {onboarding ? learningLanguageCodes.map((code) => <Press key={code} selected={language === code} onPress={() => setLanguage(code)}
      style={[row, { minHeight: 82, padding: 10, borderWidth: 1, borderColor: language === code ? color.gold : color.line, borderRadius: 8 }]}>
      <Character language={code} width={46} />
      <View style={grow}><Label strong>{learningLanguages[code].name}</Label><WordText size={14}>{learningLanguages[code].nativeName}</WordText></View>
      {language === code && <Icon name="check" size={18} tint={color.success} />}
    </Press>) : <Options items={learningLanguageCodes.map((code) => ({ value: code, label: learningLanguages[code].name,
      detail: code === "om" ? undefined : learningLanguages[code].nativeName }))} value={language} onChoose={setLanguage} />}
  </View>;
  const levelPicker = <View style={{ gap: 10 }}><Label strong size={14}>Your level</Label><Options items={levels} value={level} onChoose={setLevel} /></View>;
  const goalPicker = <View style={{ gap: 10 }}><Label strong size={14}>Words to learn each day</Label>
    <Options grid items={([5, 10, 15, 20] as const).map((value) => ({ value, label: String(value) }))} value={goal} onChoose={setGoal} />
    <Label muted size={12}>{goal} new words. One small daily habit.</Label>
  </View>;
  const appearancePicker = <View style={{ gap: 10 }}><Label strong size={14}>Appearance</Label>
    <Options inline items={themes} value={appearance} onChoose={(value) => { setAppearance(value); onAppearancePreview(value); }} />
    <Label muted size={12}>Preview now. Save changes to remember it.</Label></View>;
  const motivationPicker = <Card><Heading>What brings you here?</Heading><Copy>Choose all that feel right.</Copy>
    {motivations.map((item) => {
      const chosen = selectedMotivations.includes(item.value);
      return <Press key={item.value} selected={chosen} onPress={() => setSelectedMotivations(chosen
        ? selectedMotivations.filter((value) => value !== item.value) : [...selectedMotivations, item.value])}
        style={[row, { minHeight: 52, padding: 9, borderWidth: 1, borderColor: chosen ? "#e9a033" : "transparent", borderRadius: 7 }]}>
        <View style={grow}><Label strong>{item.label}</Label><Label muted size={12}>{item.detail}</Label></View>
        {chosen && <Icon name="check" size={17} />}
      </Press>;
    })}
  </Card>;
  const move = (next: number) => { setStep(next); onStepChange(); };
  return <>
    {onboarding && <><View style={row}><Teacher size={56} /><View style={grow}><Label muted size={13}>Step {step + 1} of 5</Label>
      <PageHeading title={["Choose your language", "Find your starting point", "What brings you here?", "Set a daily goal", "Make it yours"][step]} /></View></View>
      <Progress value={step + 1} total={5} label="Onboarding progress" /></>}
    {!onboarding && <View style={[row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
      <View style={grow}><PageHeading title="Settings" detail="A routine that feels like yours." /></View>
      <Teacher size={43} />
    </View>}
    {onboarding ? <>
      {step === 0 && <Card>{languagePicker}</Card>}
      {step === 1 && <Card>{levelPicker}</Card>}
      {step === 2 && motivationPicker}
      {step === 3 && <Card>{goalPicker}</Card>}
      {step === 4 && <Card>{appearancePicker}</Card>}
    </> : <SettingsPanels values={{ learning_language: language, interface_language: interfaceLanguage,
      daily_goal_words: goal, reminders_enabled: remindersEnabled, quiz_notifications_enabled: quizNotificationsEnabled,
      streak_notifications_enabled: streakNotificationsEnabled, reminder_time: reminderTime,
      sound_enabled: soundEnabled, sound_volume: soundVolume, haptics_enabled: hapticsEnabled, appearance }}
      onAppearancePreview={onAppearancePreview} onChange={(update) => {
        if (update.learning_language !== undefined) setLanguage(update.learning_language);
        if (update.interface_language !== undefined) setInterfaceLanguage(update.interface_language);
        if (update.daily_goal_words !== undefined) setGoal(update.daily_goal_words);
        if (update.reminders_enabled !== undefined) setRemindersEnabled(update.reminders_enabled);
        if (update.quiz_notifications_enabled !== undefined) setQuizNotificationsEnabled(update.quiz_notifications_enabled);
        if (update.streak_notifications_enabled !== undefined) setStreakNotificationsEnabled(update.streak_notifications_enabled);
        if (update.reminder_time !== undefined) setReminderTime(update.reminder_time);
        if (update.sound_enabled !== undefined) setSoundEnabled(update.sound_enabled);
        if (update.sound_volume !== undefined) setSoundVolume(update.sound_volume);
        if (update.haptics_enabled !== undefined) setHapticsEnabled(update.haptics_enabled);
        if (update.appearance !== undefined) setAppearance(update.appearance);
      }} />}
    {save.error && <Problem error={save.error} />}
    {save.isSuccess && !hasChanges && <View accessibilityLiveRegion="polite"><Copy>Preferences saved.</Copy></View>}
    {onboarding && step < 4 ? <Button kind="gold" title="Continue" icon="arrow" disabled={step === 2 && selectedMotivations.length === 0} onPress={() => move(step + 1)} /> :
      <Button kind="gold" title={onboarding ? "Start learning" : "Save changes"}
        disabled={!onboarding && (!hasChanges || !/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(reminderTime))}
        busy={save.isPending} onPress={() => save.mutate()} />}
    {onboarding && step > 0 && <Button kind="quiet" title="Back" icon="back" onPress={() => move(step - 1)} />}
    {onboarding && step === 0 && <SignOut onSignOut={onSignOut} />}
    {!onboarding && <NotificationsSection token={token} prefs={prefs} />}
    {!onboarding && <SettingsSection title="Account" detail="Your account and this device.">
      <View style={[row, { justifyContent: "space-between", alignItems: "flex-start", gap: 10 }]}>
        <View style={grow}><Label size={13}>Sign out</Label>
          <Label muted size={11}>End your session on this device</Label></View>
        <SignOut onSignOut={onSignOut} />
      </View>
      <View style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 12, gap: 8 }}>
        <Press label="Delete account" disabled={remove.isPending} onPress={() => Alert.alert("Delete your account?",
        "This permanently removes your Fidel account and learning data. This cannot be undone.", [
          { text: "Cancel", style: "cancel" },
          { text: "Delete account", style: "destructive", onPress: () => remove.mutate() },
        ])} style={{ minHeight: 44, justifyContent: "center" }}>
          <Label size={13} style={{ color: color.error }}>▸ Delete account</Label>
        </Press>
        {remove.error && <Problem error={remove.error} />}
      </View>
    </SettingsSection>}
  </>;
}

export function SettingsPreview({ onAppearancePreview }: { onAppearancePreview: (appearance: UserPreferences["appearance"]) => void }) {
  const color = usePalette();
  const [values, setValues] = useState<SettingsPanelValues>({
    learning_language: "om", interface_language: "en", daily_goal_words: 5,
    reminders_enabled: true, quiz_notifications_enabled: false, streak_notifications_enabled: false,
    reminder_time: "19:00", sound_enabled: true, sound_volume: 75,
    haptics_enabled: true, appearance: "light",
  });
  return <View style={{ gap: 24 }}>
    <View style={[row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
      <View style={grow}><PageHeading title="Settings" detail="A routine that feels like yours." /></View><Teacher size={43} />
    </View>
    <SettingsPanels preview values={values} onChange={(update) => setValues((current) => ({ ...current, ...update }))}
      onAppearancePreview={onAppearancePreview} />
    <Button kind="gold" title="Save changes" onPress={() => Alert.alert("Fidel preview", "Sign in to save your settings.")} />
    <NotificationsSection />
    <SettingsSection title="Account" detail="Your account and this device.">
      <View style={[row, { justifyContent: "space-between", alignItems: "flex-start", gap: 10 }]}>
        <View style={grow}><Label size={13}>Sign out</Label><Label muted size={11}>End your session on this device</Label></View>
        <Button title="Sign out" onPress={() => Alert.alert("Fidel preview", "Sign in to manage your account.")} />
      </View>
      <Press label="Delete account" onPress={() => Alert.alert("Fidel preview", "Sign in to manage your account.")}
        style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 12, minHeight: 48, justifyContent: "center" }}>
        <Label size={13} style={{ color: color.error }}>▸ Delete account</Label>
      </Press>
    </SettingsSection>
  </View>;
}
