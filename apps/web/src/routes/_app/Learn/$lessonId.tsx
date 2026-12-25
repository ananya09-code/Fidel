import { practiceOptions } from "@/lib/practice-cache";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@clerk/tanstack-react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageState } from "@/components/common-ui/PageState";

import type { FlashcardWord } from "@/components/learn-ui/lesson/Flashcard";
import { FlashcardSession } from "@/components/learn-ui/lesson/FlashcardSession";
import { LessonQuiz } from "@/components/learn-ui/lesson/LessonQuiz";
import {
  learningProgressKeys,
  useLessonProgress,
  useLearningProgress,
} from "@/hooks/use-learning-progress";
import {
  checkpointLesson,
  resolveLesson,
  getLessonWindow,
  getPracticeChoices,
  saveLessonAnswer,
  startLesson,
  type LessonAttempt,
  type ProgressSummary,
} from "@/lib/api/learning";
import { learningLanguageCodes, type LearningLanguage } from "@/lib/languages";
import { reviewDeckKey } from "@/hooks/use-review-deck";
import { errorText, t } from "@/i18n/translate";

export const Route = createFileRoute("/_app/Learn/$lessonId")({
  validateSearch: (search: Record<string, unknown>) => ({
    language_code: learningLanguageCodes.includes(search.language_code as LearningLanguage)
      ? search.language_code as LearningLanguage : "om",
  }),
  component: LessonPage,
});

