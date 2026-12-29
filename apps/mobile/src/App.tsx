import { ClerkProvider, useAuth, useClerk, useUser } from "@clerk/expo";
import { AppHeader } from "./shared/AppHeader";
import { tokenCache } from "@clerk/expo/token-cache";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { reloadAppAsync } from "expo";
import * as Application from "expo-application";
import { makeRedirectUri } from "expo-auth-session";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { useFonts } from "expo-font";
import { getNetworkStateAsync, useNetworkState } from "expo-network";
import * as SplashScreen from "expo-splash-screen";
import { Component, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { BackHandler, Linking, Platform, ScrollView, StatusBar, StyleSheet, useColorScheme, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getPreferences, updatePreferences, userPreferencesSchema } from "@/lib/api/preferences";
import { TOUR_VERSION } from "@/lib/first-run";
import type { ApiToken } from "./api";
import { Dictionary } from "./dictionary/Dictionary";
import { Home, Learn } from "./home/LearnerScreens";
import { Onboarding, Profile, Settings, SignOut } from "./profile/AccountScreens";
import { ProfileLinks } from "./profile/ProfileScreen";
import { Leaderboard, LeaderboardEntry, showLeaderboard } from "./leaderboard/Leaderboard";
import { Lesson, Review } from "./lesson/Study";
import { Quest } from "./quest/Quest";
import { Flashcards } from "./review/Flashcards";
import { HomePreview } from "./previews/HomePreview";
import { FeedbackContext } from "./shared/feedback";
import { FeedbackControl } from "./shared/FeedbackControl";
import { feedbackPagePath } from "./shared/feedback-form";
import { BottomNavigation, type BottomTab } from "./shared/BottomNavigation";
import { AuthScreen, type AuthMode } from "./auth/AuthScreen";
import { AccountAccess } from "./auth/AccountAccess";
import { useSignInRecovery } from "./auth/sso-recovery";
import type { AuthStep } from "./auth/auth-flow";
import { OnboardingScreen, type CompletedSetup } from "./startup/OnboardingScreen";
import { LearnerTour } from "./startup/LearnerTour";
import { sampleSettings } from "./previews/account-preview-data";
import { StartupPreview, StartupScreen } from "./startup/StartupScreen";
import { isOffline, startupIssue, startupRequest } from "./startup/startup-state";
import { Button, grow, IconButton, Label, Loading, palettes, row, Teacher, Theme, usePalette } from "./ui";
import { fonts, publicKey } from "./appConfig";
import { forgetPreferences, readSavedPreferences, rememberPreferences } from "./startup/saved-preferences";
import { warmConnection, warmTabs } from "./startup/warm-up";
import { cancelAlarms } from "./alarms/alarms";
import { initializeAnalytics, syncAnalyticsIdentity, trackPage } from "@/lib/analytics";
import { reportError } from "./monitoring";
import { useAlarmLink, useAlarmSync } from "./alarms/useAlarmSync";
import { cancelReminders, forgetReminderHistory } from "./notifications/reminders";
import { NotificationsPage } from "./notifications/NotificationsPage";
import { useNotificationFeed } from "./notifications/useNotificationFeed";
import { useReminderLink, useReminderSync } from "./notifications/useReminderSync";
import { clearWidgets, useWidgetLink, useWidgetSync } from "./widgets/useWidgetSync";
import { useNewVersionNotice } from "./notifications/useNewVersionNotice";
import { forgetAppearance, isDark, rememberAppearance, useSavedAppearance } from "./shared/saved-appearance";
import { adoptAccountLanguage, useAppLanguage } from "./i18n/app-language";
import { t } from "./i18n/translate";

const previewClient = new QueryClient();

const applicationId = Application.applicationId;
const expoGo = applicationId
  ? applicationId.toLowerCase() === "host.exp.exponent"
  : Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

if (!expoGo) void SplashScreen.preventAutoHideAsync().catch(() => undefined);

async function checkStartupConnection() {
  if (isOffline(await getNetworkStateAsync())) {
    throw new Error("You’re still offline. Reconnect and try again.");
  }
}

async function restartFidel() {
  try {
    await reloadAppAsync("Retry Fidel startup");
  } catch {
    throw new Error("Close Fidel and open it again to retry.");
  }
}

function signInCallback() {
  if (expoGo) return makeRedirectUri({ path: "hosted-auth-callback", isTripleSlashed: true });
  if (!applicationId) throw new Error("Fidel could not read the installed application ID.");
  return Platform.OS === "android"
    ? `clerk://${applicationId}.hosted-callback`
    : `${applicationId}://callback`;
}

export default function App() {
  const system = useColorScheme();
  // Read here so that changing the app language redraws every screen.
  useAppLanguage();
  const saved = useSavedAppearance();
  const systemDark = isDark(saved, system);
  const [ready, fontError] = useFonts(fonts);
  const splashHidden = useRef(false);
  return <SafeAreaProvider>
    <Theme.Provider value={systemDark ? palettes.dark : palettes.light}>
      <View style={grow} onLayout={() => {
        if (expoGo || splashHidden.current) return;
        splashHidden.current = true;
        void SplashScreen.hideAsync().catch(() => undefined);
      }}>
        <StartupBoundary>
          {!ready && !fontError ? <Frame><StartupScreen fontsReady={false} handleDeadline onRetry={restartFidel} /></Frame> :
            __DEV__ && expoGo ? <QueryClientProvider client={previewClient}><AppPreview /></QueryClientProvider> :
            publicKey ? <SignedInApp publishableKey={publicKey} /> :
              <Frame><StartupScreen state="configuration" actionLabel={t("Open Fidel on the web")}
                onRetry={() => Linking.openURL("https://fidel.vercel.app").catch(() => { throw new Error("Couldn’t open the Fidel website."); })} /></Frame>}
        </StartupBoundary>
      </View>
    </Theme.Provider>
  </SafeAreaProvider>;
}

class StartupBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    reportError(error, "startup-boundary");
  }

  render() {
    return this.state.failed ? <Frame><StartupScreen state="error" onRetry={restartFidel} /></Frame> : this.props.children;
  }
}

