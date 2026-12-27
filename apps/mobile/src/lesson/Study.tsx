import { useNetworkState } from "expo-network";
import { preload, clearPreloadedSource } from "expo-audio";
import { createClipBuffer, wifiAvailable } from "./lesson-preload";
import { practiceOptions } from "@/lib/practice-cache";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useWindowDimensions, View } from "react-native";
import {
  checkpointLesson, resolveLesson, getLessonAttempt, getLessonWindow, getPracticeChoices, getProgress,
  saveLessonAnswer, startLesson, type LessonAnswerInput, type LessonAttempt, type LessonWordsResponse,
} from "@/lib/api/learning";
import { completeReview, getReviews, getSpacedReviews, saveReviewAnswer, startReview, type ReviewSession } from "@/lib/api/reviews";
import { topicName, type Course } from "../home/LearnerScreens";
import type { LearningLanguage } from "@/lib/languages";
import { companionRoleFor, type CharacterRole } from "@/lib/character-cast";
import { choiceOptions, listeningIndices, matchingIndices, shuffleExercise } from "../../../web/src/components/learn-ui/lesson/exercise-plan";
import { sentenceUnlockedBy } from "../../../web/src/components/learn-ui/lesson/sentence-plan";
import { createAnswerSaveQueue, type SaveQueueState } from "./answer-save-queue";
import { getSentenceExercises, submitSentenceAnswer, type SentenceAnswerResult, type SentenceExercise } from "@/lib/api/sentences";
import { availableLessonWords, firstUnansweredWord, lessonAnswerFeedback, mayFinishLesson } from "./lesson-session-state";
import { StudyResults, MeaningPrompt, StudyHeader, LessonFlashcard, LessonMilestone, LessonSetup, ListeningCard, Meanings, type LessonCardWord } from "./LessonViews";
import { MatchingRound } from "./MatchingRound";
import { SentenceRound } from "./SentenceRound";
import { TeacherFeedback } from "./TeacherFeedback";
import type { EncouragementEvent } from "../../../web/src/components/learn-ui/lesson/encouragement";
import { useFeedback } from "../shared/feedback";
import { answerRetry, hasPassed, retryFinished, startRetryRound } from "@/lib/pass-mark";
import { ReviewHeader, ReviewOverview } from "../review/ReviewOverview";
import { flashcardsQuery } from "../review/Flashcards";
import { Button, Card, Copy, grow, Icon, Label, Loading, Press, Problem, row, usePalette, WordText } from "../ui";
import { resultCopy, topicText, wordCount } from "../i18n/labels";
import { errorText, t, tn } from "../i18n/translate";

type Choice = { id: string; meaning: string; amharic: string | null };
type Feedback = { event: EncouragementEvent; word: string; meaning: string; amharic: string | null };

function choicesFor(target: Choice, pool: Choice[]) {
  const used = new Set([target.meaning.toLowerCase()]);
  const choices = [target];
  for (const word of pool) {
    if (word.id === target.id) continue;
    const meaning = word.meaning.toLowerCase();
    if (used.has(meaning)) continue;
    used.add(meaning);
    choices.push(word);
    if (choices.length === 4) break;
  }
  return choices.sort((a, b) => a.id.localeCompare(b.id));
}

function Status({ feedback, companion, role }: { feedback: Feedback; companion?: LearningLanguage; role?: CharacterRole }) {
  return <TeacherFeedback event={feedback.event} companion={companion} role={role}>
    <Label size={14}>{feedback.meaning} — <Label size={14} strong>{feedback.word}</Label></Label>
    <WordText size={14} regular>{feedback.amharic ?? t("Amharic translation unavailable")}</WordText>
  </TeacherFeedback>;
}

function Choices({ options, pending, choose, mode = "word", answered = false, correctId, selectedId }: {
  options: (Choice & { text?: string })[]; pending: boolean; choose: (option: Choice) => void;
  mode?: "word" | "meaning"; answered?: boolean; correctId?: string; selectedId?: string;
}) {
  const color = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 700 && fontScale <= 1.25;
  return <View accessibilityLabel={mode === "meaning" ? t("Choose the meaning you heard") : t("Choose the matching word")}
    style={wide ? { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 } : { gap: 10 }}>
    {options.map((option, index) => {
      const correct = answered && option.id === correctId;
      const wrong = answered && option.id === selectedId && !correct;
      const tone = correct ? color.success : wrong ? color.error : color.ink;
      const label = mode === "meaning" ? `${option.meaning}, ${option.amharic ?? t("Amharic translation unavailable")}` : option.text ?? option.id;
      return <Press key={option.id} onPress={() => choose(option)} disabled={pending} dimDisabled={!answered}
        label={correct ? t("{label}, correct answer", { label }) : wrong ? t("{label}, incorrect answer", { label }) : label}
        style={[row, { width: wide ? "49%" : "100%", minHeight: mode === "meaning" ? 68 : 62, gap: 14, borderWidth: correct || wrong ? 2 : 1,
          borderColor: correct || wrong ? tone : color.line, borderRadius: 16,
          backgroundColor: correct ? color.dark ? "#23382a" : "#eaf3ec" : wrong ? color.errorBg : color.panel, paddingHorizontal: correct || wrong ? 13 : 14, paddingVertical: correct || wrong ? 10 : 11 }]}>
        <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center",
          backgroundColor: correct || wrong ? tone : color.tint, borderWidth: 1, borderColor: correct || wrong ? tone : color.line }}>
          <Label strong size={12} style={{ color: correct || wrong ? color.panel : color.muted }}>{String.fromCharCode(65 + index)}</Label>
        </View>
        <View style={grow}>{mode === "meaning" ? <><Label strong size={16} style={{ color: tone }}>{option.meaning}</Label>
          <WordText size={14} regular selectable={false} style={{ color: correct || wrong ? tone : color.muted }}>{option.amharic ?? t("Amharic translation unavailable")}</WordText></> :
          <WordText size={17} selectable={false} style={{ color: tone }}>{option.text ?? option.id}</WordText>}</View>
        {(correct || wrong) && <Icon name={correct ? "check" : "close"} size={20} tint={tone} />}
      </Press>;
    })}
  </View>;
}

