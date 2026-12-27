import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/tanstack-react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import type { FlashcardWord } from "@/components/learn-ui/lesson/Flashcard";
import { PageState } from "@/components/common-ui/PageState";
import { LessonQuiz } from "@/components/learn-ui/lesson/LessonQuiz";
import { ReviewHeader, ReviewOverview } from "@/components/learn-ui/review/ReviewOverview";
import { MemoryCheck } from "@/components/learn-ui/review/MemoryCheck";
import { FlashcardDeck } from "@/components/learn-ui/review/FlashcardDeck";
import { FlashcardDeckEntry } from "@/components/learn-ui/review/FlashcardDeckEntry";
import { SentenceReviewEntry } from "@/components/learn-ui/sentences/SentenceReviewEntry";
import { reviewDeckKey, useReviewDeck } from "@/hooks/use-review-deck";
import { isCurrent, usePreferences } from "@/hooks/use-preferences";
import type { LearningLanguage } from "@/lib/languages";
import {
  completeReview,
  getReviews,
  saveReviewAnswer,
  startReview,
  type ReviewSession,
} from "@/lib/api/reviews";
import { errorText, t } from "@/i18n/translate";

export const Route = createFileRoute("/_app/review")({
  validateSearch: (search: Record<string, unknown>): { start: boolean; mode?: "spaced"; view?: "deck" } => ({
    start: search.start === true || search.start === "true",
    mode: search.mode === "spaced" ? "spaced" : undefined,
    view: search.view === "deck" ? "deck" : undefined,
  }),
  component: ReviewPage,
});

function ReviewPage() {
  const { view } = Route.useSearch();
  return view === "deck" ? <DeckPage /> : <QuizReviewPage />;
}

