
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@clerk/tanstack-react-start";
import { FidelTeacherMark } from "@/components/common-ui/FidelTeacherMark";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import { NoelWeave } from "@/components/onboarding/NoelWeave";
import { characterFor } from "@/lib/character-cast";
import { InstallFidel, useFidelInstalled } from "@/components/install/InstallFidel";
import { PageState } from "@/components/common-ui/PageState";
import "@/components/common-ui/app-ui.css";
import "./onboarding.css";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  GraduationCap,
  Heart,
  Languages,
  MessageCircle,
  Pause,
  Play,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";




import { AuthLoading } from "@/components/auth/AuthLoading";
import {
  usePreferences,
  useUpdatePreferences,
} from "@/hooks/use-preferences";
import type { UserPreferences } from "@/lib/api/preferences";
import { AppearancePicker } from "@/components/theme/AppearancePicker";
import { LoaderCircle } from "lucide-react";
import { useThemePreview } from "@/components/theme/ThemeProvider";
import { onboardingAppearance, readDeviceAppearance, type Appearance } from "@/lib/theme";
import type { ReactNode } from "react";
import { PushDeviceControls } from "@/components/settings-ui/PushDeviceControls";
import { accountLinks } from "@/lib/clerk-assets";
import { TOUR_VERSION } from "@/lib/first-run";
import { currentLanguage, errorText, msg, t } from "@/i18n/translate";
import { LanguageSwitch } from "@/components/language/LanguageSwitch";

export const Route = createFileRoute("/onboarding")({
  head: () => ({ links: accountLinks() }),
  component: OnboardingPage,
});

type Language = "om" | "am" | "ti";
type Level = "beginner" | "some" | "conversational" | "improving";
type Motivation =
  | "family"
  | "conversation"
  | "culture"
  | "work"
  | "travel"
  | "literacy"
  | "personal";
type DailyGoal = 5 | 10 | 15 | 20;

type OnboardingData = {
  language: Language | null;
  level: Level | null;
  motivations: Motivation[];
  dailyGoal: DailyGoal;
  appearance: Appearance;
};

const steps = [
  {
    title: msg("Choose your language"),
  },
  {
    title: msg("Where are you starting?"),
  },
  {
    title: msg("What brings you to Fidel?"),
  },
  {
    title: msg("Set your daily goal"),
  },
  {
    title: msg("Make yourself comfortable"),
  },
];

const languages = [
  {
    id: "om" as const,
    name: msg("Afaan Oromoo"),
    nativeName: "Afaan Oromoo",
    symbol: "A",
    colors: "bg-[var(--sand)]/60",
  },
  {
    id: "am" as const,
    name: msg("Amharic"),
    nativeName: "አማርኛ",
    symbol: "አ",
    colors: "bg-[var(--foam)]",
  },
  {
    id: "ti" as const,
    name: msg("Tigrinya"),
    nativeName: "ትግርኛ",
    symbol: "ት",
    colors: "bg-[var(--foam)]",
  },
];

const levels = [
  {
    id: "beginner" as const,
    icon: Sparkles,
    title: msg("Complete beginner"),
  },
  {
    id: "some" as const,
    icon: BookOpen,
    title: msg("I know a little"),
  },
  {
    id: "conversational" as const,
    icon: MessageCircle,
    title: msg("I can have simple conversations"),
  },
  {
    id: "improving" as const,
    icon: GraduationCap,
    title: msg("I want to improve"),
  },
];

const motivations = [
  {
    id: "family" as const,
    icon: Heart,
    title: msg("Family & friends"),
  },
  {
    id: "conversation" as const,
    icon: MessageCircle,
    title: msg("Everyday conversations"),
  },
  {
    id: "culture" as const,
    icon: Languages,
    title: msg("Culture & heritage"),
  },
  {
    id: "work" as const,
    icon: GraduationCap,
    title: msg("Work & education"),
  },
  {
    id: "travel" as const,
    icon: Sparkles,
    title: msg("Travel"),
  },
  {
    id: "literacy" as const,
    icon: BookOpen,
    title: msg("Reading & writing"),
  },
  {
    id: "personal" as const,
    icon: Target,
    title: msg("Personal growth"),
  },
];