export function toLessonCard(word: LessonWordsResponse["words"][number]): LessonCardWord {
  const english = word.translations.find((item) => item.language_code === "en");
  return {
    id: word.id, word: word.text, transliteration: word.transliteration ?? null,
    meaning: english?.meaning ?? word.meaning ?? t("Translation unavailable"),
    amharic: word.translations.find((item) => item.language_code === "am")?.meaning ?? null,
    example: english?.context_note ?? null, audioUrl: word.audio?.available ? word.audio.url ?? null : null,
  };
}

const bufferClip = createClipBuffer(preload, clearPreloadedSource);

export function Lesson({ token, language, lessonId, back, onStepChange }: Course & { lessonId: string; back: () => void; onStepChange: () => void }) {
  const client = useQueryClient();
  const key = ["attempt", lessonId];
  const progress = useQuery({ queryKey: ["progress", language], queryFn: ({ signal }) => getProgress(token, language, signal) });
  const attemptQuery = useQuery({ queryKey: key, queryFn: ({ signal }) => getLessonAttempt(token, lessonId, signal) });
  const attempt = attemptQuery.data?.status === "in_progress" ? attemptQuery.data : undefined;
  // Keep the completed session mounted while progress refreshes on the results screen.
  const [finishing, setFinishing] = useState<{ ids: string[]; count: number }>();
  const covered = progress.data?.practiced_word_ids_by_lesson[lessonId] ?? [];
  const ids = finishing?.ids ?? (progress.data?.completed_lesson_keys.includes(lessonId) ? [] : covered);
  const count = finishing?.count ?? Math.max(20, attempt?.question_count ?? 0);
  const lesson = useQuery({
    queryKey: ["lesson-window", language, lessonId, ids, count],
    queryFn: ({ signal }) => getLessonWindow(lessonId, language, ids, count, signal),
    enabled: Boolean(progress.data) && !attemptQuery.isPending,
    staleTime: 300_000, retry: false,
  });
  const category = lesson.data?.lesson.category;
  const wifi = wifiAvailable(useNetworkState());
  // The mobile query client is scoped to the signed-in account.
  const practiceQuery = useMemo(() => practiceOptions(
    null, language, category,
    (signal) => getPracticeChoices(token, language, category!, signal),
  ), [language, category, token]);
  const choices = useQuery({
    ...practiceQuery, enabled: Boolean(category && attempt?.stage === "practice"),
  });
  const warmChoices = wifi && Boolean(category && attempt?.stage === "vocabulary");
  useEffect(() => {
    if (warmChoices) void client.prefetchQuery(practiceQuery);
  }, [warmChoices, client, practiceQuery]);

  if ((lesson.isPending && !progress.isError) || progress.isPending || attemptQuery.isPending) return <Loading label={t("Preparing your lesson")} />;
  const error = lesson.error ?? progress.error ?? attemptQuery.error;
  if (error) return <Problem error={error} retry={() => { void Promise.all([lesson.refetch(), progress.refetch(), attemptQuery.refetch()]); }} />;
  const data = lesson.data;
  if (!data?.words.length || !progress.data) return <LessonMilestone title={t("No words available yet")} detail={t("This lesson doesn’t have any approved vocabulary words yet.")}>
    <Button title={t("Back to learning")} onPress={back} />
  </LessonMilestone>;
  const practiced = new Set(progress.data.practiced_word_ids_by_lesson[lessonId] ?? []);
  const topic = topicName(data.lesson.category);
  const title = topicText(topic);

  return <LessonSession language={language} title={title}
    warmAudio={wifi} totalWords={data.lesson.word_count} words={data.words.map(toLessonCard)} practiced={practiced} attempt={attempt} choiceWords={choices.data?.words}
    choicesLoading={attempt?.stage === "practice" && choices.isPending} choicesError={choices.error}
    retryChoices={() => void choices.refetch()} back={back} onStepChange={onStepChange}
    onStart={(count) => startLesson(token, lessonId, {
      difficulty: data.lesson.difficulty ?? "beginner", category_key: data.lesson.category, category_label: topic, question_count: count,
    })}
    onCheckpoint={(id, stage, index) => checkpointLesson(token, id, stage, index)}
    onAnswer={(id, answer) => saveLessonAnswer(token, id, answer)}
    onFinish={async (id, retryWordId) => {
      setFinishing({ ids, count });
      try { return await resolveLesson(token, id, retryWordId); }
      catch (error) { setFinishing(undefined); throw error; }
    }}
    onContinueLesson={async () => { await progress.refetch({ throwOnError: true }); setFinishing(undefined); }}
    getSentences={async () => (await client.fetchQuery({
      queryKey: ["lesson-sentences", language],
      queryFn: ({ signal }) => getSentenceExercises(token, language, signal),
      staleTime: 0, retry: false,
    })).exercises}
    submitSentence={(id, order) => submitSentenceAnswer(token, id, order)}
    onUpdate={(result) => {
      client.setQueryData(key, result.status === "completed" ? null : result);
      if (result.stage === "practice") {
        void client.invalidateQueries({ queryKey: ["dashboard", language] });
        void client.invalidateQueries({ queryKey: ["reviews", language] });
        void client.invalidateQueries({ queryKey: ["spaced", language] });
        void client.invalidateQueries({ queryKey: ["vocabulary", language] });
        void client.invalidateQueries({ queryKey: ["flashcards", language] });
      }
      if (result.status === "completed") void client.invalidateQueries({ queryKey: ["progress", language] });
    }} />;
}

