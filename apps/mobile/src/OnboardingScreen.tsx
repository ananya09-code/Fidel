import { useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { updatePreferences, type UserPreferences } from "@/lib/api/preferences";
import { TOUR_VERSION } from "@/lib/first-run";
import { learningLanguageCodes, learningLanguages, type LearningLanguage } from "@/lib/languages";
import type { ApiToken } from "./api";
import { Character } from "./Character";
import { Button, Icon, Label, Press, Progress, Teacher, usePalette } from "./ui";
import { NoelScene } from "./NoelScene";

type Level = NonNullable<UserPreferences["proficiency_level"]>;
type Motivation = UserPreferences["motivations"][number];
type Goal = UserPreferences["daily_goal_words"];
type Appearance = UserPreferences["appearance"];

const steps = [
  { title: "Choose your language", detail: "Which language would you like to learn?" },
  { title: "Where are you starting?", detail: "We'll help you find the right place to begin." },
  { title: "What brings you to Fidel?", detail: "Choose what matters most to you." },
  { title: "Set your daily goal", detail: "How many words would you like to learn each day?" },
  { title: "Make yourself comfortable", detail: "Choose how Fidel looks. Try a theme to preview it now." },
] as const;

const levels: { value: Level; title: string; detail: string }[] = [
  { value: "beginner", title: "Complete beginner", detail: "I'm starting from zero." },
  { value: "some", title: "I know a little", detail: "I already know a few words and phrases." },
  { value: "conversational", title: "I can have simple conversations", detail: "I understand some of the language." },
  { value: "improving", title: "I want to improve", detail: "I know the language but want to get better." },
];

const motivations: { value: Motivation; title: string; detail: string }[] = [
  { value: "family", title: "Family & friends", detail: "Connect with the people I care about." },
  { value: "conversation", title: "Everyday conversations", detail: "Speak more naturally in daily life." },
  { value: "culture", title: "Culture & heritage", detail: "Connect with my roots and culture." },
  { value: "work", title: "Work & education", detail: "Use the language professionally or academically." },
  { value: "travel", title: "Travel", detail: "Feel confident visiting new places." },
  { value: "literacy", title: "Reading & writing", detail: "Improve my language and literacy skills." },
  { value: "personal", title: "Personal growth", detail: "Learn something new for myself." },
];

const goals: { value: Goal; title: string; detail: string }[] = [
  { value: 5, title: "5 words", detail: "A small daily habit" },
  { value: 10, title: "10 words", detail: "A comfortable pace" },
  { value: 15, title: "15 words", detail: "Ready to make progress" },
  { value: 20, title: "20 words", detail: "I'm ready for more" },
];

function Choice({ title, detail, selected, onPress, language, style, compact = false }: {
  title: string; detail?: string; selected: boolean; onPress: () => void; language?: LearningLanguage; style?: StyleProp<ViewStyle>; compact?: boolean;
}) {
  const color = usePalette();
  return <Press label={`${title}${detail ? `. ${detail}` : ""}`} selected={selected} onPress={onPress}
    style={[{ minHeight: language ? 78 : compact ? 78 : 72, flexDirection: "row", alignItems: "center", gap: compact ? 7 : 14,
      paddingHorizontal: 16, paddingVertical: 12, borderWidth: selected ? 2 : 1,
      borderColor: selected ? color.gold : color.line, borderRadius: 10, backgroundColor: selected ? color.tint : color.panel }, style]}>
    {language && <Character language={language} role="student" width={38} />}
    <View style={{ flex: 1, gap: 3 }}>
      <Label size={15} strong={selected}>{title}</Label>
      {detail && !compact && <Label size={12} muted>{detail}</Label>}
    </View>
    <View style={{ width: 23, height: 23, borderRadius: 12, borderWidth: 1,
      borderColor: selected ? color.ink : color.line, backgroundColor: selected ? color.ink : "transparent",
      alignItems: "center", justifyContent: "center" }}>
      {selected && <Icon name="check" size={13} tint={color.panel} />}
    </View>
  </Press>;
}

export function OnboardingScreen({ token, prefs, preview = false, onSaved, onDone, onSkipTour, onStepChange, onAppearancePreview }: {
  token?: ApiToken; prefs?: UserPreferences; preview?: boolean; onSaved?: (saved: UserPreferences) => void;
  onDone: () => void; onSkipTour?: () => Promise<void>; onStepChange?: () => void; onAppearancePreview?: (value: Appearance) => void;
}) {
  const color = usePalette();
  const [step, setStep] = useState(0);
  const [intro, setIntro] = useState(true);
  const [complete, setComplete] = useState(false);
  const [language, setLanguage] = useState<LearningLanguage | null>(prefs?.learning_language ?? null);
  const [level, setLevel] = useState<Level | null>(prefs?.proficiency_level ?? null);
  const [selectedMotivations, setSelectedMotivations] = useState<Motivation[]>(prefs?.motivations ?? []);
  const [goal, setGoal] = useState<Goal>(prefs?.daily_goal_words ?? 5);
  const [appearance, setAppearance] = useState<Appearance>(prefs?.appearance ?? "light");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const move = (next: number) => { setStep(next); setError(undefined); onStepChange?.(); };
  const canContinue = step === 0 ? !!language : step === 1 ? !!level : step === 2 ? selectedMotivations.length > 0 : true;

  async function continueFlow() {
    if (!canContinue || busy) return;
    if (step < steps.length - 1) { move(step + 1); return; }
    if (!language || !level) return;
    if (preview) { setComplete(true); onStepChange?.(); return; }
    if (!token) return;
    setBusy(true); setError(undefined);
    try {
      const saved = await updatePreferences(token, {
        learning_language: language, proficiency_level: level, motivations: selectedMotivations,
        daily_goal_words: goal, appearance, onboarding_completed: true,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || prefs?.timezone || "UTC",
      });
      onSaved?.(saved);
      setComplete(true);
      onStepChange?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t save your plan. Try again.");
    } finally { setBusy(false); }
  }

  if (intro) return <NoelScene step={0} welcome onBegin={() => { setIntro(false); onStepChange?.(); }} />;

  const storyNote = complete ? "Ready for our first word?" : [
    language ? `${learningLanguages[language].name}. Good choice!` : "Which language shall we learn?",
    level ? "I've got a place for you." : "Tell me what you already know.",
    selectedMotivations.length ? "I'll remember that." : "What brings you here?",
    `${goal} words a day? We can do that.`,
    "Which one feels like you?",
  ][step];
  const story = <NoelScene step={complete ? 5 : step} note={storyNote} />;

  if (complete) return <View style={{ gap: 22, flexGrow: 1 }}>
    {story}
    <View style={{ gap: 22, paddingHorizontal: 20, paddingBottom: 32 }}>
    <View style={{ gap: 8 }}><Label strong size={27} style={{ letterSpacing: -0.8 }}>A new conversation starts here.</Label>
      <Label muted size={14}>Your plan is ready. Take a short tour to find your way around Fidel.</Label></View>
    <View style={{ padding: 20, borderRadius: 8, backgroundColor: color.panel, gap: 15 }}>
      {[["Learning", learningLanguages[language!].name], ["Your level", levels.find((item) => item.value === level)?.title ?? ""],
        ["Daily goal", `${goal} words`]].map(([label, value]) => <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
        <Label muted size={13}>{label}</Label><Label size={14} style={{ textAlign: "right", flexShrink: 1 }}>{value}</Label>
      </View>)}
    </View>
    <Button title={preview || (prefs?.tour_completed_version ?? 0) < TOUR_VERSION ? "Take the tour" : "Start learning"}
      primary icon="arrow" onPress={onDone} />
    <Button title="Change my answers" onPress={() => { setComplete(false); move(steps.length - 1); }} />
    {error && <Label size={12} style={{ color: color.error }}>{error}</Label>}
    {preview && <Label muted size={11}>Expo Go preview · sample lessons only</Label>}
    </View>
  </View>;

  return <View style={{ gap: 0, flexGrow: 1 }}>
    {story}
    <View style={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 38 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 18 }}><Teacher size={25} /><Label strong size={17}>Fidel<Label strong style={{ color: color.gold }}>.</Label></Label><Label muted size={12} style={{ marginLeft: "auto" }}>Step {step + 1} of {steps.length}</Label></View>
    <Progress value={step + 1} total={steps.length} label="Setup progress" />
    <View style={{ marginTop: 29, marginBottom: 24, gap: 8 }}>
      <Label strong size={28} style={{ lineHeight: 35, letterSpacing: -0.8, fontFamily: "AuthSerif" }}>{steps[step].title}</Label>
      <Label muted size={14}>{steps[step].detail}</Label>
    </View>
    <View style={{ gap: 10 }}>
      {step === 0 && learningLanguageCodes.map((code) => <Choice key={code} language={code}
        title={learningLanguages[code].name} detail={code === "om" ? "Learn words, expressions, and everyday conversations."
          : code === "am" ? "አማርኛ · Build confidence in one of Ethiopia's major languages."
            : "ትግርኛ · Begin with everyday words in Tigrinya’s own script."}
        selected={language === code} onPress={() => setLanguage(code)} />)}
      {step === 1 && levels.map((item) => <Choice key={item.value} title={item.title} detail={item.detail}
        selected={level === item.value} onPress={() => setLevel(item.value)} />)}
      {step === 2 && <><Label muted size={13} style={{ marginBottom: 4 }}>Choose all that feel right.</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 }}>{motivations.map((item) => <Choice key={item.value} title={item.title} detail={item.detail} compact style={{ width: "49%" }}
          selected={selectedMotivations.includes(item.value)} onPress={() => setSelectedMotivations((current) => current.includes(item.value)
            ? current.filter((value) => value !== item.value) : [...current, item.value])} />)}</View></>}
      {step === 3 && <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 }}>{goals.map((item) => <Choice key={item.value} title={item.title} detail={item.detail} compact style={{ width: "49%" }}
        selected={goal === item.value} onPress={() => setGoal(item.value)} />)}</View>}
      {step === 4 && (["light", "dark", "system"] as const).map((value) => <Choice key={value}
        title={value === "system" ? "System" : value === "light" ? "Light" : "Dark"}
        detail={value === "system" ? "Follow your device’s appearance." : `Use ${value} mode across Fidel.`}
        selected={appearance === value} onPress={() => { setAppearance(value); onAppearancePreview?.(value); }} />)}
    </View>
    {error && <Label size={12} style={{ color: color.error, marginTop: 16 }}>{error}</Label>}
    <View style={{ flexDirection: "row", gap: 12, marginTop: 28 }}>
      <Button title="Back" icon="back" disabled={busy} onPress={() => step === 0 ? (setIntro(true), onStepChange?.()) : move(step - 1)} style={{ flex: 1 }} />
      <Button title={step === steps.length - 1 ? "Finish setup" : "Continue"} icon="arrow" primary
        busy={busy} disabled={!canContinue || busy} onPress={() => { void continueFlow(); }} style={{ flex: 2 }} />
    </View>
    <Label muted size={12} style={{ marginTop: 20 }}>You can change these choices in Settings.</Label>
    </View>
  </View>;
}