const dailyGoals = [
  {
    id: 5 as const,
    icon: Zap,
  },
  {
    id: 10 as const,
    icon: BookOpen,
  },
  {
    id: 15 as const,
    icon: Target,
  },
  {
    id: 20 as const,
    icon: Trophy,
  },
];

function OnboardingPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const preferencesQuery = usePreferences();

  useEffect(() => {
    if (!isLoaded || isSignedIn) return;
    window.location.replace("/sign-in?redirect=%2Fonboarding");
  }, [isLoaded, isSignedIn]);

  if (!isLoaded || !isSignedIn || preferencesQuery.isPending) {
    return <AuthLoading />;
  }

  if (preferencesQuery.isError) {
    return <main className="app-standalone"><h1>{t("Let’s get you started")}</h1><PageState kind="error" title={t("We couldn’t load your setup")} description={errorText(preferencesQuery.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => void preferencesQuery.refetch()} /></main>;
  }

  return <OnboardingFlow initialPreferences={preferencesQuery.data} />;
}

function OnboardingFlow({
  initialPreferences,
}: {
  initialPreferences: UserPreferences;
}) {
  const navigate = useNavigate();
  const previewAppearance = useThemePreview();
  const updatePreferences = useUpdatePreferences();
  const [intro, setIntro] = useState(!initialPreferences.onboarding_completed);
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState(
    initialPreferences.onboarding_completed,
  );
  const [data, setData] = useState<OnboardingData>({
    language: initialPreferences.learning_language,
    level: initialPreferences.proficiency_level,
    motivations: initialPreferences.motivations,
    dailyGoal: initialPreferences.daily_goal_words,
    appearance: onboardingAppearance(initialPreferences.appearance, initialPreferences.onboarding_completed, readDeviceAppearance()),
  });



  const canContinue =
    (step === 0 && data.language !== null) ||
    (step === 1 && data.level !== null) ||
    (step === 2 && data.motivations.length > 0) ||
    step === 3 || step === 4;


  function toggleMotivation(id: Motivation) {
    setData((current) => ({
      ...current,
      motivations: current.motivations.includes(id)
        ? current.motivations.filter((item) => item !== id)
        : [...current.motivations, id],
    }));
  }

  async function handleContinue() {
    if (!canContinue) return;

    if (step < steps.length - 1) {
      setStep((current) => current + 1);
      return;
    }

    if (!data.language || !data.level) return;

    try {
      await updatePreferences.mutateAsync({
        learning_language: data.language,
        proficiency_level: data.level,
        motivations: data.motivations,
        daily_goal_words: data.dailyGoal,
        appearance: data.appearance,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        interface_language: currentLanguage(),
        onboarding_completed: true,
      });
      setCompleted(true);
    } catch {
      // The mutation exposes the API error beside the navigation controls.
    }
  }

  function handleBack() {
    if (completed) {
      setCompleted(false);
      setStep(steps.length - 1);
      return;
    }

    if (step > 0) {
      setStep((current) => current - 1);
    } else {
      setIntro(true);
    }
  }

  function handleStartLearning() {
    void navigate({ to: "/Home" });
  }

  return <OnboardingView intro={intro} onBegin={() => setIntro(false)} step={step} data={data} completed={completed} tourPending={initialPreferences.tour_completed_version < TOUR_VERSION} canContinue={Boolean(canContinue)} isSaving={updatePreferences.isPending} error={updatePreferences.error ? errorText(updatePreferences.error, "Couldn’t save your settings.") : undefined} notificationControl={completed ? <PushDeviceControls variant="onboarding" /> : undefined} onBack={handleBack} onContinue={() => void handleContinue()} onStart={handleStartLearning} onLanguage={(language) => setData((current) => ({ ...current, language }))} onLevel={(level) => setData((current) => ({ ...current, level }))} onMotivation={toggleMotivation} onGoal={(dailyGoal) => setData((current) => ({ ...current, dailyGoal }))} onAppearance={(appearance) => { setData((current) => ({ ...current, appearance })); previewAppearance(appearance); }} />;
}