type LessonSessionProps = {
  language: LearningLanguage; title: string; words: LessonCardWord[];
  warmAudio?: boolean; totalWords?: number; practiced: ReadonlySet<string>; attempt?: LessonAttempt; choiceWords?: LessonCardWord[];
  choicesLoading?: boolean; choicesError?: Error | null; retryChoices?: () => void; preview?: boolean;
  back: () => void; onStepChange: () => void;
  onStart: (count: number) => Promise<LessonAttempt>;
  onCheckpoint: (id: string, stage: LessonAttempt["stage"], index: number) => Promise<LessonAttempt>;
  onAnswer: (id: string, answer: LessonAnswerInput) => Promise<LessonAttempt>;
  onFinish: (id: string, retryWordId?: string) => Promise<LessonAttempt & { pending_retry_ids?: string[] }>;
  onContinueLesson: () => Promise<void>;
  getSentences: () => Promise<SentenceExercise[]>;
  submitSentence: (id: string, order: string[]) => Promise<SentenceAnswerResult>;
  onUpdate: (result: LessonAttempt) => void;
};

export function LessonSession({ language, title, words, warmAudio, totalWords = words.length, practiced, attempt, choiceWords = [],
  choicesLoading, choicesError, retryChoices, preview, back, onStepChange, onStart, onCheckpoint,
  onAnswer, onFinish, onContinueLesson, getSentences, submitSentence, onUpdate }: LessonSessionProps) {
  const color = usePalette();
  const playFeedback = useFeedback();
  const available = availableLessonWords(words, practiced, attempt);
  const [wordLimit, setWordLimit] = useState(10);
  const [reserved, setReserved] = useState<{ id: string; words: LessonCardWord[] }>();
  const [cardIndex, setCardIndex] = useState<number>();
  const [direction, setDirection] = useState(0);
  const [heldIndex, setHeldIndex] = useState<number>();
  const [selectedId, setSelectedId] = useState<string>();
  const [feedback, setFeedback] = useState<Feedback>();
  const [matchingStarted, setMatchingStarted] = useState(false);
  const [readInstead, setReadInstead] = useState<string>();
  const [revealed, setRevealed] = useState<string>();
  const [nextSentence, setNextSentence] = useState<SentenceExercise>();
  const [showSentence, setShowSentence] = useState(false);
  const [sentences, setSentences] = useState<SentenceExercise[]>();
  const [local, setLocal] = useState<{ id: string; answers: LessonAttempt["answers"] }>();
  const [saveState, setSaveState] = useState<SaveQueueState>({ pending: 0, failed: 0, error: null });
  const queue = useRef<ReturnType<typeof createAnswerSaveQueue>>(undefined);
  queue.current ??= createAnswerSaveQueue({ onChange: setSaveState });
  const [finished, setFinished] = useState<{ attempt: LessonAttempt; words: LessonCardWord[]; remaining: number; pendingIds?: string[] }>();
  const [continuing, setContinuing] = useState(false);
  const [continueError, setContinueError] = useState<Error>();
  const [retrying, setRetrying] = useState(false);
  const [retryCleared, setRetryCleared] = useState(false);
  const shownSentences = useRef(new Set<string>());
  const save = useMutation({ mutationFn: (action: () => Promise<LessonAttempt>) => action(), onSuccess: onUpdate });
  const size = Math.min(wordLimit, available.length);
  const session = reserved && reserved.id === attempt?.id ? reserved.words : available.slice(0, attempt?.question_count ?? size);
  const nextClip = warmAudio && attempt?.stage === "vocabulary"
    ? session[(cardIndex ?? attempt.question_index) + 1]?.audioUrl : null;
  useEffect(() => {
    if (nextClip) return bufferClip(nextClip);
  }, [nextClip]);
  const companionRole = companionRoleFor(language, session.map((word) => word.id));
  const pending = save.isPending;
  // Answers show at once and are saved in order behind the scenes, as on the web.
  const localAnswers = local && local.id === attempt?.id ? local.answers : [];
  const answers = attempt ? [...attempt.answers, ...localAnswers.filter((item) => !attempt.answers.some((saved) => saved.question_id === item.question_id))] : [];
  const record = (questionId: string, isCorrect: boolean) => {
    if (!attempt) return [];
    const next = [...localAnswers.filter((item) => item.question_id !== questionId), { question_id: questionId, is_correct: isCorrect }];
    setLocal({ id: attempt.id, answers: next });
    return [...answers.filter((item) => item.question_id !== questionId), { question_id: questionId, is_correct: isCorrect }];
  };
  const inBackground = (task: () => Promise<LessonAttempt>, apply = true) =>
    queue.current!.enqueue(async () => { const result = await task(); if (apply) onUpdate(result); });
  const practiceStage = attempt?.stage === "practice";
  // Loaded once when practice starts, so a correct answer can offer a sentence without waiting.
  const sentencesRequested = useRef(false);
  useEffect(() => {
    if (!practiceStage || sentencesRequested.current) return;
    sentencesRequested.current = true;
    void getSentences().then(setSentences).catch(() => setSentences([]));
  }, [practiceStage, getSentences]);
  const saveNotice = saveState.failed > 0 ? <Card style={{ backgroundColor: color.errorBg, gap: 8 }}>
    <Label size={13} style={{ color: color.error }}>{tn(saveState.failed, "An answer hasn’t been saved yet.", "{count} answers haven’t been saved yet.")} {saveState.error ? errorText(new Error(saveState.error), "Unable to save your answer.") : ""}</Label>
    <Button title={t("Try again")} kind="quiet" onPress={() => queue.current!.retryFailed()} />
  </Card> : null;

  function clearQuestion() {
    setHeldIndex(undefined); setSelectedId(undefined); setFeedback(undefined); setReadInstead(undefined);
    setRevealed(undefined); setShowSentence(false); setNextSentence(undefined);
    onStepChange();
  }

  if (finished) {
    const result = finished.attempt;
    const missed = finished.words.filter((word) => result.answers.some((answer) => answer.question_id === word.id && !answer.is_correct));
    const outstanding = finished.pendingIds?.length ? missed.filter(word => finished.pendingIds?.includes(word.id)) : missed;
    const passed = hasPassed(result.correct_count, result.question_count);
    const mayContinue = passed || retryCleared;
    const complete = mayContinue && !finished.remaining && !preview;
    const copy = resultCopy(result.correct_count, result.question_count, mayContinue ? 0 : outstanding.length, retryCleared, complete);
    const retryLabel = wordCount(outstanding.length);
    if (retrying) return <RetryRound words={outstanding} pool={[...finished.words, ...choiceWords]} title={title}
      onSave={passed || preview ? undefined : async wordId => {
        const updated = await onFinish(result.id, wordId);
        if (updated.status === "completed") onUpdate(updated);
        setFinished({ ...finished, attempt: updated, pendingIds: updated.pending_retry_ids });
        return updated.status === "completed";
      }}
      onDone={() => { setRetrying(false); setRetryCleared(true); void playFeedback("complete"); onStepChange(); }}
      playFeedback={playFeedback} onStepChange={onStepChange} />;
    return <StudyResults topic={title} title={copy.title}
      correct={result.correct_count} total={result.question_count} missed={retryCleared ? missed : outstanding} showMissed={!retryCleared}
      detail={copy.detail} coverage={{ total: totalWords, covered: mayContinue ? totalWords - finished.remaining : practiced.size, pending: !mayContinue }}
      missedTitle={passed ? undefined : t("PRACTISE THESE WORDS")} missedNote={null}>
      {continueError && <Problem error={continueError} />}
      {!mayContinue && <Button title={t("Retry {retryLabel}", { retryLabel })} kind="gold" style={{ minHeight: 52, borderRadius: 15 }} icon="arrow"
        onPress={() => { setRetrying(true); onStepChange(); }} />}
      {mayContinue && finished.remaining > 0 && <Button title={t("Continue lesson ({remaining} left)", { remaining: finished.remaining })} kind="gold" style={{ minHeight: 52, borderRadius: 15 }} icon="arrow" busy={continuing}
        onPress={() => {
          setContinuing(true); setContinueError(undefined);
          void onContinueLesson().then(() => {
            setFinished(undefined); setReserved(undefined); setCardIndex(undefined); setMatchingStarted(false);
            setRetrying(false); setRetryCleared(false);
            shownSentences.current.clear(); clearQuestion();
          }).catch((error) => setContinueError(error instanceof Error ? error : new Error("Couldn’t load the remaining words.")))
            .finally(() => setContinuing(false));
        }} />}
      {passed && !retryCleared && missed.length > 0 && <Button title={t("Retry {retryLabel}", { retryLabel })} kind="quiet" style={{ minHeight: 48, borderRadius: 15 }}
        disabled={continuing} onPress={() => { setRetrying(true); onStepChange(); }} />}
      <Button title={mayContinue ? t("Back to learning") : t("Save and exit")} primary={mayContinue && !finished.remaining} kind={mayContinue && !finished.remaining ? undefined : "quiet"}
        style={{ minHeight: 52, borderRadius: 15 }} onPress={back} disabled={continuing} />
    </StudyResults>;
  }

  if (!available.length) return <LessonMilestone title={t("No words available yet")} detail={t("Try another lesson.")}><Button title={t("Back to learning")} onPress={back} /></LessonMilestone>;
  if (!attempt) return <>
    <LessonSetup title={title} language={language} available={Math.max(available.length, totalWords - practiced.size)} size={size} onSize={setWordLimit} pending={pending}
      onStart={() => save.mutate(() => onStart(size), { onSuccess: (result) => {
        setReserved({ id: result.id, words: available.slice(0, result.question_count) });
        setCardIndex(undefined); onStepChange();
      } })} />
    {save.error && <Problem error={save.error} />}
  </>;
  if (session.length !== attempt.question_count) return <LessonMilestone title={t("This session’s words are unavailable")} detail={t("Return to Learn and try opening the lesson again.")}>
    <Button title={t("Back to learning")} onPress={back} />
  </LessonMilestone>;

  if (attempt.stage === "vocabulary") {
    const index = cardIndex ?? attempt.question_index;
    // Cards move at once; the checkpoint is saved in the background.
    const move = (stage: LessonAttempt["stage"], nextIndex: number) => {
      if (pending) return;
      const destination = stage === "vocabulary" ? nextIndex : 0;
      setDirection(nextIndex < index ? -1 : 1);
      if (stage === "practice") {
        onUpdate({ ...attempt, stage: "practice", question_index: 0 });
        setCardIndex(undefined);
        inBackground(() => onCheckpoint(attempt.id, "practice", 0));
        onStepChange();
        return;
      }
      setCardIndex(destination);
      inBackground(() => onCheckpoint(attempt.id, "vocabulary", destination), false);
      if (destination === session.length) onStepChange();
    };
    if (index >= session.length) return <LessonMilestone complete words={session} title={t("Ready to practise?")}
      detail={tn(session.length, "You met {count} word in {title}. Now let’s see what stays with you.", "You met {count} words in {title}. Now let’s see what stays with you.", { title })}>
      <Button title={t("Start practice")} kind="gold" style={{ minHeight: 54, borderRadius: 16 }} icon="arrow" busy={pending} onPress={() => move("practice", 0)} />
      <Button title={t("Review the cards again")} kind="quiet" style={{ minHeight: 48 }} disabled={pending} onPress={() => { setCardIndex(0); setDirection(0); onStepChange(); }} />
      {saveNotice}
    </LessonMilestone>;
    return <>
      <LessonFlashcard word={session[index]} index={index} total={session.length} title={title} direction={direction} pending={pending}
        previous={index > 0 && !pending ? () => { setDirection(-1); setCardIndex(index - 1); } : undefined}
        next={pending ? undefined : () => move("vocabulary", index + 1)} />
      {saveNotice}
    </>;
  }

  const nextUnanswered = firstUnansweredWord(session, answers);
  const index = heldIndex ?? nextUnanswered;
  const target = session[index];
  const round = matchingIndices(session, "practice");
  const inRound = round.includes(index) || matchingStarted;
  const done = mayFinishLesson(session, { question_count: attempt.question_count, answers });
  const buttonLabel = done ? t("See my results") : t("Next question");
  function finish() {
    if (!done || pending) return;
    save.mutate(async () => {
      // Every answer must be stored before the lesson can be completed.
      await queue.current!.flush();
      const result = await onFinish(attempt!.id);
      if (result.status !== "completed" && !result.pending_retry_ids?.length) throw new Error(t("Unable to load your results."));
      return result;
    }, { onSuccess: (result) => {
      const completedIds = new Set([...practiced, ...result.answers.map((answer) => answer.question_id)]);
      const pendingIds = "pending_retry_ids" in result ? result.pending_retry_ids as string[] : undefined;
      setFinished({ attempt: result, words: session, pendingIds, remaining: Math.max(0, totalWords - completedIds.size) });
      if (result.status === "completed") void playFeedback("complete");
      onStepChange();
    } });
  }

  if (showSentence && nextSentence) return <SentenceRound key={nextSentence.id} language={language} role={companionRole} exercise={nextSentence}
    onSubmit={(order) => submitSentence(nextSentence.id, order)} onContinue={clearQuestion} />;
  if (inRound) {
    const roundWords = round.map((position) => session[position]);
    const initialAnswers = Object.fromEntries(answers.filter((answer) => roundWords.some((item) => item.id === answer.question_id)).map((answer) => [answer.question_id, answer.is_correct]));
    return <>
      <StudyHeader title={t("Match the pairs")} detail={title} value={answers.length} total={session.length} />
      <MatchingRound key={attempt.id + round.join("|")} words={roundWords.map((item) => ({ ...item, text: item.word }))}
        initialAnswers={initialAnswers} onAnswer={async (wordId, selectedWordId) => {
          setMatchingStarted(true);
          record(wordId, wordId === selectedWordId);
          inBackground(() => onAnswer(attempt.id, {
            question_id: wordId, word_id: wordId, selected_word_id: selectedWordId,
            question_index: session.findIndex((item) => item.id === wordId), question_type: "matching",
          }));
        }}
        completing={pending} continueLabel={done ? buttonLabel : undefined}
        onComplete={() => { if (done) finish(); else { setMatchingStarted(false); onStepChange(); } }} />
      {done && save.error && <Problem error={save.error} />}
      {saveNotice}
    </>;
  }
  if (!target) return <>
    <StudyHeader title={t("Practise")} detail={title} value={session.length} total={session.length} />
    {save.error && <Problem error={save.error} />}
    <Button title={t("See my results")} kind="gold" icon="arrow" busy={pending} disabled={!done} onPress={finish} />
  </>;

  const options = choiceOptions(target, session, choiceWords);
  if (options.length < 4 && choicesLoading) return <Loading label={t("Preparing your practice")} />;
  const listening = listeningIndices(session, "practice").includes(index) && readInstead !== target.id;
  const recall = options.length < 2;
  const answered = answers.some((answer) => answer.question_id === target.id);

  function answer(selected: string, remembered?: boolean) {
    if (!target || !attempt || pending || answered) return;
    // Show the result right away; the server still scores and saves the answer.
    const correct = remembered ?? selected === target.id;
    const nextAnswers = record(target.id, correct);
    inBackground(() => onAnswer(attempt.id, {
      question_id: target.id, word_id: target.id, selected_word_id: selected, question_index: index,
      question_type: remembered === undefined ? "multiple_choice" : "self_review", remembered,
    }));
    const event = lessonAnswerFeedback(target.id, nextAnswers);
    setHeldIndex(index); setSelectedId(selected);
    if (event) setFeedback({ event, word: target.word, meaning: target.meaning, amharic: target.amharic });
    void playFeedback(correct ? "correct" : "retry");
    onStepChange();
    if (!correct || !sentences) return;
    const learned = new Set(session.filter((word) => nextAnswers.some((item) => item.question_id === word.id && item.is_correct)).map((word) => word.word));
    const eligible = sentenceUnlockedBy(sentences, target.id, learned, shownSentences.current);
    if (eligible) { shownSentences.current.add(eligible.id); setNextSentence(eligible); }
  }

  return <>
    <StudyHeader title={recall ? t("Recall this word") : listening ? t("Listening challenge") : t("Find the matching word")} detail={title}
      value={index + 1} total={session.length} />
    {feedback ? <Status feedback={feedback} companion={listening ? language : undefined} role={companionRole} /> : recall ? <Card style={{ backgroundColor: color.tint, borderRadius: 20, padding: 20 }}>
      <Copy>{t("Think of the word for this meaning before you reveal it.")}</Copy><Meanings {...target} />
      {(revealed === target.id || answered) && <WordText size={25}>{target.word}</WordText>}
    </Card> : listening && target.audioUrl ?
      <ListeningCard key={target.id} audioUrl={target.audioUrl} language={language} role={companionRole} saving={pending} onRead={() => setReadInstead(target.id)} />
      : <MeaningPrompt {...target} />}
    {recall ? !answered && (revealed === target.id ?
      <View style={[row, { flexWrap: "wrap" }]}>
        <Button title={t("Need another look")} onPress={() => answer(target.id, false)} disabled={pending} />
        <Button title={t("I remembered")} kind="gold" onPress={() => answer(target.id, true)} disabled={pending} />
      </View> : <Button title={t("Reveal word")} kind="gold" onPress={() => setRevealed(target.id)} />) :
      <Choices options={options.map((word) => ({ ...word, text: word.word }))} mode={listening ? "meaning" : "word"}
        pending={pending || answered} answered={answered} correctId={target.id} selectedId={selectedId} choose={(option) => answer(option.id)} />}
    {save.error && <Problem error={save.error} />}
    {saveNotice}
    {recall && !answered && choicesError && <Button title={t("Retry loading answer choices")} kind="quiet" onPress={() => retryChoices?.()} />}
    {(!recall || answered) && <Button disabled={!answered} style={{ minHeight: 52, borderRadius: 15 }}
      title={nextSentence ? t("Continue to sentence") : buttonLabel}
      kind="gold" icon="arrow" busy={pending} onPress={() => {
        if (nextSentence) { setShowSentence(true); onStepChange(); return; }
        if (done) finish();
        else clearQuestion();
      }} />}
  </>;
}

