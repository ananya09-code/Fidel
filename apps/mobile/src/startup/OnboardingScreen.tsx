import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Animated, BackHandler, Easing, Image, ScrollView, StyleSheet, Text, useAnimatedValue, useWindowDimensions, View } from "react-native";
import type { UserPreferences } from "@/lib/api/preferences";
import { learningLanguageCodes, learningLanguages } from "@/lib/languages";
import { canAdvanceSetup, onboardingDraft } from "../profile/account-settings-state";
import { Character } from "../shared/Character";
import { useReducedLessonMotion } from "../shared/lesson-motion";
import { NoelScene } from "./NoelScene";
import { Button, grow, Icon, Label, PageHeading, Press, Problem, Progress, row, Teacher, usePalette, WordText } from "../ui";

// The web landing's woven grid, rendered as a repeating tile.
const wovenLight = require("../../assets/ui/woven-grid.png");
const wovenDark = require("../../assets/ui/woven-grid-dark.png");

type SetupChoices =ReturnType<typeof onboardingDraft>;
export type CompletedSetup = Omit<SetupChoices, "proficiency_level"> & { proficiency_level: NonNullable<SetupChoices["proficiency_level"]> };

const steps = [
  ["Choose your language", "Which language would you like to learn?"],
  ["Where are you starting?", "We’ll help you find the right place to begin."],
  ["What brings you to Fidel?", "Choose what matters most to you."],
  ["Set your daily goal", "How many words would you like to learn each day?"],
  ["Make yourself comfortable", "Choose how Fidel looks. Try a theme to preview it now."],
] as const;

const languageNotes = {
  om: "Learn words, expressions, and everyday conversations.",
  am: "Build confidence in one of Ethiopia’s major languages.",
  ti: "Begin with everyday words in Tigrinya’s own script.",
};
const levels = [
  ["beginner", "Complete beginner", "I’m starting from zero."],
  ["some", "I know a little", "I already know a few words and phrases."],
  ["conversational", "I can have simple conversations", "I understand some of the language."],
  ["improving", "I want to improve", "I know the language but want to get better."],
] as const;
const motivations = [
  ["family", "Family & friends"], ["conversation", "Everyday conversations"], ["culture", "Culture & heritage"],
  ["work", "Work & education"], ["travel", "Travel"], ["literacy", "Reading & writing"], ["personal", "Personal growth"],
] as const;
const goals = [5, 10, 15, 20] as const;
const themes = [
  ["light", "Light", "Use light mode across Fidel."],
  ["dark", "Dark", "Use dark mode across Fidel."],
  ["system", "System", "Follow your device’s appearance."],
] as const;

function SetupChoice({ title, detail, nativeName, selected, disabled, onPress, children }: {
  title: string; detail?: string; nativeName?: string; selected: boolean; disabled: boolean; onPress: () => void; children?: ReactNode;
}) {
  const color = usePalette();
  const lead = nativeName ? nativeName + " · " : "";
  return <Press label={[title, lead + (detail ?? "")].filter(Boolean).join(". ")} selected={selected} disabled={disabled} onPress={onPress}
    style={[row, styles.choice, {
      borderWidth: selected ? 2 : 1, paddingHorizontal: selected ? 14 : 15,
      borderColor: selected ? color.gold : color.line, backgroundColor: selected ? color.tint : color.panel,
    }]}>
    {children}
    <View style={grow}>
      <Label strong={selected} size={14}>{title}</Label>
      {detail && <Label muted size={12}>
        {nativeName && <WordText size={12} regular selectable={false} style={{ color: color.muted }}>{lead}</WordText>}
        {detail}
      </Label>}
    </View>
    <View style={[styles.mark, { borderColor: selected ? color.action : color.line, backgroundColor: selected ? color.action : "transparent" }]}>
      {selected && <Icon name="check" size={13} tint={color.actionInk} />}
    </View>
  </Press>;
}

function ChoiceGrid({ items }: { items: ReactNode[] }) {
  const { width, fontScale } = useWindowDimensions();
  if (width < 340 || fontScale > 1.35) return <View style={styles.options}>{items}</View>;
  return <View style={styles.options}>
    {Array.from({ length: Math.ceil(items.length / 2) }, (_, index) => <View key={index} style={styles.gridRow}>
      <View style={grow}>{items[index * 2]}</View><View style={grow}>{items[index * 2 + 1]}</View>
    </View>)}
  </View>;
}

