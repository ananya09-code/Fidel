import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Application from "expo-application";
import { makeRedirectUri } from "expo-auth-session";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { useFonts } from "expo-font";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { BackHandler, Platform, ScrollView, StatusBar, StyleSheet, useColorScheme, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getPreferences, updatePreferences } from "@/lib/api/preferences";
import { TOUR_VERSION } from "@/lib/first-run";
import { learningLanguages } from "@/lib/languages";
import type { ApiToken } from "./api";
import { Dictionary } from "./Dictionary";
import { Home, Learn } from "./LearnerScreens";
import { Onboarding, Profile, Settings, SignOut } from "./AccountScreens";
import { Lesson, Review } from "./Study";
import { Quest } from "./Quest";
import { HomePreview } from "./HomePreview";
import { FeedbackContext } from "./feedback";
import { FeedbackControl } from "./FeedbackControl";
import { feedbackPagePath } from "./feedback-form";
import { BottomNavigation, type BottomTab } from "./BottomNavigation";
import { AuthScreen, type AuthMode } from "./AuthScreen";
import { AccountAccess } from "./AccountAccess";
import type { AuthStep } from "./auth-flow";
import { OnboardingScreen, type CompletedSetup } from "./OnboardingScreen";
import { LearnerTour } from "./LearnerTour";
import { sampleSettings } from "./account-preview-data";
import { Button, grow, IconButton, Label, Loading, palettes, Problem, row, Teacher, Theme, Title, usePalette } from "./ui";

const previewClient = new QueryClient();

const publicKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
const applicationId = Application.applicationId;
const expoGo = applicationId
  ? applicationId.toLowerCase() === "host.exp.exponent"
  : Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

function signInCallback() {
  if (expoGo) return makeRedirectUri({ path: "hosted-auth-callback", isTripleSlashed: true });
  if (!applicationId) throw new Error("Fidel could not read the installed application ID.");
  return Platform.OS === "android"
    ? `clerk://${applicationId}.hosted-callback`
    : `${applicationId}://callback`;
}

const fonts = {
  Manrope: require("../assets/fonts/Manrope-Regular.ttf"),
  ManropeBold: require("../assets/fonts/Manrope-Bold.ttf"),
  Ethiopic: require("../assets/fonts/noto-serif-ethiopic.ttf"),
  Merriweather: require("../assets/fonts/Merriweather-Bold.ttf"),
};

export default function App() {
  const systemDark = useColorScheme() === "dark";
  const [ready, fontError] = useFonts(fonts);
  return <SafeAreaProvider>
    <Theme.Provider value={systemDark ? palettes.dark : palettes.light}>
      {!ready && !fontError ? <Frame><Loading /></Frame> :
        __DEV__ && expoGo ? <QueryClientProvider client={previewClient}><AppPreview /></QueryClientProvider> :
        publicKey ? <ClerkProvider publishableKey={publicKey} tokenCache={tokenCache}><Session /></ClerkProvider> :
          <Frame><ScrollView contentContainerStyle={styles.body}>
            <Teacher /><Title>Fidel</Title><Problem error={new Error("Set up the mobile Clerk publishable key to sign in.")} />
          </ScrollView></Frame>}
    </Theme.Provider>
  </SafeAreaProvider>;
}

function Frame({ children, hasBottomNavigation }: { children: ReactNode; hasBottomNavigation?: boolean }) {
  const color = usePalette();
  return <SafeAreaView edges={hasBottomNavigation ? ["top", "left", "right"] : undefined} style={{ flex: 1, backgroundColor: color.frame }}>
    <StatusBar barStyle={color.dark ? "light-content" : "dark-content"} />
    {children}
  </SafeAreaView>;
}

function Session() {
  const auth = useAuth();
  if (!auth.isLoaded) return <Frame><Loading /></Frame>;
  if (!auth.isSignedIn) return <Frame><AccountAccess getHostedCallback={signInCallback} /></Frame>;
  return <Account key={auth.userId} token={auth.getToken} onSignOut={() => auth.signOut()} />;
}