type OnboardingViewProps = {
 intro?: boolean; onBegin?: () => void; step: number; data: OnboardingData; completed: boolean; tourPending?: boolean; canContinue: boolean; isSaving?: boolean; error?: string; notificationControl?: ReactNode;
 onBack: () => void; onContinue: () => void; onStart: () => void;
 onLanguage: (value: Language) => void; onLevel: (value: Level) => void;
 onMotivation: (value: Motivation) => void; onGoal: (value: DailyGoal) => void; onAppearance: (value: Appearance) => void;
};

const storyLines = [
  msg("Start with a hello."),
  msg("Start from where you are."),
  msg("Keep your reason close."),
  msg("A few words, every day."),
  msg("Make this place yours."),
];

function OnboardingStory({ step, data, completed }: { step: number; data: OnboardingData; completed: boolean }) {
  const [motionPaused, setMotionPaused] = useState(false);
  const language = languages.find((item) => item.id === data.language);
  const note = completed ? t("Ready for our first word?") : [
    language ? t("{language}. Good choice!", { language: t(language.name) }) : t("Which language shall we learn?"),
    data.level ? t("I've got a place for you.") : t("Tell me what you already know."),
    data.motivations.length ? t("I'll remember that.") : t("What brings you here?"),
    t("{count} words a day? We can do that.", { count: data.dailyGoal }),
    t("Which one feels like you?"),
  ][step];
  return <aside className={`onboarding-story onboarding-story--${completed ? "complete" : step} ${motionPaused ? "onboarding-story--paused" : ""}`} aria-label={t("A note from Noel")}>
    <NoelWeave />
    <div className="onboarding-story-top"><span>{t("Noel, your guide")}</span><span className="onboarding-story-controls"><button type="button" onClick={() => setMotionPaused((paused) => !paused)} aria-label={motionPaused ? t("Play Noel's animation") : t("Pause Noel's animation")}>{motionPaused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}</button></span></div>
    <div className="onboarding-story-art" key={completed ? "complete" : step}>
      <span className="onboarding-story-glyph" aria-hidden="true">{language?.nativeName ?? "ፊደል"}</span>
      <p className="onboarding-speech" aria-live="polite">{note}</p>
      <div className="onboarding-guide"><NoelGuide step={completed ? 5 : step} /></div>
      <div className="onboarding-scene-detail" aria-hidden="true">{completed ? "እንጀምር" : step === 0 ? "ሰላም  ·  Akkam  ·  ሰላም" : step === 3 ? t("{dailyGoal} words / day", { dailyGoal: data.dailyGoal }) : language?.nativeName ?? "ፊደል"}</div>
    </div>
    <div className="onboarding-story-bottom"><h2>{completed ? t("Let's begin.") : t(storyLines[step])}</h2></div>
  </aside>;
}