/** Practice-only retry of missed words: a wrong answer comes back at the end, only required successes are checkpointed. */
function RetryRound({ words, pool, title, onSave, onDone, playFeedback, onStepChange }: {
  onSave?: (wordId: string) => Promise<boolean>;
  words: LessonCardWord[]; pool: LessonCardWord[]; title: string; onDone: () => void;
  playFeedback: (kind: "correct" | "retry" | "complete") => Promise<void> | void; onStepChange: () => void;
}) {
  const [roundWords] = useState(words);
  const total = roundWords.length;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(() => startRetryRound(words.map((word) => word.id)));
  const [selectedId, setSelectedId] = useState<string>();
  const target = roundWords.find((word) => word.id === round.queue[0]);
  const options = useMemo(() => target ? shuffleExercise(choiceOptions(target, words, pool), `${target.id}-retry-${round.turn}`) : [],
    [target, words, pool, round.turn]);
  if (!target) return null;
  const answered = selectedId !== undefined;
  const correct = selectedId === target.id;
  const feedback: Feedback | undefined = answered ? {
    event: { id: `${target.id}-${round.turn}`, outcome: correct ? "correct" : "incorrect", turn: round.turn },
    word: target.word, meaning: target.meaning, amharic: target.amharic,
  } : undefined;
  // Same layout as a normal practice question, so retrying feels like practice.
  return <>
    <StudyHeader title={t("Find the matching word")} detail={title} value={round.cleared.length + (answered && correct ? 1 : 0)} total={total} />
    {feedback ? <Status feedback={feedback} /> : <MeaningPrompt {...target} />}
    <Choices options={options.map((word) => ({ ...word, text: word.word }))} pending={answered} answered={answered}
      correctId={target.id} selectedId={selectedId} choose={(option) => {
        if (answered) return;
        setSelectedId(option.id);
        void playFeedback(option.id === target.id ? "correct" : "retry");
        onStepChange();
      }} />
    {failed && <Label>{t("Couldn’t save. Please try again.")}</Label>}
    <Button busy={saving} disabled={!answered || saving} style={{ minHeight: 52, borderRadius: 15 }} title={round.queue.length === 1 && correct ? t("See my results") : t("Next question")} kind="gold" icon="arrow"
      onPress={async () => {
        if (saving) return;
        if (correct && onSave) {
          setSaving(true);
          setFailed(false);
          try {
            if (await onSave(target.id)) { onDone(); return; }
          } catch {
            setFailed(true);
            return;
          } finally {
            setSaving(false);
          }
        }
        const next = answerRetry(round, correct);
        setSelectedId(undefined);
        if (retryFinished(next)) { onDone(); return; }
        setRound(next);
        onStepChange();
      }} />
  </>;
}