function StepEntrance({ children, paused }: { children: ReactNode; paused: boolean }) {
  const reduced = useReducedLessonMotion();
  const arrival = useAnimatedValue(1);
  useEffect(() => {
    arrival.setValue(reduced || paused ? 1 : 0);
    if (reduced || paused) return;
    const animation = Animated.timing(arrival, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [arrival, paused, reduced]);
  return <Animated.View style={[styles.form, { opacity: arrival, transform: [
    { translateY: arrival.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
  ] }]}>{children}</Animated.View>;
}

export function OnboardingScreen({ initial, onSave, onStart, onAppearancePreview, tourPending, exit, preview }: {
  initial: Parameters<typeof onboardingDraft>[0];
  onSave: (choices: CompletedSetup & { onboarding_completed: true }) => Promise<CompletedSetup>;
  onStart: (choices: CompletedSetup) => void;
  onAppearancePreview: (appearance: UserPreferences["appearance"]) => void;
  tourPending: boolean;
  exit?: ReactNode;
  preview?: boolean;
}) {
  const color = usePalette();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [step, setStep] = useState(-1);
  const [paused, setPaused] = useState(false);
  const [choices, setChoices] = useState(() => onboardingDraft(initial));
  const saving = useRef(false);
  const scrollTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const save = useMutation({
    mutationFn: (data: CompletedSetup) => onSave({ ...data, onboarding_completed: true }),
    onSuccess: scrollTop,
    onSettled: () => { saving.current = false; },
  });
  const lastStep = step === steps.length - 1;
  const setChoice = <K extends keyof SetupChoices,>(field: K, value: SetupChoices[K]) =>
    setChoices((previous) => ({ ...previous, [field]: value }));
  const move = (next: number) => { setStep(next); scrollTop(); };
  const toggleMotion = () => setPaused((previous) => !previous);
  const speech = [
    learningLanguages[choices.learning_language].name + ". Good choice!",
    choices.proficiency_level ? "I’ve got a place for you." : "Tell me what you already know.",
    choices.motivations.length ? "I’ll remember that." : "What brings you here?",
    choices.daily_goal_words + " words a day? We can do that.",
    "Which one feels like you?",
  ][step];

  useEffect(() => {
    if (step < 0 || save.isSuccess) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!saving.current) {
        setStep((previous) => Math.max(-1, previous - 1));
        scroll.current?.scrollTo({ y: 0, animated: false });
      }
      return true;
    });
    return () => back.remove();
  }, [step, save.isSuccess]);

  if (step < 0) return <ScrollView ref={scroll} style={{ backgroundColor: "#a8d1a0" }} contentContainerStyle={styles.welcome}>
    <NoelScene scene={0} paused={paused} onToggle={toggleMotion} welcome={{ onBegin: () => move(0), exit, preview }} />
  </ScrollView>;

  const completed = save.data;
  return <View style={[grow, { backgroundColor: color.paper }]}>
    <Image source={color.dark ? wovenDark : wovenLight} resizeMode="repeat" accessible={false} pointerEvents="none" style={styles.woven} />
    <ScrollView ref={scroll} style={grow} contentContainerStyle={styles.page}>
    <NoelScene scene={completed ? 6 : step + 1} paused={paused} onToggle={toggleMotion}
      speech={completed ? "Ready for our first word?" : speech} />
    {completed ? <View style={[styles.form, styles.finish]}>
      <PageHeading title="A new conversation starts here."
        detail={tourPending ? "Your plan is ready. Take a short tour to find your way around Fidel." : "Your learning plan is ready."} />
      <View style={[styles.summary, { backgroundColor: color.panel }]}>
        {([["Learning", learningLanguages[completed.learning_language].name],
          ["Your level", levels.find(([level]) => level === completed.proficiency_level)?.[1]],
          ["Daily goal", completed.daily_goal_words + " words"]] as const).map(([title, value]) =>
          <View key={title} style={row}><Label muted size={13} style={grow}>{title}</Label><Label size={14} style={styles.summaryValue}>{value}</Label></View>)}
      </View>
      <Button primary title={tourPending ? "Take the tour" : "Start learning"} icon="arrow" onPress={() => onStart(completed)} />
      <Button title="Change my answers" onPress={() => { save.reset(); move(steps.length - 1); }} />
    </View> : <View style={styles.work}>
      <View style={styles.options}>
        <View style={row}>
          <Teacher size={25} />
          <Label size={17} strong style={grow}>Fidel<Label size={17} strong style={{ color: color.gold }}>.</Label></Label>
          <Label muted size={12}>Step {step + 1} of {steps.length}</Label>
        </View>
        <Progress value={step + 1} total={steps.length} label="Setup progress" />
      </View>
      <StepEntrance key={step} paused={paused}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={[styles.title, { color: color.ink }]}>{steps[step][0]}</Text>
          <Label muted>{steps[step][1]}</Label>
        </View>
        {step === 0 && <View style={styles.options}>{learningLanguageCodes.map((language) =>
          <SetupChoice key={language} title={learningLanguages[language].name} detail={languageNotes[language]}
            nativeName={language === "om" ? undefined : learningLanguages[language].nativeName}
            selected={choices.learning_language === language} disabled={save.isPending} onPress={() => setChoice("learning_language", language)}>
            <Character language={language} width={38} />
          </SetupChoice>)}</View>}
        {step === 1 && <View style={styles.options}>{levels.map(([level, title, detail]) =>
          <SetupChoice key={level} title={title} detail={detail}
            selected={choices.proficiency_level === level} disabled={save.isPending} onPress={() => setChoice("proficiency_level", level)} />)}</View>}
        {step === 2 && <View style={styles.options}>
          <Label muted size={13}>Choose all that feel right.</Label>
          <ChoiceGrid items={motivations.map(([value, title]) =>
            <SetupChoice key={value} title={title} selected={choices.motivations.includes(value)} disabled={save.isPending}
              onPress={() => setChoices((previous) => ({
                ...previous, motivations: previous.motivations.includes(value) ? previous.motivations.filter((item) => item !== value) : [...previous.motivations, value],
              }))} />)} />
        </View>}
        {step === 3 && <ChoiceGrid items={goals.map((value) =>
          <SetupChoice key={value} title={value + " words"} selected={choices.daily_goal_words === value}
            disabled={save.isPending} onPress={() => setChoice("daily_goal_words", value)} />)} />}
        {step === 4 && <View style={styles.options}>{themes.map(([value, title, detail]) =>
          <SetupChoice key={value} title={title} detail={detail} selected={choices.appearance === value}
            disabled={save.isPending} onPress={() => { setChoice("appearance", value); onAppearancePreview(value); }} />)}</View>}
        {save.error && <Problem error={save.error} />}
        <View style={styles.actions}>
          <Button title="Back" icon="back" disabled={save.isPending} style={styles.back} onPress={() => move(step - 1)} />
          <Button primary title={lastStep ? "Finish setup" : "Continue"} icon="arrow" busy={save.isPending}
            style={styles.next} disabled={!canAdvanceSetup(step, choices)} onPress={() => {
              if (saving.current || !canAdvanceSetup(step, choices)) return;
              if (!lastStep) { move(step + 1); return; }
              if (choices.proficiency_level) {
                saving.current = true;
                save.mutate({ ...choices, proficiency_level: choices.proficiency_level });
              }
            }} />
        </View>
        <Label muted size={12}>{preview ? "Design preview · Choices are kept for this preview." : "You can change these choices in Settings."}</Label>
      </StepEntrance>
    </View>}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  welcome: { flexGrow: 1 },
  woven: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  page: { width: "100%", maxWidth: 580, alignSelf: "center", paddingHorizontal: 8, paddingTop: 8, paddingBottom: 30 },
  work: { paddingHorizontal: 12, paddingTop: 17, gap: 26 },
  finish: { paddingHorizontal: 12, paddingTop: 24 },
  form: { gap: 22 },
  heading: { gap: 7 },
  title: { fontFamily: "Merriweather", fontSize: 27, lineHeight: 35, letterSpacing: -0.65 },
  options: { gap: 9 },
  choice: { minHeight: 72, paddingVertical: 10, borderRadius: 10, flexGrow: 1 },
  mark: { width: 22, height: 22, alignItems: "center", justifyContent: "center", borderRadius: 11, borderWidth: 1 },
  gridRow: { flexDirection: "row", gap: 8, alignItems: "stretch" },
  actions: { flexDirection: "row", gap: 10 },
  back: { flex: 1, minHeight: 46 },
  next: { flex: 1.85, minHeight: 46 },
  summary: { borderRadius: 10, paddingVertical: 15, paddingHorizontal: 18, gap: 14 },
  summaryValue: { maxWidth: "62%", textAlign: "right" },
});
