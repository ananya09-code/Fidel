import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Alert, BackHandler, ScrollView, StatusBar, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { DashboardSummary } from "@/lib/api/dashboard";
import type { DictionaryWord } from "@/lib/api/words";
import type { LearningPathResponse, ProgressSummary } from "@/lib/api/learning";
import type { QuestOverview } from "@/lib/api/quests";
import type { VocabularyStateUpdate } from "@/lib/api/vocabulary";
import { HomeScreen } from "../home/HomeScreen";
import { StreakCelebration } from "../home/StreakCelebration";
import type { StreakMilestone } from "../home/streak-celebration";
import { LearnScreen } from "../lesson/LearnScreen";
import { sampleReviewWords } from "./review-preview-data";
import { FlashcardDeck } from "../review/FlashcardDeck";
import { QuestChat } from "../quest/QuestChat";
import { QuestVillageScreen } from "../quest/QuestVillageScreen";
import { ReviewPreview } from "./ReviewPreview";
import { DictionaryPreview, sampleDictionaryStates } from "./DictionaryPreview";
import type { DictionaryStates } from "../dictionary/dictionary-state";
import { sampleIdentity, sampleProfileProgress, sampleSettings, sampleStudyActivity } from "./account-preview-data";
import type { AccountSettingsDraft } from "../profile/account-settings-state";
import { PracticePattern, ProfileLinks, ProfileScreen } from "../profile/ProfileScreen";
import { SettingsScreen } from "../profile/SettingsScreen";
import { FeedbackContext } from "../shared/feedback";
import { LessonPreview } from "./LessonPreview";
import { LeaderboardPreview, LeaderboardPreviewCard } from "./LeaderboardPreview";
import { FeedbackControl } from "../shared/FeedbackControl";
import { AppHeader } from "../shared/AppHeader";
import { feedbackPagePath } from "../shared/feedback-form";
import { BottomNavigation, type BottomTab } from "../shared/BottomNavigation";
import { LearnerTour } from "../startup/LearnerTour";
import type { CompletedSetup } from "../startup/OnboardingScreen";
import { Button, grow, IconButton, Label, palettes, Press, row, Teacher, Theme, usePalette } from "../ui";