export function Review({ token, language, goLearn, goDictionary, goFlashcards, onStepChange, startImmediately = false, onAutoStartHandled }: Course & {
  goLearn: () => void; goDictionary: () => void; goFlashcards: () => void; onStepChange: () => void;
  startImmediately?: boolean; onAutoStartHandled: () => void;
}) {
  const client = useQueryClient();
  const overview = useQuery({ queryKey: ["reviews", language], queryFn: ({ signal }) => getReviews(token, language, signal) });
  const spaced = useQuery({ queryKey: ["spaced", language], queryFn: ({ signal }) => getSpacedReviews(token, language, signal) });
  // Fetched ahead, so the flashcards open without a spinner.
  useEffect(() => { void client.prefetchInfiniteQuery(flashcardsQuery(token, language)); }, [client, token, language]);
  const [session, setSession] = useState<{ mode: "manual" | "spaced"; value: ReviewSession }>();
  const autoStartAttempted = useRef(false);
  const begin = useMutation({
    mutationFn: (mode: "manual" | "spaced") => startReview(token, mode, language),
    onSuccess: (value, mode) => {
      setSession({ mode, value });
      onStepChange();
    },
  });

  useEffect(() => {
    if (!startImmediately) {
      autoStartAttempted.current = false;
      return;
    }
    if (overview.isPending || overview.isFetching || autoStartAttempted.current) return;
    autoStartAttempted.current = true;
    onAutoStartHandled();
    if (overview.data?.active_session || overview.data?.queue.length) begin.mutate("manual");
  }, [startImmediately, overview.isPending, overview.isFetching, overview.data, onAutoStartHandled, begin.mutate]);

  if (session) {
    const { mode, value } = session;
    return <ReviewPractice language={language} key={value.id} active={value} isQuiz={mode === "spaced"}
      onStepChange={onStepChange}
      onBack={() => {
        setSession(undefined);
        onStepChange();
        void overview.refetch();
        void spaced.refetch();
      }}
      onAnswer={(wordId, selectedWordId) => saveReviewAnswer(token, value.id, wordId, selectedWordId)}
      onFinish={async () => {
        const completed = await completeReview(token, value.id);
        if (completed.status !== "completed") throw new Error("The review has not been saved as complete.");
        return completed;
      }}
      onUpdate={(value) => {
        setSession({ mode, value });
        if (mode === "spaced") {
          client.setQueryData<NonNullable<typeof spaced.data>>(["spaced", language], (data) => data && {
            ...data, active_session: value.status === "in_progress" ? value : null,
          });
        } else {
          client.setQueryData<NonNullable<typeof overview.data>>(["reviews", language], (data) => data && {
            ...data, active_session: value.status === "in_progress" ? value : null,
          });
        }
        if (value.status === "completed") {
          void client.invalidateQueries({ queryKey: ["reviews", language] });
          void client.invalidateQueries({ queryKey: ["spaced", language] });
        }
        void client.invalidateQueries({ queryKey: ["dashboard", language] });
        void client.invalidateQueries({ queryKey: ["vocabulary", language] });
        void client.invalidateQueries({ queryKey: ["flashcards", language] });
      }} />;
  }

  if (overview.isPending) return <><ReviewHeader /><Loading label={t("Loading your review words")} /></>;
  if (overview.isError) return <><ReviewHeader /><Problem error={overview.error} retry={() => void overview.refetch()} /></>;
  return <ReviewOverview data={overview.data} spaced={spaced.data} spacedLoading={spaced.isPending}
    spacedError={spaced.error ? errorText(spaced.error, "Fidel couldn’t load this screen.") : undefined} starting={begin.isPending ? begin.variables : undefined} error={begin.error ? errorText(begin.error, "Fidel couldn’t load this screen.") : undefined}
    onStart={(mode) => { if (!begin.isPending) begin.mutate(mode); }} onRetryQuiz={() => void spaced.refetch()}
    goLearn={goLearn} goDictionary={goDictionary} goFlashcards={goFlashcards} />;
}

