import { useState } from "react";
import { useUser } from "@clerk/expo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";
import { getDashboard, getStudyActivity } from "@/lib/api/dashboard";
import { updatePreferences, type UserPreferences } from "@/lib/api/preferences";
import { deleteProfile, getProfile } from "@/lib/api/profile";
import { learningLanguageCodes, learningLanguages } from "@/lib/languages";
import type { ApiToken } from "./api";
import { proficiencyOptions, settingsDraft } from "./account-settings-state";
import { Character } from "./Character";
import type { Course } from "./LearnerScreens";
import { AccountHeading, PracticePattern, ProfileScreen } from "./ProfileScreen";
import { SettingsScreen } from "./SettingsScreen";
import { Button, Card, Copy, grow, Heading, Icon, Label, Loading, PageHeading, Press, Problem, Progress, row, Teacher, usePalette, WordText } from "./ui";

export function Profile({ token, language, openSettings, goLearn }: Course & { openSettings: () => void; goLearn: () => void }) {
  const { user } = useUser();
  const dashboard = useQuery({ queryKey: ["dashboard", language], queryFn: ({ signal }) => getDashboard(token, language, signal) });
  const activity = useQuery({ queryKey: ["activity", language], queryFn: ({ signal }) => getStudyActivity(token, language, signal) });
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => getProfile(token) });
  const heading = <AccountHeading title="Your profile" detail="Look how far your words have taken you." />;
  if (dashboard.isPending || profile.isPending) return <>{heading}<Loading label="Loading your profile" /></>;
  if (dashboard.isError || profile.isError) return <>{heading}<Problem error={dashboard.error ?? profile.error}
    retry={() => void Promise.all([dashboard.refetch(), profile.refetch()])} /></>;

  const local = profile.data;
  const name = user?.fullName || local.display_name || user?.username || local.username || "Fidel learner";
  const joined = new Date(local.created_at);
  const joinedLabel = Number.isNaN(joined.getTime()) ? "Fidel learner" :
    `Joined ${new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(joined)}`;
  return <ProfileScreen name={name} username={user?.username ?? local.username}
    email={user?.primaryEmailAddress?.emailAddress ?? local.email} imageUrl={user?.hasImage ? user.imageUrl : local.image_url}
    language={language} joinedLabel={joinedLabel} dashboard={dashboard.data} openSettings={openSettings} goLearn={goLearn}
    activity={activity.isPending ? <Loading label="Loading study activity" /> : activity.isError ?
      <Problem error={activity.error} retry={() => void activity.refetch()} /> :
      <PracticePattern key={`${activity.data.start_date}:${activity.data.timezone}`} activity={activity.data} />} />;
}

export function Settings({ token, prefs, onSignOut, onAppearancePreview }: {
  token: ApiToken; prefs: UserPreferences; onSignOut: () => Promise<void>;
  onAppearancePreview: (value: UserPreferences["appearance"]) => void;
}) {
  const client = useQueryClient();
  const { user } = useUser();
  return <SettingsScreen initial={settingsDraft(prefs)} onAppearance={onAppearancePreview} onSignOut={onSignOut}
    onSave={async (draft) => {
      const updated = await updatePreferences(token, draft);
      client.setQueryData(["preferences"], updated);
      void client.invalidateQueries({ queryKey: ["dashboard"] });
      return settingsDraft(updated);
    }}
    onDelete={async () => {
      if (!user) throw new Error("Your account could not be loaded.");
      await deleteProfile(token);
      await user.delete();
      await onSignOut();
    }} />;
}

function Options<T extends string | number>({ items, value, onChoose, inline }: {
  items: readonly { value: T; label: string; detail?: string }[]; value: T; onChoose: (value: T) => void; inline?: boolean;
}) {
  const color = usePalette();
  return <View style={{ flexDirection: inline ? "row" : "column", flexWrap: inline ? "wrap" : "nowrap", gap: 6 }}>
    {items.map((item) => {
      const chosen = value === item.value;
      return <Press key={item.value} label={item.detail ? `${item.label}, ${item.detail}` : item.label} selected={chosen} onPress={() => onChoose(item.value)}
        style={[row, { flex: inline ? 1 : undefined, minWidth: inline ? 60 : undefined, minHeight: 47, paddingHorizontal: 10, paddingVertical: 8,
          justifyContent: inline ? "center" : "space-between", borderRadius: 7, borderWidth: 1, borderColor: chosen ? color.gold : color.line,
          backgroundColor: chosen ? color.tint : color.panel }]}>
        <View style={inline ? undefined : grow}><Label strong={chosen} size={14} style={inline ? { textAlign: "center" } : undefined}>{item.label}</Label>{item.detail && <WordText size={14}>{item.detail}</WordText>}</View>
        {chosen && !inline && <Icon name="check" size={17} tint={color.success} />}
      </Press>;
    })}
  </View>;
}