const today = new Date();
const date = (offset: number) => { const day = new Date(today); day.setDate(day.getDate() + offset); return day.toISOString().slice(0, 10); };
const data: DashboardSummary = {
  daily_word_goal: 5, words_learned_today: 2, study_minutes_today: 4, streak_days: 3,
  learned_words: 2, needs_review_words: 0, lessons_completed: 0, reviews_completed: 0, correct_answers: 3,
  // Matches the preview learning path, where Greetings is the first open lesson.
  current_lesson: { lesson_key: "greetings", title: "Greetings", stage: "flashcards", question_index: 2, question_count: 5 },
  weekly_activity: Array.from({ length: 7 }, (_, index) => ({ date: date(index - 6), minutes: index >= 4 ? 4 : 0, events: index >= 4 ? 1 : 0 })),
  recent_activity: [
    { kind: "lesson", title: "Greetings", occurred_at: today.toISOString(), correct_count: 3, total_count: 3 },
    { kind: "review", title: "Greetings", occurred_at: `${date(-1)}T12:00:00.000Z`, correct_count: 4, total_count: 5 },
  ],
};
const word: DictionaryWord = {
  id: "preview-word", language_code: "om", text: "baga gammaddan", transliteration: null,
  content_type: "phrase", category: "greetings", difficulty: "beginner", meaning: "congratulations",
  translations: [
    { language_code: "en", meaning: "congratulations", context_note: null },
    { language_code: "am", meaning: "እንኳን ደስ አላችሁ", context_note: null },
  ], audio: { available: false, url: null, speaker_id: null, speed: null },
};
const previewPath: LearningPathResponse = {
  language_code: "om", total_words: 68, levels: [
    { id: "beginner", title: "Beginner", subtitle: "Everyday words", order: 0, total_words: 49, lessons: [
      { id: "greetings", title: "Greetings", subtitle: "Start a conversation", order: 0, word_count: 5 },
      { id: "animals", title: "Animals", subtitle: "Words for the living world", order: 1, word_count: 4 },
      { id: "body", title: "Body", subtitle: "Talk about yourself", order: 2, word_count: 17 },
      { id: "everyday", title: "Everyday", subtitle: "For daily conversations", order: 3, word_count: 2 },
      { id: "family", title: "Family", subtitle: "People close to you", order: 4, word_count: 9 },
      { id: "food", title: "Food", subtitle: "At the table", order: 5, word_count: 12 },
    ] },
    { id: "intermediate", title: "Intermediate", subtitle: "Longer conversations", order: 1, total_words: 19, lessons: [
      { id: "travel", title: "Travel", subtitle: "Find your way", order: 0, word_count: 10 },
      { id: "work", title: "Work", subtitle: "Words for the day", order: 1, word_count: 9 },
    ] },
  ],
};
const previewProgress: ProgressSummary = {
  lessons_completed: 0, questions_answered: 0, correct_answers: 0, completed_lesson_keys: [],
  practiced_word_ids_by_lesson: {}, in_progress: [],
};
const previewQuests: QuestOverview = {
  language_code: "om",
  quests: [
    ["intro", "Meet your guide", "Your name. Your first hello.", "guide"],
    ["cafe", "At the café", "A drink and a little kindness.", "host"],
    ["neighbor", "Meet a neighbor", "Make a new face feel familiar.", "guide"],
    ["market", "At the market", "Pick up a few things for home.", "host"],
    ["family", "A family visit", "Familiar words, familiar faces.", "guide"],
  ].map(([id, title, description, character], index) => ({
    id, title, description, character: character as "guide" | "host", version: 1,
    prerequisite: index ? ["intro", "cafe", "neighbor", "market"][index - 1] : null,
    required: index === 0 ? [{ key: "hello", text: "Akkam", english: "hello", amharic: "ሰላም", alternatives: [] }] : [],
    steps: index === 0 ? [{ id: "name", prompt: "Welcome! I’m your village guide. What’s your name?", accepts: [], kind: "name" as const }] : [],
    state: null, locked: index > 0, reasons: index > 0 ? ["Finish the previous conversation to open this door."] : [],
    missing_words: [], unavailable_words: [],
  })),
  bank: [
    { id: "00000000-0000-4000-8000-000000000001", text: "Akkam", meaning: "hello", amharic: "ሰላም", category: "greetings", audio_url: null },
    { id: "00000000-0000-4000-8000-000000000002", text: "Galatoomi", meaning: "thank you", amharic: "አመሰግናለሁ", category: "greetings", audio_url: null },
    { id: "00000000-0000-4000-8000-000000000003", text: "Bishaan", meaning: "water", amharic: "ውሃ", category: "food", audio_url: null },
  ],
};
const previewChatItem = {
  ...previewQuests.quests[0],
  steps: [
    { id: "name", prompt: "Welcome! I’m your village guide. What’s your name?", accepts: [], kind: "name" as const },
    { id: "hello", prompt: "Lovely to meet you, {name}. Choose a word to say hello.", accepts: ["hello"], kind: "word" as const },
  ],
};