type ReviewPracticeProps = {
  language: LearningLanguage; active: ReviewSession; isQuiz: boolean; preview?: boolean;
  onBack: () => void; onStepChange: () => void;
  onAnswer: (wordId: string, selectedWordId: string) => Promise<ReviewSession>;
  onFinish: () => Promise<ReviewSession>;
  onUpdate: (session: ReviewSession) => void;
};

/** Same spacing and width as lesson practice, so review questions read the same way. */
export function ReviewPractice(props: ReviewPracticeProps) {
  return <View style={{ gap: 14, flexGrow: 1, width: "100%", maxWidth: 680, alignSelf: "center" }}><ReviewPracticeBody {...props} /></View>;
}

function ReviewPracticeBody({ language, active, isQuiz, preview = false, onBack, onStepChange, onAnswer, onFinish, onUpdate }: ReviewPracticeProps) {
  const color = usePalette();
  const playFeedback = useFeedback();
  const [feedback, setFeedback] = useState<Feedback>();
  const [heldWordId, setHeldWordId] = useState<string>();
  const [selectedId, setSelectedId] = useState<string>();
  const [matchingStarted, setMatchingStarted] = useState(false);
  const [matchingDismissed, setMatchingDismissed] = useState(false);
  const [readInstead, setReadInstead] = useState<string>();
  // Answers show at once and are saved in order behind the scenes, as in lessons.
  const [local, setLocal] = useState<ReviewSession["answers"]>([]);
  const [saveState, setSaveState] = useState<SaveQueueState>({ pending: 0, failed: 0, error: null });
  const queue = useRef<ReturnType<typeof createAnswerSaveQueue>>(undefined);
  queue.current ??= createAnswerSaveQueue({ onChange: setSaveState });
  const answers = [...active.answers, ...local.filter((item) => !active.answers.some((saved) => saved.word_id === item.word_id))];
  const record = (wordId: string, selectedWordId: string) => {
    const entry = { word_id: wordId, is_correct: wordId === selectedWordId };
    setLocal((previous) => [...previous.filter((item) => item.word_id !== wordId), entry]);
    queue.current!.enqueue(async () => { onUpdate(await onAnswer(wordId, selectedWordId)); });
    return [...answers.filter((item) => item.word_id !== wordId), entry];
  };
  const saveNotice = saveState.failed > 0 ? <Card style={{ backgroundColor: color.errorBg, gap: 8 }}>
    <Label size={13} style={{ color: color.error }}>{tn(saveState.failed, "An answer hasn’t been saved yet.", "{count} answers haven’t been saved yet.")} {saveState.error ? errorText(new Error(saveState.error), "Unable to save your answer.") : ""}</Label>
    <Button title={t("Try again")} kind="quiet" onPress={() => queue.current!.retryFailed()} />
  </Card> : null;
  const save = useMutation({
    mutationFn: (action: () => Promise<ReviewSession>) => action(),
    onSuccess: (result) => {
      onUpdate(result);
      if (result.status === "completed") {
        onStepChange();
        void playFeedback("complete");
      }
    },
  });
  const companionRole = companionRoleFor(language, active.words.map((item) => item.id));
  const nextWord = active.words.find((candidate) => !answers.some((answer) => answer.word_id === candidate.id));
  const word = active.words.find((candidate) => candidate.id === heldWordId) ?? nextWord;
  const wordIndex = word ? active.words.findIndex((candidate) => candidate.id === word.id) : -1;
  const round = matchingIndices(active.words.map((item) => ({ id: item.id, word: item.text, meaning: item.meaning })), "quiz");
  const inRound = !matchingDismissed && (round.includes(wordIndex) || matchingStarted);
  const listening = wordIndex >= 0 && listeningIndices(active.words.map((item) => ({ id: item.id, word: item.text, meaning: item.meaning, audioUrl: item.audio_url })), "quiz").includes(wordIndex)
    && readInstead !== word?.id;
  const backButton = <Button title={t("Back to review")} kind="quiet" icon="back" disabled={save.isPending}
    onPress={onBack} style={{ alignSelf: "flex-start", paddingHorizontal: 0 }} />;
  if (active.status === "completed") {
    const missedIds = new Set(active.answers.filter((answer) => !answer.is_correct).map((answer) => answer.word_id));
    const missed = active.words.filter((item) => missedIds.has(item.id)).map((item) => ({ ...item, word: item.text, audioUrl: item.audio_url }));
    return <StudyResults title={isQuiz ? t("Quiz complete") : t("Review complete")} correct={active.correct_count} total={active.total_count} missed={missed}>
      <Button title={t("Back to review")} primary style={{ minHeight: 52, borderRadius: 15 }} onPress={onBack} />
    </StudyResults>;
  }
  if (inRound) {
    const roundWords = round.map((position) => active.words[position]);
    const initialAnswers = Object.fromEntries(answers.filter((answer) => roundWords.some((item) => item.id === answer.word_id)).map((answer) => [answer.word_id, answer.is_correct]));
    return <>
      {backButton}
      <StudyHeader title={t("Match the pairs")} detail={preview ? t("Sample practice") : isQuiz ? t("Quiz") : t("Review")} value={answers.length} total={active.total_count} />
      <MatchingRound key={active.id + round.map((position) => active.words[position].id).join("|")}
        words={roundWords.map((item) => ({ id: item.id, text: item.text, meaning: item.meaning, amharic: item.amharic }))}
        initialAnswers={initialAnswers}
        onAnswer={async (wordId, selectedWordId) => {
          setMatchingStarted(true);
          record(wordId, selectedWordId);
        }} onComplete={() => { setMatchingDismissed(true); setMatchingStarted(false); onStepChange(); }} />
      {saveNotice}
    </>;
  }
  return <>
    {backButton}
    <StudyHeader title={!word ? t("All questions answered") : listening ? t("Listening challenge") : t("Find the matching word")}
      detail={preview ? t("Sample practice") : isQuiz ? t("Quiz") : t("Review")} value={word ? wordIndex + 1 : active.total_count} total={active.total_count} />
    {save.error && <Problem error={save.error} />}
    {word ? <>
      {feedback ? <Status feedback={feedback} companion={listening ? language : undefined} role={companionRole} /> : listening && word.audio_url ?
        <ListeningCard key={word.id} audioUrl={word.audio_url} language={language} role={companionRole} saving={save.isPending} onRead={() => setReadInstead(word.id)} /> :
        <MeaningPrompt {...word} />}
      <Choices options={shuffleExercise(choicesFor(word, active.choice_words.length ? active.choice_words : active.words), word.id + "-options")}
        mode={listening ? "meaning" : "word"} pending={save.isPending || answers.some((answer) => answer.word_id === word.id)}
        answered={answers.some((answer) => answer.word_id === word.id)} correctId={word.id} selectedId={selectedId}
        choose={(option) => {
          if (save.isPending || answers.some((answer) => answer.word_id === word.id)) return;
          // Show the result right away; the server still scores and saves the answer.
          const next = record(word.id, option.id);
          const event = lessonAnswerFeedback(word.id, next.map(({ word_id, is_correct }) => ({ question_id: word_id, is_correct })));
          onStepChange();
          setHeldWordId(word.id); setSelectedId(option.id);
          if (event) setFeedback({ event, word: word.text, meaning: word.meaning, amharic: word.amharic });
          void playFeedback(word.id === option.id ? "correct" : "retry");
        }} />
      {saveNotice}
      <Button title={save.isPending ? t("Saving your results") : nextWord ? t("Next question") : t("See my results")} kind="gold" icon="arrow" style={{ minHeight: 52, borderRadius: 15 }}
        busy={save.isPending} disabled={!feedback}
        onPress={() => {
          const clear = () => { setHeldWordId(undefined); setSelectedId(undefined); setFeedback(undefined); setReadInstead(undefined); };
          // Last answer: go straight to results, as lesson practice does.
          if (!nextWord) save.mutate(async () => { await queue.current!.flush(); return onFinish(); }, { onSuccess: clear });
          else { clear(); onStepChange(); }
        }} />
    </> : <Button title={isQuiz ? t("Finish quiz") : t("Finish review")} kind="gold" icon="check" busy={save.isPending} onPress={() => save.mutate(async () => { await queue.current!.flush(); return onFinish(); })} />}
    {!word && saveNotice}
  </>;
}