const levels = (Object.keys(proficiencyOptions) as (keyof typeof proficiencyOptions)[])
  .map((value) => ({ value, label: proficiencyOptions[value] }));
const themes = [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "Device" }] as const;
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

export function Onboarding({ token, prefs, onSignOut, onStepChange, onAppearancePreview }: {
  token: ApiToken; prefs: UserPreferences; onSignOut: () => Promise<void>; onStepChange: () => void;
  onAppearancePreview: (value: UserPreferences["appearance"]) => void;
}) {
  const color = usePalette();
  const client = useQueryClient();
  const [language, setLanguage] = useState(prefs.learning_language);
  const [goal, setGoal] = useState(prefs.daily_goal_words);
  const [appearance, setAppearance] = useState(prefs.appearance);
  const [level, setLevel] = useState(prefs.proficiency_level ?? "beginner");
  const [selectedMotivations, setSelectedMotivations] = useState<UserPreferences["motivations"]>(prefs.motivations);
  const [step, setStep] = useState(0);
  const save = useMutation({
    mutationFn: () => updatePreferences(token, {
      learning_language: language, daily_goal_words: goal, appearance, proficiency_level: level,
      motivations: selectedMotivations, onboarding_completed: true,
    }),
    onSuccess: (result) => {
      client.setQueryData(["preferences"], result);
      void client.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  const languagePicker = <Card><Heading>Learning language</Heading>
    {learningLanguageCodes.map((code) => <Press key={code} selected={language === code} onPress={() => setLanguage(code)}
      style={[row, { minHeight: 82, padding: 10, borderWidth: 1, borderColor: language === code ? color.gold : color.line, borderRadius: 8 }]}>
      <Character language={code} width={46} />
      <View style={grow}><Label strong>{learningLanguages[code].name}</Label><WordText size={14}>{learningLanguages[code].nativeName}</WordText></View>
      {language === code && <Icon name="check" size={18} tint={color.success} />}
    </Press>)}
  </Card>;
  const levelPicker = <Card><Heading>Your level</Heading><Options items={levels} value={level} onChoose={setLevel} /></Card>;
  const goalPicker = <Card><Heading>Daily word goal</Heading><Copy>How many words do you want to learn each day?</Copy>
    <Options inline items={([5, 10, 15, 20] as const).map((value) => ({ value, label: String(value) }))} value={goal} onChoose={setGoal} />
  </Card>;
  const appearancePicker = <Card><Heading>Appearance</Heading>
    <Options inline items={themes} value={appearance} onChoose={(value) => { setAppearance(value); onAppearancePreview(value); }} />
    <Label muted size={12}>Preview now. Save changes to remember it.</Label></Card>;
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
    <View style={row}><Teacher size={56} /><View style={grow}><Label muted size={13}>Step {step + 1} of 5</Label>
      <PageHeading title={["Choose your language", "Find your starting point", "What brings you here?", "Set a daily goal", "Make it yours"][step]} /></View></View>
    <Progress value={step + 1} total={5} label="Onboarding progress" />
    {step === 0 && languagePicker}
    {step === 1 && levelPicker}
    {step === 2 && motivationPicker}
    {step === 3 && goalPicker}
    {step === 4 && appearancePicker}
    {save.error && <Problem error={save.error} />}
    {step < 4 ? <Button kind="gold" title="Continue" icon="arrow" disabled={step === 2 && selectedMotivations.length === 0} onPress={() => move(step + 1)} /> :
      <Button kind="gold" title="Start learning" busy={save.isPending} onPress={() => save.mutate()} />}
    {step > 0 ? <Button kind="quiet" title="Back" icon="back" onPress={() => move(step - 1)} /> : <SignOut onSignOut={onSignOut} />}
  </>;
}