export function HomePreview({ onPreviewAccount, onPreviewStartup, finishedSetup }: {
  onPreviewAccount: () => void; onPreviewStartup: () => void; finishedSetup?: CompletedSetup;
}) {
  const devicePalette = usePalette();
  const [page, setPage] = useState<BottomTab | "Quest">(finishedSetup ? "Home" : "Learn");
  const [tourOpen, setTourOpen] = useState(!!finishedSetup);
  const [milestone, setMilestone] = useState<StreakMilestone>();
  const [navigationHeight, setNavigationHeight] = useState(0);
  const [lessonId, setLessonId] = useState<string>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [flashcardsOpen, setFlashcardsOpen] = useState(false);
  const [preferences, setPreferences] = useState<AccountSettingsDraft>(() => ({ ...sampleSettings, ...finishedSetup }));
  const [appearanceDraft, setAppearanceDraft] = useState<AccountSettingsDraft["appearance"]>();
  const appearance = appearanceDraft ?? preferences.appearance;
  const color = appearance === "system" ? devicePalette : palettes[appearance];
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [conversation, setConversation] = useState(false);
  const [questWords, setQuestWords] = useState<string[]>();
  const [questStep, setQuestStep] = useState(0);
  const [metGuide, setMetGuide] = useState(false);
  const [previewName, setPreviewName] = useState("");
  const [previewFeedback, setPreviewFeedback] = useState<string>();
  const [topic, setTopic] = useState<string>();
  const [practiceWordId, setPracticeWordId] = useState<string>();
  const [dictionaryStates, setDictionaryStates] = useState<DictionaryStates>(sampleDictionaryStates);
  const chatState = {
    version: 1, step_index: questStep, completed: questStep >= 2,
    answers: [{ step_id: "name", value: previewName, text: previewName },
      { step_id: "hello", value: previewQuests.bank[0].id, text: "Akkam" }].slice(0, questStep),
  };
  const village = metGuide ? {
    ...previewQuests,
    quests: previewQuests.quests.map((quest) => {
      if (quest.id === "intro") return { ...quest, state: { ...chatState, completed: true, step_index: 2 } };
      if (quest.id !== "cafe") return quest;
      const required = sampleReviewWords.filter(({ id }) => id === "coffee" || id === "milk")
        .map((word) => ({ key: word.id, text: word.text, english: word.meaning, amharic: word.amharic ?? "", alternatives: [] }));
      return { ...quest, required, missing_words: required.map((term) => term.key), reasons: ["Collect these words for the caf\u00e9."] };
    }),
  } : previewQuests;
  const nextQuest = village.quests.find((quest) => !quest.state?.completed);
  const tab = page === "Quest" ? "Learn" : page;
  const visitVillage = () => {
    setQuestWords(undefined);
    setConversation(false);
    setPage("Quest");
  };
  const hasBottomNavigation = !settingsOpen && !lessonId && !leaderboardOpen && !flashcardsOpen;
  const openLesson = (id: string) => { setPage("Learn"); setLessonId(id); };
  const closeLesson = () => setLessonId(undefined);
  const scrollTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const closeSettings = () => { setSettingsOpen(false); setAppearanceDraft(undefined); };
  const openDictionary = (category?: string) => { setTopic(category); setPage("Dictionary"); };
  const openReview = (id?: string) => { setPracticeWordId(id); setPage("Review"); };
  const saveWord = (id: string, change: VocabularyStateUpdate) => setDictionaryStates((states) => {
    const previous = states.get(id);
    return new Map(states).set(id, { is_favorite: change.is_favorite ?? previous?.is_favorite ?? false,
      learning_state: change.learning_state ?? previous?.learning_state ?? "learning" });
  });
  useEffect(() => {
    if (!lessonId && !leaderboardOpen && !flashcardsOpen) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => { if (lessonId) setLessonId(undefined); else { setLeaderboardOpen(false); setFlashcardsOpen(false); } return true; });
    return () => back.remove();
  }, [lessonId, leaderboardOpen, flashcardsOpen]);
  return <Theme.Provider value={color}><FeedbackContext.Provider value={preferences}><SafeAreaView edges={hasBottomNavigation ? ["top", "left", "right"] : undefined} style={{ flex: 1, backgroundColor: color.tint }}>
    <StatusBar barStyle={color.dark ? "light-content" : "dark-content"} />
    <View style={{ paddingLeft: 14, paddingRight: 8, minHeight: 58, borderBottomWidth: 1, borderColor: color.line, justifyContent: "center" }}>
      <View style={[row, { gap: 6 }]}>
        {lessonId || settingsOpen || leaderboardOpen || flashcardsOpen ? <>
          <IconButton name="back" label={lessonId ? "Back to Learn" : leaderboardOpen ? "Close leaderboard" : flashcardsOpen ? "Back to Review" : "Close settings"} onPress={lessonId ? closeLesson : leaderboardOpen ? () => setLeaderboardOpen(false) : flashcardsOpen ? () => setFlashcardsOpen(false) : closeSettings} />
          <Label size={16} strong style={grow}>{lessonId ? "Lesson preview" : leaderboardOpen ? "Leaderboard" : flashcardsOpen ? "Flashcards" : "Settings"}</Label>
        </> : <View style={grow}>
          <AppHeader onHome={() => setPage("Home")} onNotifications={() => setSettingsOpen(true)} />
        </View>}
      </View>
    </View>
    <ScrollView ref={scroll} key={lessonId ?? (leaderboardOpen ? "Leaderboard" : flashcardsOpen ? "Flashcards" : settingsOpen ? "Settings" : `${page}-${conversation}-${!!questWords}`)} style={{ backgroundColor: color.paper }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ width: "100%", alignSelf: "center", maxWidth: lessonId ? 680 : settingsOpen || page === "Profile" || page === "Review" || page === "Dictionary" ? 1164 : 560,
        padding: 18, paddingBottom: lessonId ? 18 : 40 + (hasBottomNavigation ? navigationHeight : 0),
        flexGrow: lessonId || flashcardsOpen || (page === "Home" && !settingsOpen) ? 1 : 0 }}>

      {lessonId ? <LessonPreview lessonId={lessonId} back={closeLesson} onStepChange={scrollTop} /> :
        leaderboardOpen ? <LeaderboardPreview language={preferences.learning_language} goLearn={() => { setLeaderboardOpen(false); setPage("Learn"); }} /> :
        flashcardsOpen ? <FlashcardDeck words={sampleReviewWords.map((item) => ({ ...item, learned_at: today.toISOString() }))} total={sampleReviewWords.length}
          goLearn={() => { setFlashcardsOpen(false); setPage("Learn"); }} /> :
        settingsOpen ? <SettingsScreen initial={preferences} preview onAppearance={setAppearanceDraft}
        onSave={async (next) => { setPreferences(next); setAppearanceDraft(undefined); return next; }}
        onSignOut={async () => { Alert.alert("Sample account", "This preview has no signed-in session."); }}
        onDelete={async () => { Alert.alert("Sample account", "No learner data is stored in this preview."); }} /> :
        page === "Profile" ? <ProfileScreen {...sampleIdentity} language={preferences.learning_language}
          dashboard={{ ...sampleProfileProgress, daily_word_goal: preferences.daily_goal_words }} activity={<PracticePattern activity={sampleStudyActivity} />}
          openSettings={() => setSettingsOpen(true)} goLearn={() => setPage("Learn")}
          more={<ProfileLinks openSettings={() => setSettingsOpen(true)} onTour={() => { setPage("Home"); setTourOpen(true); }}
            onLeaderboard={() => setLeaderboardOpen(true)}
            onSignOut={() => Alert.alert("Sample account", "This preview has no signed-in session.")}
            feedback={(trigger) => <FeedbackControl pagePath={feedbackPagePath("Profile")} trigger={trigger} />} />} /> :
        page === "Dictionary" ? <DictionaryPreview initialTopic={topic} states={dictionaryStates} onSave={saveWord} onPractice={openReview} /> :
        page === "Review" ? <ReviewPreview goLearn={() => setPage("Learn")} goDictionary={openDictionary} goFlashcards={() => setFlashcardsOpen(true)} practiceWordId={practiceWordId}
        scrollTop={() => scroll.current?.scrollTo({ y: 0, animated: false })} /> :
        page === "Home" ? <HomeScreen data={finishedSetup ? { ...data, daily_word_goal: finishedSetup.daily_goal_words, words_learned_today: 0,
          learned_words: 0, lessons_completed: 0, current_lesson: null } : data}
          language={finishedSetup?.learning_language ?? "om"} name={sampleIdentity.name}
          onPreviewStreak={() => setMilestone(3)}
          word={{ data: !finishedSetup || finishedSetup.learning_language === "om" ? word : null }} quiz={{ data: { due_count: 0 } }}
        quest={nextQuest} goQuest={() => { setConversation(false); setPage("Quest"); }}
        openLesson={openLesson} goLearn={() => setPage("Learn")} goReview={openReview} goProfile={() => setPage("Profile")} /> :
        page === "Learn" ? <LearnScreen path={previewPath} progress={previewProgress} openLesson={openLesson} goReview={openReview}
          leaderboard={<LeaderboardPreviewCard language={preferences.learning_language} onPress={() => setLeaderboardOpen(true)} />} /> :
        <View style={{ gap: 16 }}><Press label={questWords || conversation ? "Back to village" : "Back to Home"} onPress={() => questWords ? setQuestWords(undefined) : conversation ? setConversation(false) : setPage("Home")}>
          <Label muted size={13}>← Back to {questWords || conversation ? "village" : "Home"}</Label></Press>
          {questWords ? <DictionaryPreview questWords={questWords} states={dictionaryStates} onSave={saveWord}
            onPractice={(id) => { setQuestWords(undefined); openReview(id); }} /> :
          conversation ? <QuestChat sample language="om" item={previewChatItem} bank={previewQuests.bank} ownName={previewName}
            state={chatState}
            pending={false} feedback={previewFeedback} onLeave={() => setConversation(false)}
            onName={(name) => { setPreviewName(name); setPreviewFeedback(undefined); setQuestStep(1); }}
            onWord={(id) => { if (id === previewQuests.bank[0].id) { setPreviewFeedback(undefined); setQuestStep(2); setMetGuide(true); } else setPreviewFeedback("Close! To greet someone, try the word for hello."); }} />
            : <QuestVillageScreen overview={village} language="om" onEnter={() => { setQuestStep(0); setPreviewName(""); setPreviewFeedback(undefined); setConversation(true); }} goDictionary={setQuestWords} />}
        </View>}
      {page === "Learn" && !lessonId && !settingsOpen && !leaderboardOpen && <View style={[row, { flexWrap: "wrap", marginTop: 16 }]}>
        <Button title="Preview sign-in and setup" icon="arrow" onPress={onPreviewAccount} />
        <Button title="Preview launch states" onPress={onPreviewStartup} />
        <Button title="Preview Noel’s streaks" onPress={() => setMilestone(3)} />
      </View>}
      <Label size={12} muted style={{ marginTop: 22, textAlign: "center" }}>Sample data · design preview</Label>
    </ScrollView>
    {hasBottomNavigation && <BottomNavigation active={tab} onLayout={({ nativeEvent }) => setNavigationHeight(nativeEvent.layout.height)} onSelect={(name) => {
      if (name === tab && page !== "Quest") return;
      setConversation(false);
      setQuestWords(undefined);
      if (name === "Review") openReview();
      else if (name === "Dictionary") openDictionary();
      else setPage(name);
    }} />}
    {milestone && <StreakCelebration milestone={milestone} language={preferences.learning_language}
      activity={data.weekly_activity.map((day) => milestone === 3 ? day : { ...day, minutes: 4, events: 1 })}
      onPreview={setMilestone} onClose={() => setMilestone(undefined)} />}
    {tourOpen && <LearnerTour language={preferences.learning_language} goal={preferences.daily_goal_words}
      onVisit={setPage} onClose={async () => setTourOpen(false)} />}
  </SafeAreaView></FeedbackContext.Provider></Theme.Provider>;
}
