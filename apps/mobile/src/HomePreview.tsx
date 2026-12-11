import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Alert, BackHandler, ScrollView, StatusBar, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { DashboardSummary } from "@/lib/api/dashboard";
import type { DictionaryWord } from "@/lib/api/words";
import type { LearningPathResponse, ProgressSummary } from "@/lib/api/learning";
import type { QuestOverview } from "@/lib/api/quests";
import type { VocabularyStateUpdate } from "@/lib/api/vocabulary";
import { HomeScreen } from "./HomeScreen";
import { LearnScreen } from "./LearnScreen";
import { QuestChat } from "./QuestChat";
import { QuestVillageScreen } from "./QuestVillageScreen";
import { ReviewPreview } from "./ReviewPreview";
import { DictionaryPreview, sampleDictionaryStates } from "./DictionaryPreview";
import type { DictionaryStates } from "./dictionary-state";
import { sampleIdentity, sampleProfileProgress, sampleSettings, sampleStudyActivity } from "./account-preview-data";
import type { AccountSettingsDraft } from "./account-settings-state";
import { PracticePattern, ProfileLinks, ProfileScreen } from "./ProfileScreen";
import { SettingsScreen } from "./SettingsScreen";
import { LessonPreview } from "./LessonPreview";
import { FeedbackControl } from "./FeedbackControl";
import { AppHeader } from "./AppHeader";
import { feedbackPagePath } from "./feedback-form";
import { BottomNavigation, type BottomTab } from "./BottomNavigation";
import { LearnerTour } from "./LearnerTour";
import type { CompletedSetup } from "./OnboardingScreen";
import { Button, grow, IconButton, Label, palettes, Press, row, Teacher, Theme, usePalette } from "./ui";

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
  const [navigationHeight, setNavigationHeight] = useState(0);
  const [lessonId, setLessonId] = useState<string>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [preferences, setPreferences] = useState<AccountSettingsDraft>(() => ({ ...sampleSettings, ...finishedSetup }));
  const [appearanceDraft, setAppearanceDraft] = useState<AccountSettingsDraft["appearance"]>();
  const appearance = appearanceDraft ?? preferences.appearance;
  const color = appearance === "system" ? devicePalette : palettes[appearance];
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [conversation, setConversation] = useState(false);
  const [questStep, setQuestStep] = useState(0);
  const [previewName, setPreviewName] = useState("");
  const [previewFeedback, setPreviewFeedback] = useState<string>();
  const [topic, setTopic] = useState<string>();
  const [practiceWordId, setPracticeWordId] = useState<string>();
  const [dictionaryStates, setDictionaryStates] = useState<DictionaryStates>(sampleDictionaryStates);
  const tab = page === "Quest" ? "Learn" : page;
  const hasBottomNavigation = !settingsOpen && !lessonId;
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
    if (!lessonId) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => { setLessonId(undefined); return true; });
    return () => back.remove();
  }, [lessonId]);
  return <Theme.Provider value={color}><SafeAreaView edges={hasBottomNavigation ? ["top", "left", "right"] : undefined} style={{ flex: 1, backgroundColor: color.tint }}>
    <StatusBar barStyle={color.dark ? "light-content" : "dark-content"} />
    <View style={{ paddingLeft: 14, paddingRight: 8, minHeight: 58, borderBottomWidth: 1, borderColor: color.line, justifyContent: "center" }}>
      <View style={[row, { gap: 6 }]}>
        {lessonId || settingsOpen ? <>
          <IconButton name="back" label={lessonId ? "Back to Learn" : "Close settings"} onPress={lessonId ? closeLesson : closeSettings} />
          <Label size={16} strong style={grow}>{lessonId ? "Lesson preview" : "Settings"}</Label>
          {!settingsOpen && <FeedbackControl pagePath={feedbackPagePath(page, lessonId)} />}
        </> : <View style={grow}>
          <AppHeader onHome={() => setPage("Home")} onSettings={() => setSettingsOpen(true)}
            onReminder={(destination) => destination === "Review" ? openReview() : setPage(destination)} />
        </View>}
      </View>
    </View>
    <ScrollView ref={scroll} key={lessonId ?? (settingsOpen ? "Settings" : `${page}-${conversation}`)} style={{ backgroundColor: color.paper }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ width: "100%", alignSelf: "center", maxWidth: lessonId ? 680 : settingsOpen || page === "Profile" || page === "Review" || page === "Dictionary" ? 1164 : 560,
        padding: 18, paddingBottom: 40 + (hasBottomNavigation ? navigationHeight : 0), flexGrow: page === "Home" && !lessonId && !settingsOpen ? 1 : 0 }}>
      {page !== "Home" && <View style={{ marginBottom: 18 }}><Label size={12} muted>Sample data · design preview</Label></View>}
      {page === "Learn" && !lessonId && !settingsOpen && <View style={[row, { flexWrap: "wrap", marginBottom: 16 }]}>
        <Button title="Preview sign-in and setup" icon="arrow" onPress={onPreviewAccount} />
        <Button title="Preview launch states" onPress={onPreviewStartup} />
      </View>}
      {lessonId ? <LessonPreview lessonId={lessonId} back={closeLesson} onStepChange={scrollTop} /> :
        settingsOpen ? <SettingsScreen initial={preferences} preview onAppearance={setAppearanceDraft}
        onSave={async (next) => { setPreferences(next); setAppearanceDraft(undefined); return next; }}
        onSignOut={async () => { Alert.alert("Sample account", "This preview has no signed-in session."); }}
        onDelete={async () => { Alert.alert("Sample account", "No learner data is stored in this preview."); }} /> :
        page === "Profile" ? <ProfileScreen {...sampleIdentity} language={preferences.learning_language}
          dashboard={{ ...sampleProfileProgress, daily_word_goal: preferences.daily_goal_words }} activity={<PracticePattern activity={sampleStudyActivity} />}
          openSettings={() => setSettingsOpen(true)} goLearn={() => setPage("Learn")}
          more={<ProfileLinks openSettings={() => setSettingsOpen(true)} onTour={() => { setPage("Home"); setTourOpen(true); }}
            onSignOut={() => Alert.alert("Sample account", "This preview has no signed-in session.")}
            feedback={(trigger) => <FeedbackControl pagePath={feedbackPagePath("Profile")} trigger={trigger} />} />} /> :
        page === "Dictionary" ? <DictionaryPreview initialTopic={topic} states={dictionaryStates} onSave={saveWord} onPractice={openReview} /> :
        page === "Review" ? <ReviewPreview goLearn={() => setPage("Learn")} goDictionary={openDictionary} practiceWordId={practiceWordId}
        scrollTop={() => scroll.current?.scrollTo({ y: 0, animated: false })} /> :
        page === "Home" ? <HomeScreen data={finishedSetup ? { ...data, daily_word_goal: finishedSetup.daily_goal_words, words_learned_today: 0,
          learned_words: 0, lessons_completed: 0, current_lesson: null } : data}
          language={finishedSetup?.learning_language ?? "om"} name={sampleIdentity.name}
          word={{ data: !finishedSetup || finishedSetup.learning_language === "om" ? word : null }} quiz={{ data: { due_count: 0 } }}
        quest={{ id: "intro", title: "Meet your guide", locked: false, missingWords: 0, name: "Hawwii" }}
        openLesson={openLesson} goLearn={() => setPage("Learn")} goReview={openReview} goProfile={() => setPage("Profile")} goQuest={() => { setConversation(false); setPage("Quest"); }} /> :
        page === "Learn" ? <LearnScreen path={previewPath} progress={previewProgress} openLesson={openLesson} goReview={openReview} goQuest={() => { setConversation(false); setPage("Quest"); }} /> :
        <View style={{ gap: 16 }}><Press label={conversation ? "Back to village" : "Back to Learn"} onPress={() => conversation ? setConversation(false) : setPage("Learn")}>
          <Label muted size={13}>← Back to {conversation ? "village" : "Learn"}</Label></Press>
          {conversation ? <QuestChat sample language="om" item={previewChatItem} bank={previewQuests.bank} ownName={previewName}
            state={{ version: 1, step_index: questStep, completed: questStep >= 2,
              answers: [{ step_id: "name", value: previewName, text: previewName }, { step_id: "hello", value: previewQuests.bank[0].id, text: "Akkam" }].slice(0, questStep) }}
            pending={false} feedback={previewFeedback} onLeave={() => setConversation(false)}
            onName={(name) => { setPreviewName(name); setPreviewFeedback(undefined); setQuestStep(1); }}
            onWord={(id) => { if (id === previewQuests.bank[0].id) { setPreviewFeedback(undefined); setQuestStep(2); } else setPreviewFeedback("Close! To greet someone, try the word for hello."); }} />
            : <QuestVillageScreen overview={previewQuests} language="om" onEnter={() => { setQuestStep(0); setPreviewName(""); setPreviewFeedback(undefined); setConversation(true); }} goDictionary={openDictionary} />}
        </View>}
      {page === "Home" && !lessonId && !settingsOpen && <Label size={11} muted style={{ marginTop: 22, textAlign: "center" }}>Sample data · design preview</Label>}
    </ScrollView>
    {hasBottomNavigation && <BottomNavigation active={tab} onLayout={({ nativeEvent }) => setNavigationHeight(nativeEvent.layout.height)} onSelect={(name) => {
      if (name === tab && page !== "Quest") return;
      setConversation(false);
      if (name === "Review") openReview();
      else if (name === "Dictionary") openDictionary();
      else setPage(name);
    }} />}
    {tourOpen && <LearnerTour language={preferences.learning_language} goal={preferences.daily_goal_words}
      onVisit={setPage} onClose={async () => setTourOpen(false)} />}
  </SafeAreaView></Theme.Provider>;
}