function Frame({ children, hasBottomNavigation }: { children: ReactNode; hasBottomNavigation?: boolean }) {
  const color = usePalette();
  return <SafeAreaView edges={hasBottomNavigation ? ["top", "left", "right"] : undefined} style={{ flex: 1, backgroundColor: color.frame }}>
    <StatusBar barStyle={color.dark ? "light-content" : "dark-content"} />
    {children}
  </SafeAreaView>;
}

function SignedInApp({ publishableKey }: { publishableKey: string }) {
  const recovery = useSignInRecovery();
  useEffect(warmConnection, []);
  if (!recovery.done) return <Frame><StartupScreen phase="account" handleDeadline onRetry={restartFidel} /></Frame>;
  return <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}><Session problem={recovery.problem} /></ClerkProvider>;
}

function Session({ problem }: { problem?: string }) {
  const auth = useAuth();
  const clerk = useClerk();
  const offline = isOffline(useNetworkState());
  const [status, setStatus] = useState(clerk.status);
  const wasSignedIn = useRef(false);
  const leaving = useRef(false);
  const [lostSession, setLostSession] = useState(false);
  // A session that ends without the learner signing out would otherwise look like a silent return to login.
  useEffect(() => {
    if (!auth.isLoaded) return;
    if (auth.isSignedIn) setLostSession(false);
    else if (wasSignedIn.current && !leaving.current) {
      setLostSession(true);
      reportError(new Error("Session ended without signing out"), "session-lost");
    }
    wasSignedIn.current = !!auth.isSignedIn;
    leaving.current = false;
  }, [auth.isLoaded, auth.isSignedIn]);
  useEffect(() => {
    clerk.on("status", setStatus, { notify: true });
    return () => { clerk.off("status", setStatus); };
  }, [clerk]);
  // Usage analytics (off without a PostHog token): links events to the Clerk user id only.
  useEffect(() => {
    if (!auth.isLoaded) return;
    const userId = auth.isSignedIn ? auth.userId ?? null : null;
    void initializeAnalytics().then(() => syncAnalyticsIdentity(userId)).catch(() => undefined);
  }, [auth.isLoaded, auth.isSignedIn, auth.userId]);
  // Signed out (by the learner or an expired session): sign-in screens follow the phone again.
  useEffect(() => { if (auth.isLoaded && !auth.isSignedIn) { forgetAppearance(); forgetPreferences(); clearWidgets(); } }, [auth.isLoaded, auth.isSignedIn]);

  if (!auth.isLoaded || (!auth.isSignedIn && (offline || status === "error"))) {
    return <Frame><StartupScreen phase="account" state={offline ? "offline" : status === "error" ? "error" : "loading"}
      handleDeadline onRetry={async () => { await checkStartupConnection(); await restartFidel(); }} /></Frame>;
  }
  if (!auth.isSignedIn) return <Frame><AccountAccess getHostedCallback={signInCallback}
    problem={lostSession ? t("You were signed out unexpectedly. Please sign in again. (session)") : problem} /></Frame>;
  // Alarms and the home-screen widget belong to this account, so signing out removes them from the phone.
  return <Account key={auth.userId} userId={auth.userId} token={auth.getToken} offline={offline}
    onSignOut={async () => { leaving.current = true; await cancelAlarms().catch(() => undefined); await cancelReminders().catch(() => undefined); clearWidgets();
      if (auth.userId) await forgetReminderHistory(auth.userId).catch(() => undefined); await auth.signOut(); forgetAppearance(); forgetPreferences(); }} />;
}