export function OnboardingView({ intro, onBegin, step, data, completed, tourPending, canContinue, isSaving, error, notificationControl, onBack, onContinue, onStart, onLanguage, onLevel, onMotivation, onGoal, onAppearance }: OnboardingViewProps) {
  const installed = useFidelInstalled();
  const [welcomePaused, setWelcomePaused] = useState(false);
  const language = languages.find((item) => item.id === data.language);
  const level = levels.find((item) => item.id === data.level);
  if (intro) return <main className={`onboarding-welcome ${welcomePaused ? "onboarding-welcome--paused" : ""}`}>
    <NoelWeave />
    <Link to="/" className="app-wordmark" aria-label={t("Fidel home")}><FidelTeacherMark className="app-header-mark" /><span>Fidel<span className="app-wordmark-dot">.</span></span></Link>
    <button type="button" className="onboarding-welcome-motion" onClick={() => setWelcomePaused((paused) => !paused)} aria-label={welcomePaused ? t("Play Noel's scene") : t("Pause Noel's scene")}>{welcomePaused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}</button>
    <div className="onboarding-welcome-center">
      <div className="onboarding-welcome-guide"><NoelGuide step={0} /></div>
      <h1>{t("Hi, I'm Noel.")}</h1>
      <p>{t("Tell me a little about yourself. We'll find the right words to start with.")}</p>
      <button type="button" className="app-primary" onClick={onBegin}>{t("Let's begin")} <ArrowRight size={18} aria-hidden="true" /></button>
    </div>
    <LanguageSwitch />
    <span className="onboarding-welcome-foot">{t("A word at a time, together.")}</span>
  </main>;
  return <main className="fidel-onboarding">
    <OnboardingStory step={step} data={data} completed={completed} />
    <div className="onboarding-work">
      <header className="onboarding-header">
        <Link to="/" className="app-wordmark" aria-label={t("Fidel home")}><FidelTeacherMark className="app-header-mark" /><span>Fidel<span className="app-wordmark-dot">.</span></span></Link>
        {!completed && <span>{t("Step {value} of {count}", { value: step + 1, count: steps.length })}</span>}
      </header>
      <div className="onboarding-content">
        {completed ? <section className="onboarding-complete">
          <h1>{t("A new conversation starts here.")}</h1>
          <p>{tourPending ? t("Your plan is ready. Take a short tour to find your way around Fidel.") : t("Your learning plan is ready.")}</p>
          <dl><div><dt>{t("Learning")}</dt><dd>{language ? t(language.name) : t("Your language")}</dd></div><div><dt>{t("Your level")}</dt><dd>{level ? t(level.title) : t("Your level")}</dd></div><div><dt>{t("Daily goal")}</dt><dd>{t("{dailyGoal} words", { dailyGoal: data.dailyGoal })}</dd></div></dl>
          <div className="onboarding-finish-actions"><button type="button" className="app-primary" disabled={isSaving} onClick={onStart}>{tourPending ? t("Take the tour") : t("Start learning")}<ArrowRight size={18} aria-hidden="true" /></button><button type="button" className="app-secondary" disabled={isSaving} onClick={onBack}>{t("Change my answers")}</button></div>
          {error && <p className="app-error" role="alert">{error}</p>}
          {notificationControl}
          {!installed && <div className="onboarding-install"><p>{t("Want Fidel on your home screen?")}</p><InstallFidel /></div>}
        </section> : <>
          <progress className="onboarding-progress" value={step + 1} max={steps.length} aria-label={t("Setup progress")} />
          <header className="onboarding-title"><h1>{t(steps[step].title)}</h1></header>
          <fieldset className={`onboarding-options onboarding-options--${step}`} disabled={isSaving}><legend className="sr-only">{t(steps[step].title)}</legend>
            {step === 0 && languages.map((item) => <Choice key={item.id} selected={data.language === item.id} title={t(item.name) === item.nativeName || item.id === "om" ? t(item.name) : `${t(item.name)} · ${item.nativeName}`} image={characterFor(item.id, "student").image} onClick={() => onLanguage(item.id)} />)}
            {step === 1 && levels.map((item) => <Choice key={item.id} selected={data.level === item.id} title={t(item.title)} onClick={() => onLevel(item.id)} />)}
            {step === 2 && <><p className="onboarding-select-note">{t("Choose all that feel right.")}</p>{motivations.map((item) => <Choice key={item.id} selected={data.motivations.includes(item.id)} title={t(item.title)} onClick={() => onMotivation(item.id)} />)}</>}
            {step === 3 && dailyGoals.map((item) => <Choice key={item.id} selected={data.dailyGoal === item.id} title={t("{count} words", { count: item.id })} onClick={() => onGoal(item.id)} />)}
            {step === 4 && <AppearancePicker value={data.appearance} onChange={onAppearance} />}
          </fieldset>
          {error && <p className="app-error" role="alert">{error}</p>}
          <div className="onboarding-actions"><button type="button" className="app-secondary" onClick={onBack} disabled={isSaving}><ArrowLeft size={17} aria-hidden="true" />{t("Back")}</button><button type="button" className="app-primary" onClick={onContinue} disabled={!canContinue || isSaving}>{isSaving && <LoaderCircle size={17} className="app-spinner" aria-hidden="true" />}{step === steps.length - 1 ? t("Finish setup") : t("Continue")}<ArrowRight size={17} aria-hidden="true" /></button></div>
          <p className="onboarding-note">{t("You can change these choices in Settings.")}</p>
        </>}
      </div>
    </div>
  </main>;
}

function Choice({ selected, title, image, onClick }: { selected: boolean; title: string; image?: string; onClick: () => void }) {
 return <button type="button" className="app-choice" aria-pressed={selected} onClick={onClick}>{image && <img className="app-choice-character" src={image} alt="" width="40" height="52" />}<span><strong>{title}</strong></span><span className="choice-check" aria-hidden="true">{selected && <Check size={16} />}</span></button>;
}