function AppPreview() {
  const system = useColorScheme();
  const [screen, setScreen] = useState<"app" | AuthMode | "setup">("app");
  const [authStep, setAuthStep] = useState<AuthStep>({ kind: "email" });
  const [appearance, setAppearance] = useState(sampleSettings.appearance);
  const [finishedSetup, setFinishedSetup] = useState<CompletedSetup>();
  const goBack = () => { setAppearance(sampleSettings.appearance); setAuthStep({ kind: "email" }); setFinishedSetup(undefined); setScreen("app"); };
  const dark = appearance === "dark" || (appearance === "system" && system === "dark");
  useEffect(() => {
    if (screen === "app") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (screen !== "setup" && authStep.kind !== "email") {
        setAuthStep({ kind: "email" });
        return true;
      }
      setAppearance(sampleSettings.appearance);
      setAuthStep({ kind: "email" });
      setScreen(screen === "sign-in" ? "app" : "sign-in");
      return true;
    });
    return () => back.remove();
  }, [screen, authStep.kind]);
  if (screen === "app") return <HomePreview finishedSetup={finishedSetup} onPreviewAccount={() => setScreen("sign-in")} />;

  return <Theme.Provider value={dark ? palettes.dark : palettes.light}><Frame>
    {screen === "setup" ? <OnboardingScreen initial={{ ...sampleSettings, daily_goal_words: 5, proficiency_level: null, motivations: [] }}
      preview tourPending onSave={async (choices) => choices}
      onStart={(choices) => { setFinishedSetup(choices); setScreen("app"); }} onAppearancePreview={setAppearance}
      exit={<Button title="Back to sign-in preview" kind="quiet" icon="back" onPress={() => { setAppearance(sampleSettings.appearance); setAuthStep({ kind: "email" }); setScreen("sign-in"); }} />} /> :
      <AuthScreen key={screen} mode={screen} step={authStep} preview onExit={goBack}
      onGoogle={() => setScreen("setup")} onEditEmail={() => setAuthStep({ kind: "email" })}
      onContinue={(email) => {
        if (authStep.kind === "email") setAuthStep({ kind: screen === "sign-up" ? "code" : "password", email: email || "learner@example.test" });
        else setScreen("setup");
      }}
      onSwitch={() => { setAuthStep({ kind: "email" }); setScreen(screen === "sign-in" ? "sign-up" : "sign-in"); }} />}
  </Frame></Theme.Provider>;
}

function Account({ token, onSignOut }: { token: ApiToken; onSignOut: () => Promise<void> }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15_000 } } }));
  return <QueryClientProvider client={client}><Learner token={token} onSignOut={onSignOut} /></QueryClientProvider>;
}