function AppPreview() {
  const system = useColorScheme();
  const [screen, setScreen] = useState<"app" | AuthMode | "setup" | "launch">("app");
  const [authStep, setAuthStep] = useState<AuthStep>({ kind: "email" });
  const [appearance, setAppearance] = useState(sampleSettings.appearance);
  const [finishedSetup, setFinishedSetup] = useState<CompletedSetup>();
  const goBack = () => { setAppearance(sampleSettings.appearance); setAuthStep({ kind: "email" }); setFinishedSetup(undefined); setScreen("app"); };
  const dark = appearance === "dark" || (appearance === "system" && system === "dark");
  useEffect(() => {
    if (screen === "app") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (screen !== "setup" && screen !== "launch" && authStep.kind !== "email") {
        setAuthStep({ kind: "email" });
        return true;
      }
      setAppearance(sampleSettings.appearance);
      setAuthStep({ kind: "email" });
      setScreen(screen === "sign-in" || screen === "launch" ? "app" : "sign-in");
      return true;
    });
    return () => back.remove();
  }, [screen, authStep.kind]);
  if (screen === "app") return <HomePreview finishedSetup={finishedSetup} onPreviewAccount={() => setScreen("sign-in")}
    onPreviewStartup={() => setScreen("launch")} />;
  if (screen === "launch") return <Frame><StartupPreview onExit={() => setScreen("app")} /></Frame>;

  return <Theme.Provider value={dark ? palettes.dark : palettes.light}><Frame>
    {screen === "setup" ? <OnboardingScreen initial={{ ...sampleSettings, daily_goal_words: 5, proficiency_level: null, motivations: [] }}
      preview tourPending onSave={async (choices) => choices}
      onStart={(choices) => { setFinishedSetup(choices); setScreen("app"); }} onAppearancePreview={setAppearance}
      exit={<Button title="Back to sign-in preview" kind="quiet" icon="back" onPress={() => { setAppearance(sampleSettings.appearance); setAuthStep({ kind: "email" }); setScreen("sign-in"); }} />} /> :
      <AuthScreen key={screen} mode={screen} step={authStep} preview onExit={goBack}
      onGoogle={() => setScreen("setup")} onEditEmail={() => setAuthStep({ kind: "email" })}
      onForgotPassword={screen === "sign-in" && authStep.kind === "password"
        ? () => setAuthStep({ kind: "code", email: authStep.email, recovery: true, sentAt: Date.now() }) : undefined}
      onResend={authStep.kind === "code" ? () => setAuthStep({ ...authStep, sentAt: Date.now() }) : undefined}
      onContinue={(email) => {
        if (authStep.kind === "email") setAuthStep(screen === "sign-up"
          ? { kind: "code", email, sentAt: Date.now() } : { kind: "password", email });
        else if (authStep.kind === "code" && authStep.recovery) setAuthStep({ kind: "new-password", email });
        else setScreen("setup");
      }}
      onSwitch={() => { setAuthStep({ kind: "email" }); setScreen(screen === "sign-in" ? "sign-up" : "sign-in"); }} />}
  </Frame></Theme.Provider>;
}