function LessonPage() {
  const { lessonId } = Route.useParams();
  const { language_code } = Route.useSearch();
  const { getToken, userId } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const savedProgress = useLessonProgress(lessonId);
  const progress = useLearningProgress(language_code);
  const [localAttempt, setLocalAttempt] = useState<LessonAttempt | null>(null);
  const [sessionWordIds, setSessionWordIds] = useState<string[] | null>(null);

  const attempt = localAttempt ?? savedProgress.data ?? null;
  // Keep the completed session mounted while progress refreshes on the results screen.
  const [finishing, setFinishing] = useState<{ ids: string[]; count: number }>();
  const covered = progress.data?.practiced_word_ids_by_lesson[lessonId] ?? [];
  const ids = finishing?.ids ?? (progress.data?.completed_lesson_keys.includes(lessonId) ? [] : covered);
  const count = finishing?.count ?? Math.max(20, attempt?.question_count ?? 0);
  const lesson = useQuery({
    queryKey: ["lesson-window", userId, language_code, lessonId, ids, count],
    queryFn: ({ signal }) => getLessonWindow(lessonId, language_code, ids, count, signal),
    enabled: Boolean(progress.data) && !savedProgress.isPending,
    staleTime: 300_000, retry: false,
  });
  const category = lesson.data?.lesson.category;
  const choiceOptions = useMemo(() => practiceOptions(
    userId, language_code, category,
    (signal) => getPracticeChoices(getToken, language_code, category!, signal),
  ), [userId, language_code, category, getToken]);
  const choices = useQuery({
    ...choiceOptions, enabled: Boolean(category && attempt?.stage === "practice"),
  });
  const warmChoices = Boolean(category && attempt?.stage === "vocabulary");
  useEffect(() => {
    if (warmChoices) void queryClient.prefetchQuery(choiceOptions);
  }, [warmChoices, queryClient, choiceOptions]);

  function cacheAttempt(value: LessonAttempt) {
    setLocalAttempt(value);
    queryClient.setQueryData(
      learningProgressKeys.lesson(userId, lessonId),
      value.status === "in_progress" ? value : null,
    );
  }

  async function start(questionCount: number) {
    if (!lesson.data) return;
    const value = await startLesson(getToken, lessonId, {
      difficulty: lesson.data.lesson.difficulty ?? "beginner",
      category_key: lesson.data.lesson.category,
      category_label: lesson.data.lesson.category,
      difficulty_label: lesson.data.lesson.difficulty,
      question_count: questionCount,
    });
    setSessionWordIds(words.slice(0, value.question_count).map((word) => word.id));
    cacheAttempt(value);
  }

  async function checkpoint(stage: "vocabulary" | "practice", index: number) {
    if (!attempt) throw new Error("Start the lesson before saving progress.");
    const value = await checkpointLesson(getToken, attempt.id, stage, index);
    cacheAttempt(value);
  }

  async function saveAnswer(answer: {
    questionId: string;
    wordId: string;
    selectedWordId: string;
    questionIndex: number;
    questionType?: "multiple_choice" | "matching" | "self_review";
    remembered?: boolean;
  }) {
    if (!attempt) throw new Error("Start the lesson before answering questions.");
    const value = await saveLessonAnswer(getToken, attempt.id, {
      question_id: answer.questionId,
      word_id: answer.wordId,
      selected_word_id: answer.selectedWordId,
      question_index: answer.questionIndex,
      question_type: answer.questionType ?? "multiple_choice",
      remembered: answer.remembered,
    });
    cacheAttempt(value);
    void queryClient.invalidateQueries({ queryKey: ["auth", "dashboard", userId] });
    void queryClient.invalidateQueries({ queryKey: ["auth", "spaced-reviews", userId] });
    void queryClient.invalidateQueries({ queryKey: ["auth", "vocabulary-state", userId] });
    void queryClient.invalidateQueries({ queryKey: reviewDeckKey(userId) });
  }

  async function finish(retryWordId?: string) {
    if (!attempt) throw new Error("No lesson attempt is active.");
    setSessionWordIds(sessionWords.map((word) => word.id));
    setFinishing({ ids, count });
    const value = await resolveLesson(getToken, attempt.id, retryWordId);
    if (value.status === "in_progress") {
      cacheAttempt(value);
      return { saved: true, pending: value.pending_retry_ids, lessonCompleted: false };
    }
    if (value.status !== "completed") throw new Error("The lesson has not been saved as complete.");
    cacheAttempt(value);
    await queryClient.invalidateQueries({
      queryKey: ["auth", "learning-progress", userId ?? "signed-out"],
    });
    await queryClient.invalidateQueries({ queryKey: ["auth", "dashboard", userId] });
    await queryClient.invalidateQueries({ queryKey: ["auth", "spaced-reviews", userId] });
    const refreshed = queryClient.getQueryData<ProgressSummary>(learningProgressKeys.all(userId, language_code));
    return { saved: true, lessonCompleted: refreshed?.completed_lesson_keys.includes(lessonId) ?? false };
  }

  function goBack() {
    void navigate({ to: "/Learn" });
  }

  if ((lesson.isPending && !progress.isError) || savedProgress.isPending || progress.isPending) {
    return <PageState kind="loading" title={t("Preparing your lesson")} />;
  }

  if (lesson.isError || savedProgress.isError || progress.isError) {
    const error = lesson.error ?? savedProgress.error ?? progress.error;
    return <PageState kind="error" title={t("Couldn't load your lesson")} description={errorText(error, "Something went wrong while loading the lesson.")} actionLabel={t("Try again")} onAction={() => { void lesson.refetch(); void savedProgress.refetch(); void progress.refetch(); }} />;
  }

  if (attempt?.stage === "practice" && choices.isPending) {
    return <PageState kind="loading" title={t("Preparing your practice")} />;
  }
  if (attempt?.stage === "practice" && choices.isError) {
    return <PageState kind="error" title={t("Couldn't load practice choices")} description={errorText(choices.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => { void choices.refetch(); }} />;
  }

  if (!lesson.data || lesson.data.words.length === 0) {
    return <PageState kind="empty" title={t("No words available yet")} description={t("This lesson doesn't have any approved vocabulary words yet.")} actionLabel={t("Back to learning")} onAction={goBack} />;
  }

  const practicedIds = new Set(progress.data?.practiced_word_ids_by_lesson[lessonId] ?? []);
  const currentIds = new Set(attempt?.answers.map((answer) => answer.question_id) ?? []);
  const remainingWords = lesson.data.words.filter((word) => !practicedIds.has(word.id) || currentIds.has(word.id));
  // A fully finished lesson can still be replayed. Active sessions retain their words.
  const availableWords = sessionWordIds
    ? sessionWordIds.flatMap((id) => lesson.data.words.filter((word) => word.id === id))
    : progress.data?.completed_lesson_keys.includes(lessonId) || remainingWords.length === 0
      ? lesson.data.words
      : remainingWords;
  const words: FlashcardWord[] = availableWords.map((item) => {
    const english = item.translations.find((translation) => translation.language_code === "en");
    const amharic = item.translations.find((translation) => translation.language_code === "am");
    return {
      id: item.id,
      word: item.text,
      transliteration: item.transliteration,
      meaning: item.meaning ?? english?.meaning ?? item.translations[0]?.meaning ?? t("Meaning not available yet"),
      amharic: amharic?.meaning ?? null,
      example: english?.context_note ?? null,
      audioUrl: item.audio?.available ? item.audio.url ?? null : null,
    };
  });
  const questionCount = attempt?.question_count ?? Math.min(10, words.length);
  const sessionWords = words.slice(0, questionCount);

  if (attempt?.stage === "practice") {
    return (
      <LessonQuiz
        key={attempt.id}
        words={sessionWords}
        choiceWords={choices.data?.words}
        languageCode={language_code === "am" || language_code === "ti" ? language_code : "om"}
        category={lesson.data.lesson.category}
        initialQuestionIndex={attempt.question_index}
        initialAnswers={Object.fromEntries(
          attempt.answers.map((answer) => [answer.question_id, answer.is_correct]),
        )}
        onBack={goBack}
        remainingWordCount={Math.max(0, lesson.data.lesson.word_count - practicedIds.size)}
        lessonWordCount={lesson.data.lesson.word_count}
        onContinue={() => {
          setFinishing(undefined);
          setLocalAttempt(null);
          setSessionWordIds(null);
        }}
        onAnswer={saveAnswer}
        onFinish={({ retryWordId }) => finish(retryWordId)}
      />
    );
  }

  return (
    <div className="w-full min-w-0">
      <FlashcardSession
        key={`${lessonId}-${language_code}-${attempt?.id ?? "new"}`}
        category={lesson.data.lesson.category}
        words={words}
        availableCount={Math.max(words.length, lesson.data.lesson.word_count - practicedIds.size)}
        initialWordLimit={questionCount}
        resumeActive={Boolean(attempt)}
        resumeFromIndex={attempt?.question_index ?? 0}
        onBack={goBack}
        onStart={start}
        onProgress={(index) => checkpoint("vocabulary", index)}
        onComplete={async () => checkpoint("practice", 0)}
      />
    </div>
  );
}
