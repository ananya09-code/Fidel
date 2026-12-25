import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@clerk/tanstack-react-start";
import { useQuery } from "@tanstack/react-query";

import { HomeDashboard } from "@/components/homepage-ui/HomeDashboard";
import { StreakCelebration } from "@/components/homepage-ui/StreakCelebration";
import { PageState } from "@/components/common-ui/PageState";
import { ExploreTopics } from "@/components/homepage-ui/ExploreTopics";
import { WordOfTheDay } from "@/components/homepage-ui/WordOfTheDay";
import { useDashboard } from "@/hooks/use-dashboard";
import { usePreferences } from "@/hooks/use-preferences";
import { useDailyWord } from "@/hooks/use-words";
import { MemoryCheck } from "@/components/learn-ui/review/MemoryCheck";
import { getQuests } from "@/lib/api/quests";
import { homeNextLesson } from "@/lib/lesson-path";
import { useLearningPath } from "@/hooks/use-learning-path";
import { useLearningProgress } from "@/hooks/use-learning-progress";
import { errorText, t } from "@/i18n/translate";
import { courseName } from "@/i18n/labels";

export const Route = createFileRoute("/_app/Home")({ component: HomePage });

function HomePage() {
  const { userId, getToken } = useAuth();
  const dashboard = useDashboard();
  const preferences = usePreferences();
  const languageCode = preferences.data?.learning_language ?? "om";
  const dailyWord = useDailyWord(languageCode);
  const quests = useQuery({
    queryKey: ["auth", "quests", userId, languageCode],
    queryFn: ({ signal }) => getQuests(getToken, languageCode, signal),
    enabled: Boolean(userId) && Boolean(preferences.data),
    staleTime: 30_000,
    retry: false,
  });
  const path = useLearningPath(languageCode);
  const progress = useLearningProgress();
  const nextLesson = path.data && progress.data ? homeNextLesson(path.data, progress.data) : undefined;
  const nextQuest = quests.data?.quests.find((quest) => !quest.state?.completed);

  if (dashboard.isPending || preferences.isPending) {
    return <div className="fidel-home"><h1 className="text-2xl font-medium">{t("Your learning, today.")}</h1><PageState kind="loading" title={t("Loading your dashboard")} /></div>;
  }
  if (dashboard.isError || preferences.isError || !dashboard.data) {
    const error = dashboard.error ?? preferences.error;
    return <div className="fidel-home"><header className="home-title"><h1>{t("Your learning, today.")}</h1></header><PageState kind="error" title={t("Couldn't load your dashboard")} description={errorText(error, "No dashboard data was returned.")} actionLabel={t("Try again")} onAction={() => { void dashboard.refetch(); void preferences.refetch(); }} /></div>;
  }

  return (<>
    <StreakCelebration userId={userId} streakDays={dashboard.data.streak_days} activity={dashboard.data.weekly_activity} language={courseName(languageCode)} />
    <HomeDashboard data={dashboard.data} languageCode={languageCode} nextLesson={nextLesson} nextQuest={nextQuest} memoryCheck={<MemoryCheck />} topics={<ExploreTopics />} dailyWord={
      dailyWord.isPending ? (
        <PageState kind="loading" title={t("Loading the word of the day")} compact />
      ) : dailyWord.isError ? (
        <PageState kind="error" title={t("Couldn't load the word of the day")} description={errorText(dailyWord.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => void dailyWord.refetch()} compact />
      ) : dailyWord.data ? (
        <WordOfTheDay
          word={dailyWord.data.text}
          pronunciation={dailyWord.data.transliteration ?? undefined}
          meaning={dailyWord.data.translations.find((item) => item.language_code === "en")?.meaning ?? dailyWord.data.meaning ?? t("Translation unavailable")}
          amharicMeaning={dailyWord.data.translations.find((item) => item.language_code === "am")?.meaning}
          audioSrc={dailyWord.data.audio.url ?? undefined}
        />
      ) : (
        <PageState kind="empty" title={t("No daily word available")} description={t("Approved vocabulary will appear here when it is ready.")} compact />
      )
    } />
  </>);
}
