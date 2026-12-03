import { ClerkProvider, useAuth, useUser } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Application from "expo-application";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { useFonts } from "expo-font";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { BackHandler, ScrollView, StatusBar, StyleSheet, useColorScheme, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getPreferences, updatePreferences } from "@/lib/api/preferences";
import { TOUR_VERSION, UPDATE_VERSION } from "@/lib/first-run";
import type { ApiToken } from "./api";
import { AccountHeader } from "./AccountHeader";
import { Dictionary } from "./Dictionary";
import { Home, Learn } from "./LearnerScreens";
import { Profile, Settings, SignOut } from "./AccountScreens";
import { Lesson, Review } from "./Study";
import { Quest } from "./Quest";
import { HomePreview } from "./HomePreview";
import { AuthView } from "./AuthScreen";
import { OnboardingScreen } from "./OnboardingScreen";
import { MobileGuide, type GuideMode } from "./MobileGuide";
import { FeedbackContext } from "./feedback";
import { cancelAlarms } from "./alarms";
import { useAlarmLink, useAlarmSync } from "./useAlarmSync";
import { Button, Copy, grow, Icon, IconButton, type IconName, Label, Loading, palettes, Press, Problem, row, Teacher, Theme, Title, usePalette, WordText } from "./ui";

const tabs = [
  ["Home", "home"], ["Learn", "learn"], ["Review", "review"], ["Dictionary", "search"], ["Profile", "profile"],
] as const satisfies ReadonlyArray<readonly [string, IconName]>;
type Tab = typeof tabs[number][0];

export const publicKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
const applicationId = Application.applicationId;
const expoGo = applicationId
  ? applicationId.toLowerCase() === "host.exp.exponent"
  : Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export const fonts = {
  Manrope: require("../assets/fonts/Manrope-Regular.ttf"),
  ManropeBold: require("../assets/fonts/Manrope-Bold.ttf"),
  AuthSerif: require("../assets/fonts/AuthSerif.ttf"),
  Ethiopic: require("../assets/fonts/noto-serif-ethiopic.ttf"),
};

export default function App() {
  const systemDark = useColorScheme() === "dark";
  const [ready, fontError] = useFonts(fonts);
  return <SafeAreaProvider>
    <Theme.Provider value={systemDark ? palettes.dark : palettes.light}>
      {!ready && !fontError ? <Frame><Loading /></Frame> :
        publicKey ? <ClerkProvider publishableKey={publicKey} tokenCache={tokenCache}>
          {__DEV__ && expoGo ? <ExpoPreview /> : <Session />}</ClerkProvider> :
          <Frame><ScrollView contentContainerStyle={styles.body}>
            <Teacher /><Title>Fidel</Title><Problem error={new Error("Set up the mobile Clerk publishable key to sign in.")} />
          </ScrollView></Frame>}
    </Theme.Provider>
  </SafeAreaProvider>;
}

function ExpoPreview() {
  const [screen, setScreen] = useState<"auth" | "onboarding" | "home">("auth");
  const [previewAppearance, setPreviewAppearance] = useState<"light" | "dark" | "system">("light");
  const systemDark = useColorScheme() === "dark";
  const previewDark = previewAppearance === "dark" || (previewAppearance === "system" && systemDark);
  return <Theme.Provider value={screen === "onboarding" && previewDark ? palettes.dark : palettes.light}><Frame>{screen === "auth"
    ? <AuthView preview onPreviewEnter={() => setScreen("onboarding")} />
    : screen === "onboarding"
      ? <ScrollView style={{ backgroundColor: palettes.light.paper }} contentContainerStyle={{ flexGrow: 1 }}>
          <OnboardingScreen preview onDone={() => setScreen("home")}
            onAppearancePreview={setPreviewAppearance} />
        </ScrollView>
      : <HomePreview />}</Frame></Theme.Provider>;
}

function Frame({ children }: { children: ReactNode }) {
  const color = usePalette();
  return <SafeAreaView style={{ flex: 1, backgroundColor: color.frame }}>
    <StatusBar barStyle={color.dark ? "light-content" : "dark-content"} />
    {children}
  </SafeAreaView>;
}

function Session() {
  const auth = useAuth();
  if (!auth.isLoaded) return <Frame><Loading /></Frame>;
  if (!auth.isSignedIn) return <Theme.Provider value={palettes.light}><Frame><AuthView /></Frame></Theme.Provider>;
  // Alarms belong to this account, so a sign-out removes them from the device.
  return <Account key={auth.userId} token={auth.getToken} onSignOut={async () => { await cancelAlarms().catch(() => undefined); await auth.signOut(); }} />;
}

function Account({ token, onSignOut }: { token: ApiToken; onSignOut: () => Promise<void> }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15_000 } } }));
  return <QueryClientProvider client={client}><Learner token={token} onSignOut={onSignOut} /></QueryClientProvider>;
}