function Account({ userId, token, onSignOut, offline }: { userId: string; token: ApiToken; onSignOut: () => Promise<void>; offline: boolean }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15_000 } } }));
  return <QueryClientProvider client={client}><Learner userId={userId} token={token} onSignOut={onSignOut} offline={offline} /></QueryClientProvider>;
}

function Learner({ userId, token, onSignOut, offline }: { userId: string; token: ApiToken; onSignOut: () => Promise<void>; offline: boolean }) {
  const client = useQueryClient();
  const system = useColorScheme();
  const prefs = useQuery({
    queryKey: ["preferences"], enabled: !offline,
    queryFn: ({ signal }) => startupRequest(signal, (requestSignal) => getPreferences(token, requestSignal)),
    // Open with this phone's last copy, marked as out of date so it is always refetched.
    initialData: () => readSavedPreferences(userId, (value) => userPreferencesSchema.safeParse(value)), initialDataUpdatedAt: 0,
  });
  // False while the settings on screen are the phone's saved copy, not yet the account's.
  const current = prefs.dataUpdatedAt > 0;
  const account = current ? prefs.data : undefined;
  useEffect(() => { if (account) rememberPreferences(userId, account); }, [userId, account]);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [tab, setTab] = useState<BottomTab>("Home");
  const [navigationHeight, setNavigationHeight] = useState(0);
  const [lesson, setLesson] = useState<string>();
  const [questWords, setQuestWords] = useState<string[]>();
  const [quest, setQuest] = useState(false);
  const [settings, setSettings] = useState(false);
  const [leaderboard, setLeaderboard] = useState(false);
  const [flashcards, setFlashcards] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [appearanceDraft, setAppearanceDraft] = useState<"light" | "dark" | "system">();
  const [topic, setTopic] = useState<string>();
  const screenPath = settings ? "/settings" : leaderboard ? "/leaderboard" : flashcards ? "/review/flashcards" : notifications ? "/notifications" : feedbackPagePath(quest ? "Quest" : tab, lesson);
  useEffect(() => { trackPage(screenPath); }, [screenPath]);
  const [startReviewFromDictionary, setStartReviewFromDictionary] = useState(false);
  const [tourAgain, setTourAgain] = useState(false);
  const { user } = useUser();
  const saved = useSavedAppearance();
  const appearance = appearanceDraft ?? prefs.data?.appearance ?? saved;
  const dark = isDark(appearance, system);
  const savedChoice = prefs.data?.appearance;
  useEffect(() => { if (savedChoice) rememberAppearance(savedChoice); }, [savedChoice]);
  const savedLanguage = prefs.data?.interface_language;
  useEffect(() => { if (savedLanguage) adoptAccountLanguage(savedLanguage); }, [savedLanguage]);
  const color = dark ? palettes.dark : palettes.light;
  const ready = prefs.data?.onboarding_completed;
  const tourPreferences = account?.onboarding_completed && !prefs.error && account.tour_completed_version < TOUR_VERSION ? account : undefined;
  const pastTour = !!account?.onboarding_completed && !tourPreferences;
  const hasBottomNavigation = !!ready && !lesson && !settings && !quest && !leaderboard && !flashcards && !notifications;
  const openLesson = (id: string) => { setLesson(id); setTab("Learn"); };
  const openDictionary = (category?: string) => { setTopic(category); setTab("Dictionary"); };
  const back = () => { if (questWords) setQuestWords(undefined); else if (lesson) setLesson(undefined); else if (quest) setQuest(false); else if (leaderboard) setLeaderboard(false); else if (flashcards) setFlashcards(false); else if (notifications) setNotifications(false); else { setSettings(false); setAppearanceDraft(undefined); } };
  const scrollTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (questWords) { setQuestWords(undefined); return true; }
      if (lesson) { setLesson(undefined); return true; }
      if (quest) { setQuest(false); return true; }
      if (leaderboard) { setLeaderboard(false); return true; }
      if (flashcards) { setFlashcards(false); return true; }
      if (notifications) { setNotifications(false); return true; }
      if (settings) { setSettings(false); setAppearanceDraft(undefined); return true; }
      if (tab !== "Home") { setTab("Home"); return true; }
      return false;
    });
    return () => sub.remove();
  }, [lesson, quest, questWords, settings, leaderboard, flashcards, notifications, tab]);
  useAlarmSync(token, user?.id, account?.onboarding_completed ? account.learning_language : undefined, account?.reminder_time);
  const openFromReminder = (to: "learn" | "review") => {
    setLesson(undefined); setQuest(false); setQuestWords(undefined); setSettings(false); setLeaderboard(false); setFlashcards(false); setNotifications(false); setAppearanceDraft(undefined);
    setTab(to === "review" ? "Review" : "Learn");
  };
  useAlarmLink(openFromReminder);
  useReminderSync(token, user?.id, account, pastTour);
  useReminderLink(openFromReminder);
  useWidgetSync(token, user?.id, account?.onboarding_completed ? account.learning_language : undefined, account?.appearance);
  // A widget tap opens Home, where the word of the day and the streak are.
  useWidgetLink(() => {
    setLesson(undefined); setQuest(false); setQuestWords(undefined); setSettings(false); setLeaderboard(false); setNotifications(false); setAppearanceDraft(undefined);
    setTab("Home");
  });
  const feed = useNotificationFeed(token, ready ? user?.id : undefined);
  // Ask about a new downloadable build once the learner is in the app, not during setup or the tour.
  // The login page asks too.
  useNewVersionNotice(pastTour);

  // Once Home has its own data, get the other tabs ready.
  const homeLanguage = pastTour && !offline ? account.learning_language : undefined;
  const warmed = useRef<string>(undefined);
  useEffect(() => {
    if (!homeLanguage || warmed.current === homeLanguage) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      if (timer || !["dashboard", "path", "progress"].every((name) => client.getQueryData([name, homeLanguage]))) return;
      timer = setTimeout(() => { warmed.current = homeLanguage; stop(); void warmTabs(client, token, homeLanguage); }, 600);
    };
    const stop = client.getQueryCache().subscribe(start);
    start();
    return () => { stop(); clearTimeout(timer); };
  }, [client, token, homeLanguage]);

  const setupIssue = startupIssue(prefs.error, offline);
  if (!prefs.data || (!current && (offline || prefs.isError)) || (prefs.isError && setupIssue === "session-expired")) {
    return <Theme.Provider value={color}><Frame>
      <StartupScreen phase="setup" state={offline ? "offline" : prefs.isFetching || prefs.isPending ? "loading" : setupIssue}
        actionLabel={setupIssue === "session-expired" ? t("Sign in again") : t("Try again")}
        onRetry={setupIssue === "session-expired" ? onSignOut : async () => { await checkStartupConnection(); await prefs.refetch(); }}
        secondary={setupIssue !== "session-expired" && <SignOut onSignOut={onSignOut} />} />
    </Frame></Theme.Provider>;
  }

  const language = prefs.data.learning_language;
  if (!ready) {
    return <Theme.Provider value={color}><Frame><Onboarding token={token} prefs={prefs.data} onSignOut={onSignOut}
      onAppearancePreview={setAppearanceDraft} /></Frame></Theme.Provider>;
  }

  return <Theme.Provider value={color}><FeedbackContext.Provider value={prefs.data ?? { sound_enabled: false, sound_volume: 75, haptics_enabled: false }}><Frame hasBottomNavigation={hasBottomNavigation}>
    <View style={[styles.header, { borderColor: color.line }]}>
      <View style={styles.shellWidth}>
        <View style={[row, { minHeight: 52 }]}>
          {lesson || settings || quest || leaderboard || flashcards || notifications ? <>
            <IconButton name="back" label={questWords ? t("Back to village") : lesson ? t("Back to Learn") : quest ? t("Back to Home") : leaderboard ? t("Close leaderboard") : flashcards ? t("Back to Review") : notifications ? t("Close notifications") : t("Close settings")} onPress={back} />
            <Label strong size={16} style={grow}>{lesson ? t("Lesson") : quest ? t("Fidel Quest") : leaderboard ? t("Leaderboard") : flashcards ? t("Flashcards") : notifications ? "" : t("Settings")}</Label>
          </> : <View style={grow}>
            <AppHeader onHome={() => setTab("Home")} onNotifications={() => setNotifications(true)} unread={feed.unread} />
          </View>}
        </View>
      </View>
    </View>
    <ScrollView ref={scroll} key={lesson ?? (leaderboard ? "Leaderboard" : flashcards ? "Flashcards" : notifications ? "Notifications" : settings ? "Settings" : questWords ? "Quest words" : quest ? "Quest" : `${tab}-${topic ?? ""}`)} style={{ backgroundColor: color.paper }}
      contentContainerStyle={[styles.body, ready && !lesson && !quest && !flashcards && (settings || leaderboard || tab === "Review" || tab === "Dictionary" || tab === "Profile") && styles.wideBody,
        hasBottomNavigation && { paddingBottom: styles.body.paddingBottom + navigationHeight },
        (!!lesson || flashcards) && { flexGrow: 1, paddingBottom: 18 },
        tab === "Home" && !lesson && !settings && !quest && { flexGrow: 1 }]} keyboardShouldPersistTaps="handled">
      {lesson ? <Lesson key={lesson} token={token} language={language} lessonId={lesson} back={back} onStepChange={scrollTop} /> :
        notifications ? <NotificationsPage token={token} userId={user?.id} language={language} prefs={prefs.data} onOpen={openFromReminder}
          onSettings={() => { setNotifications(false); setSettings(true); }} /> :
        leaderboard ? <Leaderboard token={token} language={language} goLearn={() => { setLeaderboard(false); setTab("Learn"); }} /> :
        flashcards ? <Flashcards key={language} token={token} language={language} goLearn={() => { setFlashcards(false); setTab("Learn"); }} /> :
        settings ? !account ? <Loading label={t("Loading your settings")} /> : <Settings token={token} prefs={account} onSignOut={onSignOut}
          onAppearancePreview={setAppearanceDraft} /> :
        questWords ? <Dictionary token={token} language={language} questWords={questWords} goReview={() => {
          setQuestWords(undefined);
          setQuest(false);
          setStartReviewFromDictionary(true);
          setTab("Review");
        }} /> :
        quest ? <Quest token={token} language={language} goDictionary={setQuestWords} /> :
        tab === "Home" ? <Home key={language} token={token} language={language} name={user?.firstName || user?.fullName || user?.username || undefined}
          celebrationUserId={pastTour && !tourAgain ? user?.id : undefined}
          offline={offline} openLesson={openLesson} goLearn={() => setTab("Learn")}
          goReview={() => setTab("Review")} goProfile={() => setTab("Profile")} goQuest={() => setQuest(true)} /> :
        tab === "Learn" ? <Learn key={language} token={token} language={language} openLesson={openLesson} goReview={() => setTab("Review")}
          goDictionary={() => openDictionary()}
          leaderboard={showLeaderboard ? <LeaderboardEntry token={token} language={language} onOpen={() => setLeaderboard(true)} /> : undefined} /> :
        tab === "Review" ? <Review key={language} token={token} language={language} goLearn={() => setTab("Learn")} goDictionary={() => openDictionary()} goFlashcards={() => setFlashcards(true)}
          onStepChange={scrollTop} startImmediately={startReviewFromDictionary} onAutoStartHandled={() => setStartReviewFromDictionary(false)} /> :
        tab === "Dictionary" ? <Dictionary key={language} token={token} language={language} initialTopic={topic}
          goReview={() => { setStartReviewFromDictionary(true); setTab("Review"); }} /> :
        <Profile key={language} token={token} language={language} openSettings={() => setSettings(true)} goLearn={() => setTab("Learn")}
          more={<ProfileLinks openSettings={() => setSettings(true)} onTour={() => { setTab("Home"); setTourAgain(true); }}
            onLeaderboard={showLeaderboard ? () => setLeaderboard(true) : undefined}
            onSignOut={() => void onSignOut()} feedback={(trigger) => <FeedbackControl token={token} pagePath={feedbackPagePath("Profile")} trigger={trigger} />} />} />}
    </ScrollView>
    {hasBottomNavigation && <BottomNavigation active={tab} onLayout={({ nativeEvent }) => setNavigationHeight(nativeEvent.layout.height)} onSelect={(name) => {
      if (name === tab) { scrollTop(); return; }
      setTopic(undefined);
      setTab(name);
    }} />}
    {(tourPreferences || tourAgain) && language && <LearnerTour language={language} goal={prefs.data.daily_goal_words} onVisit={(destination) => {
      setTopic(undefined);
      setQuest(false);
      setTab(destination);
    }} onClose={async () => {
      setTourAgain(false);
      if (!tourPreferences) return;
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