function Learner({ token, onSignOut }: { token: ApiToken; onSignOut: () => Promise<void> }) {
  const client = useQueryClient();
  const system = useColorScheme();
  const prefs = useQuery({ queryKey: ["preferences"], queryFn: ({ signal }) => getPreferences(token, signal) });
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [tab, setTab] = useState<BottomTab>("Home");
  const [navigationHeight, setNavigationHeight] = useState(0);
  const [lesson, setLesson] = useState<string>();
  const [quest, setQuest] = useState(false);
  const [settings, setSettings] = useState(false);
  const [appearanceDraft, setAppearanceDraft] = useState<"light" | "dark" | "system">();
  const [topic, setTopic] = useState<string>();
  const [startReviewFromDictionary, setStartReviewFromDictionary] = useState(false);
  const appearance = appearanceDraft ?? prefs.data?.appearance;
  const dark = appearance === "dark" || ((appearance === "system" || !appearance) && system === "dark");
  const color = dark ? palettes.dark : palettes.light;
  const language = prefs.data?.learning_language;
  const ready = prefs.data?.onboarding_completed;
  const tourPreferences = prefs.data?.onboarding_completed && !prefs.error && prefs.data.tour_completed_version < TOUR_VERSION ? prefs.data : undefined;
  const hasBottomNavigation = !!ready && !lesson && !settings && !quest;
  const openLesson = (id: string) => { setLesson(id); setTab("Learn"); };
  const openDictionary = (category?: string) => { setTopic(category); setTab("Dictionary"); };
  const back = () => { if (lesson) setLesson(undefined); else if (quest) setQuest(false); else { setSettings(false); setAppearanceDraft(undefined); } };
  const scrollTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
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

  if (prefs.data && !ready && !prefs.error) {
    return <Theme.Provider value={color}><Frame><Onboarding token={token} prefs={prefs.data} onSignOut={onSignOut}
      onAppearancePreview={setAppearanceDraft} /></Frame></Theme.Provider>;
  }

  return <Theme.Provider value={color}><FeedbackContext.Provider value={prefs.data ?? { sound_enabled: false, sound_volume: 75, haptics_enabled: false }}><Frame hasBottomNavigation={hasBottomNavigation}>
    <View style={[styles.header, { borderColor: color.line }]}>
      <View style={styles.shellWidth}>
        <View style={[row, { minHeight: 52 }]}>
          {lesson || settings || quest ? <>
            <IconButton name="back" label={lesson || quest ? "Back to Learn" : "Close settings"} onPress={back} />
            <Label strong size={16} style={grow}>{lesson ? "Lesson" : quest ? "Fidel Quest" : "Settings"}</Label>
          </> : <>
            <Teacher size={28} />
            <Label strong size={19} style={grow}>Fidel</Label>
            {!!ready && language && <Label muted size={12}>{learningLanguages[language].name}</Label>}
            {!!ready && <IconButton name="settings" label="Open settings" onPress={() => setSettings(true)} />}
          </>}
          {!!ready && <FeedbackControl token={token} pagePath={feedbackPagePath(settings ? "Settings" : quest ? "Quest" : tab, lesson)} />}
        </View>
      </View>
    </View>
    <ScrollView ref={scroll} key={lesson ?? (settings ? "Settings" : quest ? "Quest" : `${tab}-${topic ?? ""}`)} style={{ backgroundColor: color.paper }}
      contentContainerStyle={[styles.body, ready && !lesson && !quest && (settings || tab === "Review" || tab === "Dictionary" || tab === "Profile") && styles.wideBody,
        hasBottomNavigation && { paddingBottom: styles.body.paddingBottom + navigationHeight }]} keyboardShouldPersistTaps="handled">
      {prefs.isPending ? <Loading label="Loading your setup" /> : prefs.error || !prefs.data || !language ?
        <><Title>We couldn’t load your setup</Title><Problem error={prefs.error} retry={() => void prefs.refetch()} /><SignOut onSignOut={onSignOut} /></> :
        lesson ? <Lesson key={lesson} token={token} language={language} lessonId={lesson} back={back} onStepChange={scrollTop} /> :
        settings ? <Settings token={token} prefs={prefs.data} onSignOut={onSignOut}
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
        <Profile key={language} token={token} language={language} openSettings={() => setSettings(true)} goLearn={() => setTab("Learn")} />}
    </ScrollView>
    {hasBottomNavigation && <BottomNavigation active={tab} onLayout={({ nativeEvent }) => setNavigationHeight(nativeEvent.layout.height)} onSelect={(name) => {
      if (name === tab) { scrollTop(); return; }
      setTopic(undefined);
      setTab(name);
    }} />}
    {tourPreferences && language && <LearnerTour language={language} goal={tourPreferences.daily_goal_words} onVisit={(destination) => {
      setTopic(undefined);
      setQuest(destination === "Quest");
      setTab(destination === "Quest" ? "Learn" : destination);
    }} onClose={async () => {
      const updated = await updatePreferences(token, { tour_completed_version: TOUR_VERSION });
      client.setQueryData(["preferences"], updated);
    }} />}
  </Frame></FeedbackContext.Provider></Theme.Provider>;
}

const styles = StyleSheet.create({
  shellWidth: { alignSelf: "center", width: "100%", maxWidth: 560, paddingHorizontal: 12 },
  body: { width: "100%", maxWidth: 560, alignSelf: "center", padding: 16, paddingBottom: 32, gap: 13 },
  wideBody: { maxWidth: 1164, paddingHorizontal: 18, paddingTop: 24 },
  header: { borderBottomWidth: 1 },
});