function Learner({ token, onSignOut }: { token: ApiToken; onSignOut: () => Promise<void> }) {
  const system = useColorScheme();
  const { user } = useUser();
  const queryClient = useQueryClient();
  const prefs = useQuery({ queryKey: ["preferences"], queryFn: ({ signal }) => getPreferences(token, signal) });
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [tab, setTab] = useState<Tab>("Home");
  const [lesson, setLesson] = useState<string>();
  const [quest, setQuest] = useState(false);
  const [settings, setSettings] = useState(false);
  const [showOnboardingSummary, setShowOnboardingSummary] = useState(false);
  const [appearanceDraft, setAppearanceDraft] = useState<"light" | "dark" | "system">();
  const [topic, setTopic] = useState<string>();
  const [startReviewFromDictionary, setStartReviewFromDictionary] = useState(false);
  const [guideMode, setGuideMode] = useState<GuideMode | null>(null);
  const [guideStep, setGuideStep] = useState(0);
  const [guideBusy, setGuideBusy] = useState(false);
  const [guideError, setGuideError] = useState<string>();
  const autoOpened = useRef(false);
  useAlarmSync(token, prefs.data);
  useAlarmLink((to) => {
    setLesson(undefined); setQuest(false); setSettings(false); setAppearanceDraft(undefined);
    setTab(to === "review" ? "Review" : "Learn");
  });
  const ready = prefs.data?.onboarding_completed;
  const appearance = appearanceDraft ?? prefs.data?.appearance;
  const dark = appearance === "dark" || ((ready || appearanceDraft === "system") && (appearance === "system" || !appearance) && system === "dark");
  const color = dark ? palettes.dark : palettes.light;
  const language = prefs.data?.learning_language;
  const inOnboarding = (!!prefs.data && !ready) || showOnboardingSummary;
  const openLesson = (id: string) => { setLesson(id); setTab("Learn"); };
  const openDictionary = (category?: string) => { setTopic(category); setTab("Dictionary"); };
  const back = () => { if (lesson) setLesson(undefined); else if (quest) setQuest(false); else { setSettings(false); setAppearanceDraft(undefined); } };
  const scrollTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const openGuide = (mode: GuideMode) => {
    setLesson(undefined); setQuest(false); setSettings(false); setAppearanceDraft(undefined);
    setGuideError(undefined); setGuideStep(0); setTab("Home"); setGuideMode(mode);
  };
  const visitGuide = (index: number) => {
    setGuideStep(index); setGuideError(undefined); setLesson(undefined); setSettings(false);
    const destination = ["Home", "Learn", "Dictionary", "Review", "Quest"][index];
    setQuest(destination === "Quest");
    if (destination === "Quest") setTab("Learn");
    else if (destination) setTab(destination as Tab);
  };
  const closeGuide = async () => {
    if (!guideMode || guideBusy) return;
    setGuideBusy(true); setGuideError(undefined);
    try {
      const updated = await updatePreferences(token, guideMode === "tour"
        ? { tour_completed_version: TOUR_VERSION, last_seen_update: UPDATE_VERSION }
        : { last_seen_update: UPDATE_VERSION });
      queryClient.setQueryData(["preferences"], updated);
      setGuideMode(null);
    } catch (error) {
      setGuideError(error instanceof Error ? error.message : "Couldn’t save your guide progress. Try again.");
    } finally { setGuideBusy(false); }
  };
  useEffect(() => {
    if (autoOpened.current || !ready || inOnboarding || !prefs.data || tab !== "Home" || settings || lesson || quest) return;
    autoOpened.current = true;
    if (prefs.data.tour_completed_version < TOUR_VERSION) openGuide("tour");
    else if (prefs.data.last_seen_update !== UPDATE_VERSION) openGuide("updates");
  }, [ready, inOnboarding, prefs.data, tab, settings, lesson, quest]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (lesson) { setLesson(undefined); return true; }
      if (quest) { setQuest(false); return true; }
      if (settings) { setSettings(false); setAppearanceDraft(undefined); return true; }
      if (tab !== "Home") { setTab("Home"); return true; }
      return false;
    });
    return () => sub.remove();
  }, [lesson, quest, settings, tab]);
  return <Theme.Provider value={color}><FeedbackContext.Provider value={prefs.data ?? { sound_enabled: false, sound_volume: 75, haptics_enabled: false }}><Frame>
    {!inOnboarding && <View style={[styles.header, { borderColor: color.line, backgroundColor: color.tint }]}>
      <View style={styles.shellWidth}>
        <View style={[row, { minHeight: 56 }]}>
          <AccountHeader displayName={user?.fullName || user?.username || "Fidel learner"}
            email={user?.primaryEmailAddress?.emailAddress} imageUrl={user?.hasImage ? user.imageUrl : undefined}
            onHome={() => { setSettings(false); setAppearanceDraft(undefined); setTab("Home"); }}
            onProfile={ready ? () => { setSettings(false); setAppearanceDraft(undefined); setTab("Profile"); } : undefined}
            onSettings={ready ? () => { if (settings) scrollTop(); else setSettings(true); } : undefined}
            onTour={ready ? () => openGuide("tour") : undefined}
            onUpdates={ready ? () => openGuide("updates") : undefined} onSignOut={onSignOut} />
        </View>
      </View>
    </View>}
    <ScrollView ref={scroll} key={inOnboarding ? "Onboarding" : lesson ?? (settings ? "Settings" : quest ? "Quest" : `${tab}-${topic ?? ""}`)} style={{ backgroundColor: color.paper }}
      contentContainerStyle={inOnboarding ? { flexGrow: 1 } : styles.body} keyboardShouldPersistTaps="handled">
      {(lesson || quest) && <Press label={lesson ? "Exit session" : "Back to Learn"} onPress={back} style={[row, { minHeight: 44 }]}>
        <Icon name="back" size={17} /><Label size={13}>{lesson ? "Exit session" : "Back to Learn"}</Label>
      </Press>}
      {prefs.isPending ? <Loading label="Loading your setup" /> : prefs.error || !prefs.data || !language ?
        <><Title>We couldn’t load your setup</Title><Problem error={prefs.error} retry={() => void prefs.refetch()} /><SignOut onSignOut={onSignOut} /></> :
        inOnboarding ? <OnboardingScreen token={token} prefs={prefs.data} onStepChange={scrollTop}
          onAppearancePreview={setAppearanceDraft} onSaved={(saved) => {
            setShowOnboardingSummary(true);
            queryClient.setQueryData(["preferences"], saved);
            void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
          }} onDone={() => setShowOnboardingSummary(false)} onSkipTour={async () => {
            const saved = await updatePreferences(token, {
              tour_completed_version: TOUR_VERSION, last_seen_update: UPDATE_VERSION,
            });
            queryClient.setQueryData(["preferences"], saved);
          }} /> :
        lesson ? <Lesson key={lesson} token={token} language={language} lessonId={lesson} back={back} onStepChange={scrollTop} /> :
        settings ? <Settings token={token} prefs={prefs.data} onSignOut={onSignOut} onStepChange={scrollTop}
          onAppearancePreview={setAppearanceDraft} /> :
        quest ? <Quest token={token} language={language} goDictionary={() => { setQuest(false); openDictionary(); }} /> :
        tab === "Home" ? <Home key={language} token={token} language={language} openLesson={openLesson} goLearn={() => setTab("Learn")}
          goReview={() => setTab("Review")} goProfile={() => setTab("Profile")} openDictionary={openDictionary} goQuest={() => { setTab("Learn"); setQuest(true); }} /> :
        tab === "Learn" ? <Learn key={language} token={token} language={language} openLesson={openLesson} goReview={() => setTab("Review")}
          goDictionary={() => openDictionary()} goQuest={() => setQuest(true)} /> :
        tab === "Review" ? <Review key={language} token={token} language={language} goLearn={() => setTab("Learn")} goDictionary={() => openDictionary()}
          onStepChange={scrollTop} startImmediately={startReviewFromDictionary} onAutoStartHandled={() => setStartReviewFromDictionary(false)} /> :
        tab === "Dictionary" ? <Dictionary key={language} token={token} language={language} initialTopic={topic}
          goReview={() => { setStartReviewFromDictionary(true); setTab("Review"); }} /> :
        <Profile key={language} token={token} language={language} goLearn={() => setTab("Learn")} />}
    </ScrollView>
    {!!ready && !inOnboarding && !lesson && !settings && !quest && <View style={{ borderTopWidth: 1, borderColor: color.line }}>
      <View accessibilityRole="tablist" style={[styles.shellWidth, styles.tabs]}>
        {tabs.map(([name, icon]) => <Press tab selected={name === tab} label={name} key={name} style={styles.tab} onPress={() => {
          if (name === tab) { scrollTop(); return; }
          setTopic(undefined);
          setTab(name);
        }}>
          <View style={[styles.tabIcon, { backgroundColor: name === tab ? color.line : "transparent" }]}>
            <Icon name={icon} tint={name === tab ? color.ink : color.muted} />
          </View>
          <Label size={11} strong={name === tab} muted={name !== tab} style={{ textAlign: "center" }}>{name}</Label>
        </Press>)}
      </View>
    </View>}
    {!!ready && !inOnboarding && language && prefs.data && <MobileGuide mode={guideMode} step={guideStep} language={language}
      dailyGoal={prefs.data.daily_goal_words} busy={guideBusy} error={guideError}
      onVisit={visitGuide} onClose={() => { void closeGuide(); }} />}
  </Frame></FeedbackContext.Provider></Theme.Provider>;
}

const styles = StyleSheet.create({
  shellWidth: { alignSelf: "center", width: "100%", maxWidth: 560, paddingHorizontal: 12 },
  body: { width: "100%", maxWidth: 560, alignSelf: "center", padding: 16, paddingBottom: 32, gap: 13 },
  header: { borderBottomWidth: 1 },
  tabs: { flexDirection: "row", paddingHorizontal: 4, paddingVertical: 4 },
  tab: { flex: 1, minWidth: 0, minHeight: 56, justifyContent: "center", alignItems: "center", gap: 3, borderRadius: 8, paddingHorizontal: 1 },
  tabIcon: { minWidth: 42, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