function DeckPage() {
  const navigate = useNavigate();
  const deck = useReviewDeck();
  const back = () => void navigate({ to: "/review", search: { start: false } });
  if (deck.preferences.isError) {
    return <div className="fidel-review"><ReviewHeader /><PageState kind="error" title={t("Couldn't load your learning language")} description={errorText(deck.preferences.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => void deck.preferences.refetch()} /></div>;
  }
  if (deck.isPending) {
    return <div className="fidel-review"><ReviewHeader /><PageState kind="loading" title={t("Loading your flashcards")} /></div>;
  }
  if (deck.isError && !deck.data) {
    return <div className="fidel-review"><ReviewHeader /><PageState kind="error" title={t("Couldn't load your flashcards")} description={errorText(deck.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => void deck.refetch()} /></div>;
  }
  const pages = deck.data.pages;
  return <FlashcardDeck
    key={deck.languageCode}
    words={pages.flatMap((page) => page.data)}
    total={pages[0]?.total ?? 0}
    isLoadingMore={deck.isFetchingNextPage}
    loadMoreError={deck.isFetchNextPageError ? t("Some of your flashcards didn't load.") : null}
    onRetryLoadMore={() => void deck.fetchNextPage()}
    onBack={back}
  />;
}

function QuizReviewPage() {
  const { getToken, userId } = useAuth();
  const queryClient = useQueryClient();
  const { start, mode } = Route.useSearch();
  const preferences = usePreferences();
  const languageCode = preferences.data?.learning_language;
  const settingsCurrent = preferences.isSuccess && isCurrent(preferences);
  const navigate = useNavigate();
  const [session, setSession] = useState<{ course: LearningLanguage; value: ReviewSession } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const autoStartAttempted = useRef<LearningLanguage | null>(null);
  const overview = useQuery({
    queryKey: ["auth", "reviews", userId ?? "signed-out", languageCode],
    queryFn: async ({ signal }) => {
      return getReviews(getToken, languageCode!, signal);
    },
    enabled: Boolean(userId && languageCode), staleTime: 30_000, retry: false,
  });

  const begin = useCallback(async (selectedMode: "manual" | "spaced" = "manual") => {
    setActionError(null);
    setIsStarting(true);
    try {
      const course = preferences.data?.learning_language ?? "om";
      setSession({ course, value: await startReview(getToken, selectedMode, course) });
      void queryClient.invalidateQueries({ queryKey: ["auth", "spaced-reviews", userId] });
    } catch (error) {
      setActionError(errorText(error, "Unable to start review."));
    } finally {
      setIsStarting(false);
    }
  }, [getToken, preferences.data, queryClient, userId]);

  useEffect(() => {
    if (!start) autoStartAttempted.current = null;
    if (
      start &&
      settingsCurrent &&
      autoStartAttempted.current !== languageCode &&
      !overview.isPending &&
      overview.data
    ) {
      autoStartAttempted.current = languageCode ?? null;
      void begin(mode ?? "manual");
    }
  }, [begin, overview.data, overview.isPending, start, settingsCurrent, mode, languageCode]);

  if (preferences.isError) {
    return <div className="fidel-review"><ReviewHeader /><PageState kind="error" title={t("Couldn't load your learning language")} description={errorText(preferences.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => void preferences.refetch()} /></div>;
  }
  if (overview.isPending) {
    return <div className="fidel-review"><ReviewHeader /><PageState kind="loading" title={t("Loading your review words")} /></div>;
  }
  if (overview.isError || !overview.data) {
    return <div className="fidel-review"><ReviewHeader /><PageState kind="error" title={t("Couldn't load reviews")} description={errorText(overview.error, "No review data was returned.")} actionLabel={t("Try again")} onAction={() => void overview.refetch()} /></div>;
  }

  const active = session && session.course === languageCode ? session.value : null;
  if (!active) {
    return <ReviewOverview data={overview.data} memoryCheck={<MemoryCheck />} deckEntry={<><FlashcardDeckEntry /><SentenceReviewEntry /></>} onStart={() => void begin()} isStarting={isStarting} error={actionError} />;
  }

  const words: FlashcardWord[] = active.words.map((word) => ({
    id: word.id, word: word.text, meaning: word.meaning,
    amharic: word.amharic, audioUrl: word.audio_url,
  }));
  const answers = Object.fromEntries(active.answers.map((answer) => [answer.word_id, answer.is_correct]));
  const unansweredIndex = active.words.findIndex((word) => !(word.id in answers));
  const firstUnanswered = unansweredIndex >= 0 ? unansweredIndex : Math.max(active.words.length - 1, 0);

  return (
    <LessonQuiz
      words={words}
      variant="quiz"
      languageCode={preferences.data?.learning_language === "am" || preferences.data?.learning_language === "ti" ? preferences.data.learning_language : "om"}
      choiceWords={active.choice_words.map((word) => ({ id: word.id, word: word.text, meaning: word.meaning, amharic: word.amharic, audioUrl: word.audio_url }))}
      category={t("Vocabulary quiz")}
      initialQuestionIndex={firstUnanswered}
      initialAnswers={answers}
      onBack={() => { setSession(null); void overview.refetch(); void navigate({ to: "/review", search: { start: false } }); }}
      onAnswer={async ({ wordId, selectedWordId }) => {
        const saved = await saveReviewAnswer(getToken, active.id, wordId, selectedWordId);
        setSession({ course: languageCode!, value: saved });
        void queryClient.invalidateQueries({ queryKey: ["auth", "dashboard", userId] });
        void queryClient.invalidateQueries({ queryKey: ["auth", "vocabulary-state", userId] });
        void queryClient.invalidateQueries({ queryKey: reviewDeckKey(userId) });
      }}
      onFinish={async () => {
        const completed = await completeReview(getToken, active.id);
        if (completed.status !== "completed") throw new Error("The review has not been saved as complete.");
        setSession({ course: languageCode!, value: completed });
        void queryClient.invalidateQueries({ queryKey: ["auth", "dashboard", userId] });
        await overview.refetch();
        void queryClient.invalidateQueries({ queryKey: ["auth", "spaced-reviews", userId] });
        void queryClient.invalidateQueries({ queryKey: ["auth", "vocabulary-state", userId] });
        void queryClient.invalidateQueries({ queryKey: reviewDeckKey(userId) });
        return { saved: true };
      }}
    />
  );
}
