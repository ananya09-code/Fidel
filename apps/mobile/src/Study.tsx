import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ActivityIndicator, Text, useWindowDimensions, View } from "react-native";
import {
  checkpointLesson, completeLesson, getLessonAttempt, getLessonWords, getPracticeChoices, getProgress,
  saveLessonAnswer, startLesson, type LessonAnswerInput, type LessonAttempt, type LessonWordsResponse,
} from "@/lib/api/learning";
import { completeReview, getReviews, getSpacedReviews, saveReviewAnswer, startReview, type ReviewSession } from "@/lib/api/reviews";
import { topicName, type Course } from "./LearnerScreens";
import type { LearningLanguage } from "@/lib/languages";
import { choiceOptions, listeningIndices, matchingIndices, shuffleExercise } from "../../web/src/components/learn-ui/lesson/exercise-plan";
import { sentenceAfterWord } from "../../web/src/components/learn-ui/lesson/sentence-plan";
import { getSentenceExercises, submitSentenceAnswer, type SentenceAnswerResult, type SentenceExercise } from "@/lib/api/sentences";
import { availableLessonWords, firstUnansweredWord, lessonAnswerFeedback, mayFinishLesson } from "./lesson-session-state";
import { DoneMark, LessonExit, LessonFlashcard, LessonMilestone, LessonSetup, ListeningCard, Meanings, type LessonCardWord } from "./LessonViews";
import { MatchingRound } from "./MatchingRound";
import { SentenceRound } from "./SentenceRound";
import { TeacherFeedback } from "./TeacherFeedback";
import type { EncouragementEvent } from "../../web/src/components/learn-ui/lesson/encouragement";
import { useFeedback } from "./feedback";
import { ReviewHeader, ReviewOverview } from "./ReviewOverview";
import { Audio, Button, Card, Copy, grow, Heading, Icon, Label, Loading, PageHeading, Press, Problem, Progress, row, Teacher, usePalette, WordText } from "./ui";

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

function Status({ feedback, companion }: { feedback: Feedback; companion?: LearningLanguage }) {
  return <TeacherFeedback event={feedback.event} companion={companion}>
    <Label size={14}>{feedback.meaning} — <Label size={14} strong>{feedback.word}</Label></Label>
    <WordText size={14} regular>{feedback.amharic ?? "Amharic translation unavailable"}</WordText>
  </TeacherFeedback>;
}

function Choices({ options, pending, choose, mode = "word", answered = false, correctId, selectedId }: {
  options: (Choice & { text?: string })[]; pending: boolean; choose: (option: Choice) => void;
  mode?: "word" | "meaning"; answered?: boolean; correctId?: string; selectedId?: string;
}) {
  const color = usePalette();
  const { width } = useWindowDimensions();
  const wide = width >= 700;
  return <View accessibilityLabel={mode === "meaning" ? "Choose the meaning you heard" : "Choose the matching word"}
    style={wide ? { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 } : { gap: 10 }}>
    {options.map((option, index) => {
      const correct = answered && option.id === correctId;
      const wrong = answered && option.id === selectedId && !correct;
      const tone = correct ? color.success : wrong ? color.error : color.ink;
      const label = mode === "meaning" ? `${option.meaning}, ${option.amharic ?? "Amharic translation unavailable"}` : option.text ?? option.id;
      return <Press key={option.id} onPress={() => choose(option)} disabled={pending} dimDisabled={!answered}
        label={correct ? `${label}, correct answer` : wrong ? `${label}, incorrect answer` : label}
        style={[row, { width: wide ? "49%" : "100%", minHeight: wide ? 72 : 62, gap: 13, borderWidth: correct || wrong ? 2 : 1,
          borderColor: correct || wrong ? tone : color.line, borderRadius: 16,
          backgroundColor: correct ? color.dark ? "#23382a" : "#eaf3ec" : wrong ? color.errorBg : color.panel, paddingHorizontal: 14, paddingVertical: 12 }]}>
        <View style={{ width: 28, height: 28, borderRadius: 9, alignItems: "center", justifyContent: "center",
          backgroundColor: correct || wrong ? tone : color.tint }}>
          <Label strong size={12} style={{ color: correct || wrong ? color.panel : color.muted }}>{String.fromCharCode(65 + index)}</Label>
        </View>
        <View style={grow}>{mode === "meaning" ? <><Label strong size={16} style={{ color: tone }}>{option.meaning}</Label>
          <WordText size={12} regular style={{ color: correct || wrong ? tone : color.muted }}>{option.amharic ?? "Amharic translation unavailable"}</WordText></> :
          <WordText size={16} regular selectable={false} style={{ color: tone }}>{option.text ?? option.id}</WordText>}</View>
        {(correct || wrong) && <Icon name={correct ? "check" : "close"} size={20} tint={tone} />}
      </Press>;
    })}
  </View>;
}

function StudyHeader({ title, detail, value, total, matching = false }: { title: string; detail?: string; value: number; total: number; matching?: boolean }) {
  const color = usePalette();
  return <View style={{ gap: 9 }}>
    <View style={[row, { alignItems: "flex-end" }]}><View style={grow}>
      <Text accessibilityRole="header" style={{ fontFamily: "Merriweather", fontSize: 21, lineHeight: 29, letterSpacing: -0.4, color: color.ink }}>{title}</Text>
      {!!detail && <Label muted size={13}>{detail}</Label>}</View>
      <View style={{ borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: color.tint }}>
        <Label strong size={12} style={{ fontVariant: ["tabular-nums"] }}>{matching ? `${value} / ${total} answered` : `${value} of ${total}`}</Label>
      </View></View>
    <Progress label={title + " progress"} value={value} total={total} />
  </View>;
}

export function toLessonCard(word: LessonWordsResponse["words"][number]): LessonCardWord {
  const english = word.translations.find((item) => item.language_code === "en");
  return {
    id: word.id, word: word.text, transliteration: word.transliteration ?? null,
    meaning: english?.meaning ?? word.meaning ?? "Translation unavailable",
    amharic: word.translations.find((item) => item.language_code === "am")?.meaning ?? null,
    example: english?.context_note ?? null, audioUrl: word.audio?.available ? word.audio.url ?? null : null,
  };
}

export function Lesson({ token, language, lessonId, back, onStepChange }: Course & { lessonId: string; back: () => void; onStepChange: () => void }) {
  const client = useQueryClient();
  const key = ["attempt", lessonId];
  const lesson = useQuery({ queryKey: ["lesson", language, lessonId], queryFn: ({ signal }) => getLessonWords(lessonId, language, signal) });
  const progress = useQuery({ queryKey: ["progress", language], queryFn: ({ signal }) => getProgress(token, language, signal) });
  const attemptQuery = useQuery({ queryKey: key, queryFn: ({ signal }) => getLessonAttempt(token, lessonId, signal) });
  const category = lesson.data?.lesson.category;
  const attempt = attemptQuery.data?.status === "in_progress" ? attemptQuery.data : undefined;
  const choices = useQuery({
    queryKey: ["lesson-practice-choices", language, category],
    queryFn: ({ signal }) => getPracticeChoices(token, language, category!, signal),
    enabled: Boolean(category && attempt?.stage === "practice"), staleTime: 300_000, retry: false,
  });

  if (lesson.isPending || progress.isPending || attemptQuery.isPending) return <Loading label="Preparing your lesson" />;
  const error = lesson.error ?? progress.error ?? attemptQuery.error;
  if (error) return <Problem error={error} retry={() => { void Promise.all([lesson.refetch(), progress.refetch(), attemptQuery.refetch()]); }} />;
  const data = lesson.data;
  if (!data?.words.length || !progress.data) return <LessonMilestone title="No words available yet" detail="This lesson doesn’t have any approved vocabulary words yet.">
    <Button title="Back to learning" onPress={back} />
  </LessonMilestone>;
  const practiced = new Set(progress.data.practiced_word_ids_by_lesson[lessonId] ?? []);
  const title = topicName(data.lesson.category);

  return <LessonSession language={language} title={title}
    words={data.words.map(toLessonCard)} practiced={practiced} attempt={attempt} choiceWords={choices.data?.words}
    choicesLoading={attempt?.stage === "practice" && choices.isPending} choicesError={choices.error}
    retryChoices={() => void choices.refetch()} back={back} onStepChange={onStepChange}
    onStart={(count) => startLesson(token, lessonId, {
      difficulty: data.lesson.difficulty ?? "beginner", category_key: data.lesson.category, category_label: title, question_count: count,
    })}
    onCheckpoint={(id, stage, index) => checkpointLesson(token, id, stage, index)}
    onAnswer={(id, answer) => saveLessonAnswer(token, id, answer)}
    onFinish={(id) => completeLesson(token, id)}
    onContinueLesson={async () => { await progress.refetch({ throwOnError: true }); }}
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
      }
      if (result.status === "completed") void client.invalidateQueries({ queryKey: ["progress", language] });
    }} />;
}

type LessonSessionProps = {
  language: LearningLanguage; title: string; words: LessonCardWord[];
  practiced: ReadonlySet<string>; attempt?: LessonAttempt; choiceWords?: LessonCardWord[];
  choicesLoading?: boolean; choicesError?: Error | null; retryChoices?: () => void; preview?: boolean;
  back: () => void; onStepChange: () => void;
  onStart: (count: number) => Promise<LessonAttempt>;
  onCheckpoint: (id: string, stage: LessonAttempt["stage"], index: number) => Promise<LessonAttempt>;
  onAnswer: (id: string, answer: LessonAnswerInput) => Promise<LessonAttempt>;
  onFinish: (id: string) => Promise<LessonAttempt>;
  onContinueLesson: () => Promise<void>;
  getSentences: () => Promise<SentenceExercise[]>;
  submitSentence: (id: string, order: string[]) => Promise<SentenceAnswerResult>;
  onUpdate: (result: LessonAttempt) => void;
};

export function LessonSession({ language, title, words, practiced, attempt, choiceWords = [],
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
  const [sentenceLoading, setSentenceLoading] = useState(false);
  const [finished, setFinished] = useState<{ attempt: LessonAttempt; words: LessonCardWord[]; remaining: number }>();
  const [continuing, setContinuing] = useState(false);
  const [continueError, setContinueError] = useState<Error>();
  const shownSentences = useRef(new Set<string>());
  const save = useMutation({ mutationFn: (action: () => Promise<LessonAttempt>) => action(), onSuccess: onUpdate });
  const size = Math.min(wordLimit, available.length);
  const session = reserved && reserved.id === attempt?.id ? reserved.words : available.slice(0, attempt?.question_count ?? size);
  const pending = save.isPending;

  function clearQuestion() {
    setHeldIndex(undefined); setSelectedId(undefined); setFeedback(undefined); setReadInstead(undefined);
    setRevealed(undefined); setShowSentence(false); setNextSentence(undefined);
    onStepChange();
  }

  if (finished) {
    const result = finished.attempt;
    const missed = finished.words.filter((word) => result.answers.some((answer) => answer.question_id === word.id && !answer.is_correct));
    const accuracy = Math.round(result.correct_count / result.question_count * 100);
    return <LessonMilestone title={preview ? "Sample practice complete." : finished.remaining ? "A little more familiar." : "Lesson complete."}
      detail={preview ? "You finished this sample session." : "Your practice is saved. Keep going when you’re ready."}>
      <View style={[row, { justifyContent: "space-between", flexWrap: "wrap" }]}>
        {([["Correct", `${result.correct_count}/${result.question_count}`], ["Accuracy", `${accuracy}%`], ["To revisit", missed.length]] as const).map(([label, value]) =>
          <View key={label} style={{ minWidth: 60 }}><Label size={12} muted>{label}</Label><Label size={23}>{value}</Label></View>)}
      </View>
      {missed.length > 0 && <View style={{ gap: 6 }}><Heading>Words to revisit</Heading>{missed.map((word) =>
        <View key={word.id} style={[row, { borderTopWidth: 1, borderColor: color.line, paddingVertical: 8 }]}>
          <View style={grow}><WordText size={18}>{word.word}</WordText></View>
          <View style={grow}><Label size={13}>{word.meaning}</Label><WordText size={13}>{word.amharic ?? "Translation unavailable"}</WordText></View>
        </View>)}</View>}
      {continueError && <Problem error={continueError} />}
      {finished.remaining > 0 && <Button title={`Continue lesson (${finished.remaining} left)`} kind="gold" icon="arrow" busy={continuing}
        onPress={() => {
          setContinuing(true); setContinueError(undefined);
          void onContinueLesson().then(() => {
            setFinished(undefined); setReserved(undefined); setCardIndex(undefined); setMatchingStarted(false);
            shownSentences.current.clear(); clearQuestion();
          }).catch((error) => setContinueError(error instanceof Error ? error : new Error("Couldn’t load the remaining words.")))
            .finally(() => setContinuing(false));
        }} />}
      <Button title="Back to learning" onPress={back} disabled={continuing} />
    </LessonMilestone>;
  }

  const exit = <LessonExit label="Exit session" title={title} back={back} disabled={pending} />;
  if (!available.length) return <LessonMilestone title="No words available yet" detail="Try another lesson."><Button title="Back to learning" onPress={back} /></LessonMilestone>;
  if (!attempt) return <>
    {exit}
    <LessonSetup title={title} available={available.length} size={size} onSize={setWordLimit} pending={pending}
      onStart={() => save.mutate(() => onStart(size), { onSuccess: (result) => {
        setReserved({ id: result.id, words: available.slice(0, result.question_count) });
        setCardIndex(undefined); onStepChange();
      } })} />
    {save.error && <Problem error={save.error} />}
  </>;
  if (session.length !== attempt.question_count) return <LessonMilestone title="This session’s words are unavailable" detail="Return to Learn and try opening the lesson again.">
    <Button title="Back to learning" onPress={back} />
  </LessonMilestone>;

  if (attempt.stage === "vocabulary") {
    const index = cardIndex ?? attempt.question_index;
    const move = (stage: LessonAttempt["stage"], nextIndex: number) => {
      if (pending) return;
      const destination = stage === "vocabulary" ? nextIndex : 0;
      save.mutate(() => onCheckpoint(attempt.id, stage, destination), { onSuccess: () => {
        setDirection(nextIndex < index ? -1 : 1);
        setCardIndex(stage === "vocabulary" ? destination : undefined);
        if (stage === "practice" || destination === session.length) onStepChange();
      } });
    };
    if (index >= session.length) return <LessonMilestone title="Words met. Time to practise."
      detail={`You explored ${session.length} ${session.length === 1 ? "word" : "words"} in ${title}. Now see what you remember.`}>
      <Button title="Continue to practice" kind="gold" icon="arrow" busy={pending} onPress={() => move("practice", 0)} />
      <Button title="Look through the cards again" disabled={pending} onPress={() => { setCardIndex(0); setDirection(0); onStepChange(); }} />
      <Button title="Exit session" kind="quiet" disabled={pending} onPress={back} />
      {save.error && <Problem error={save.error} />}
    </LessonMilestone>;
    return <>
      <LessonFlashcard word={session[index]} index={index} total={session.length} title={title} direction={direction} pending={pending} back={back}
        previous={index > 0 && !pending ? () => { setDirection(-1); setCardIndex(index - 1); } : undefined}
        next={pending ? undefined : () => move("vocabulary", index + 1)} />
      {save.error && <Problem error={save.error} />}
    </>;
  }

  const nextUnanswered = firstUnansweredWord(session, attempt.answers);
  const index = heldIndex ?? nextUnanswered;
  const target = session[index];
  const round = matchingIndices(session, "practice");
  const inRound = round.includes(index) || matchingStarted;
  const done = mayFinishLesson(session, attempt);
  const buttonLabel = done ? "See my results" : "Continue";
  function finish() {
    if (!done || pending) return;
    save.mutate(async () => {
      const result = await onFinish(attempt!.id);
      if (result.status !== "completed") throw new Error("The lesson has not been saved as complete.");
      return result;
    }, { onSuccess: (result) => {
      const completedIds = new Set([...practiced, ...result.answers.map((answer) => answer.question_id)]);
      setFinished({ attempt: result, words: session, remaining: words.filter((word) => !completedIds.has(word.id)).length });
      void playFeedback("complete");
      onStepChange();
    } });
  }

  if (showSentence && nextSentence) return <SentenceRound key={nextSentence.id} language={language} exercise={nextSentence}
    onSubmit={(order) => submitSentence(nextSentence.id, order)} onContinue={clearQuestion} onExit={back} />;
  if (inRound) {
    const roundWords = round.map((position) => session[position]);
    const initialAnswers = Object.fromEntries(attempt.answers.filter((answer) => roundWords.some((item) => item.id === answer.question_id)).map((answer) => [answer.question_id, answer.is_correct]));
    return <>
      {exit}
      <StudyHeader title="Match the pairs" detail={title} value={attempt.answers.length} total={session.length} />
      <MatchingRound key={attempt.id + round.join("|")} words={roundWords.map((item) => ({ ...item, text: item.word }))}
        initialAnswers={initialAnswers} onAnswer={async (wordId, selectedWordId) => {
          setMatchingStarted(true);
          await save.mutateAsync(() => onAnswer(attempt.id, {
            question_id: wordId, word_id: wordId, selected_word_id: selectedWordId,
            question_index: session.findIndex((item) => item.id === wordId), question_type: "matching",
          }));
        }}
        completing={pending} continueLabel={done ? buttonLabel : undefined}
        onComplete={() => { if (done) finish(); else { setMatchingStarted(false); onStepChange(); } }} />
      {done && save.error && <Problem error={save.error} />}
    </>;
  }
  if (!target) return <>
    {exit}
    <StudyHeader title="Practise" detail={title} value={session.length} total={session.length} />
    {save.error && <Problem error={save.error} />}
    <Button title="See my results" kind="gold" icon="arrow" busy={pending} disabled={!done} onPress={finish} />
  </>;

  const options = choiceOptions(target, session, choiceWords);
  if (options.length < 4 && choicesLoading) return <>{exit}<Loading label="Preparing your practice" /></>;
  const listening = listeningIndices(session, "practice").includes(index) && readInstead !== target.id;
  const recall = options.length < 2;
  const answered = attempt.answers.some((answer) => answer.question_id === target.id);

  function answer(selected: string, remembered?: boolean) {
    if (!target || !attempt || pending || answered) return;
    save.mutate(() => onAnswer(attempt.id, {
      question_id: target.id, word_id: target.id, selected_word_id: selected, question_index: index,
      question_type: remembered === undefined ? "multiple_choice" : "self_review", remembered,
    }), { onSuccess: (saved) => {
      const event = lessonAnswerFeedback(target.id, saved.answers);
      if (!event) return;
      const actualCorrect = event.outcome === "correct";
      setHeldIndex(index); setSelectedId(selected); setFeedback({ event, word: target.word, meaning: target.meaning, amharic: target.amharic });
      void playFeedback(actualCorrect ? "correct" : "retry");
      onStepChange();
      if (!actualCorrect) return;
      setSentenceLoading(true);
      void getSentences().then((exercises) => {
        const eligible = sentenceAfterWord(exercises, target.id, shownSentences.current);
        if (eligible) { shownSentences.current.add(eligible.id); setNextSentence(eligible); }
      }).catch(() => undefined).finally(() => setSentenceLoading(false));
    } });
  }

  return <>
    {exit}
    <StudyHeader title={recall ? "Recall this word" : listening ? "Listening challenge" : "Find the matching word"} detail={title}
      value={index + 1} total={session.length} />
    {feedback && <Status feedback={feedback} companion={listening ? language : undefined} />}
    {recall ? <Card style={{ backgroundColor: color.tint }}>
      <Copy>Think of the word for this meaning before you reveal it.</Copy><Meanings {...target} />
      {(revealed === target.id || answered) && <WordText size={25}>{target.word}</WordText>}
    </Card> : listening ? !answered && target.audioUrl &&
      <ListeningCard key={target.id} audioUrl={target.audioUrl} language={language} saving={pending} onRead={() => setReadInstead(target.id)} />
      : <Card style={{ backgroundColor: color.tint }}><Meanings {...target} /></Card>}
    {recall ? !answered && (revealed === target.id ?
      <View style={[row, { flexWrap: "wrap" }]}>
        <Button title="Need another look" onPress={() => answer(target.id, false)} disabled={pending} />
        <Button title="I remembered" kind="gold" onPress={() => answer(target.id, true)} disabled={pending} />
      </View> : <Button title="Reveal word" kind="gold" onPress={() => setRevealed(target.id)} />) :
      <Choices options={options.map((word) => ({ ...word, text: word.word }))} mode={listening ? "meaning" : "word"}
        pending={pending || answered} answered={answered} correctId={target.id} selectedId={selectedId} choose={(option) => answer(option.id)} />}
    {save.error && <Problem error={save.error} />}
    {recall && !answered && choicesError && <Button title="Retry loading answer choices" kind="quiet" onPress={() => retryChoices?.()} />}
    {answered && <Button title={sentenceLoading ? "Checking sentence practice" : nextSentence ? "Continue to sentence" : buttonLabel}
      kind="gold" icon="arrow" busy={pending || sentenceLoading} onPress={() => {
        if (nextSentence) { setShowSentence(true); onStepChange(); return; }
        if (done) finish();
        else clearQuestion();
      }} />}
  </>;
}

export function Review({ token, language, goLearn, goDictionary, onStepChange, startImmediately = false, onAutoStartHandled }: Course & {
  goLearn: () => void; goDictionary: () => void; onStepChange: () => void;
  startImmediately?: boolean; onAutoStartHandled: () => void;
}) {
  const client = useQueryClient();
  const overview = useQuery({ queryKey: ["reviews", language], queryFn: ({ signal }) => getReviews(token, language, signal) });
  const spaced = useQuery({ queryKey: ["spaced", language], queryFn: ({ signal }) => getSpacedReviews(token, language, signal) });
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
    return <ReviewPractice key={value.id} active={value} isQuiz={mode === "spaced"}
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
      }} />;
  }

  if (overview.isPending) return <><ReviewHeader /><Loading label="Loading your review words" /></>;
  if (overview.isError) return <><ReviewHeader /><Problem error={overview.error} retry={() => void overview.refetch()} /></>;
  return <ReviewOverview data={overview.data} spaced={spaced.data} spacedLoading={spaced.isPending}
    spacedError={spaced.error?.message} starting={begin.isPending ? begin.variables : undefined} error={begin.error?.message}
    onStart={(mode) => { if (!begin.isPending) begin.mutate(mode); }} onRetryQuiz={() => void spaced.refetch()}
    goLearn={goLearn} goDictionary={goDictionary} />;
}

export function ReviewPractice({ active, isQuiz, preview = false, onBack, onStepChange, onAnswer, onFinish, onUpdate }: {
  active: ReviewSession; isQuiz: boolean; preview?: boolean;
  onBack: () => void; onStepChange: () => void;
  onAnswer: (wordId: string, selectedWordId: string) => Promise<ReviewSession>;
  onFinish: () => Promise<ReviewSession>;
  onUpdate: (session: ReviewSession) => void;
}) {
  const color = usePalette();
  const playFeedback = useFeedback();
  const [feedback, setFeedback] = useState<Feedback>();
  const [heldWordId, setHeldWordId] = useState<string>();
  const [selectedId, setSelectedId] = useState<string>();
  const [matchingStarted, setMatchingStarted] = useState(false);
  const [matchingDismissed, setMatchingDismissed] = useState(false);
  const [readInstead, setReadInstead] = useState<string>();
  const save = useMutation({
    mutationFn: (action: () => Promise<ReviewSession>) => action(),
    onSuccess: (result) => {
      onUpdate(result);
      onStepChange();
      if (result.status === "completed") void playFeedback("complete");
    },
  });
  const nextWord = active.words.find((candidate) => !active.answers.some((answer) => answer.word_id === candidate.id));
  const word = active.words.find((candidate) => candidate.id === heldWordId) ?? nextWord;
  const wordIndex = word ? active.words.findIndex((candidate) => candidate.id === word.id) : -1;
  const round = matchingIndices(active.words.map((item) => ({ id: item.id, word: item.text, meaning: item.meaning })), "quiz");
  const inRound = !matchingDismissed && (round.includes(wordIndex) || matchingStarted);
  const listening = wordIndex >= 0 && listeningIndices(active.words.map((item) => ({ id: item.id, word: item.text, meaning: item.meaning, audioUrl: item.audio_url })), "quiz").includes(wordIndex)
    && readInstead !== word?.id;
  const backButton = <Button title="Back to review" kind="quiet" icon="back" disabled={save.isPending}
    onPress={onBack} style={{ alignSelf: "flex-start", paddingHorizontal: 0 }} />;
  if (active.status === "completed") return <Card style={{ backgroundColor: color.tint, borderRadius: 20, padding: 20, gap: 14 }}>
    <DoneMark /><PageHeading title={preview ? "Sample session finished" : isQuiz ? "Quiz saved" : "Review saved"} detail={`${active.correct_count} of ${active.total_count} correct.`} />
    <Button title="Back to review" primary onPress={onBack} />
  </Card>;
  if (inRound) {
    const roundWords = round.map((position) => active.words[position]);
    const initialAnswers = Object.fromEntries(active.answers.filter((answer) => roundWords.some((item) => item.id === answer.word_id)).map((answer) => [answer.word_id, answer.is_correct]));
    return <>
      {backButton}
      <StudyHeader title="Match the pairs" value={active.answers.length} total={active.total_count} />
      <MatchingRound key={active.id + round.map((position) => active.words[position].id).join("|")}
        words={roundWords.map((item) => ({ id: item.id, text: item.text, meaning: item.meaning, amharic: item.amharic }))}
        initialAnswers={initialAnswers}
        onAnswer={async (wordId, selectedWordId) => {
          setMatchingStarted(true);
          await save.mutateAsync(() => onAnswer(wordId, selectedWordId));
        }} onComplete={() => { setMatchingDismissed(true); setMatchingStarted(false); onStepChange(); }} />
    </>;
  }
  return <>
    {backButton}
    <StudyHeader title={isQuiz ? "Quiz" : "Review"} value={Math.min(active.answers.length + 1, active.total_count)} total={active.total_count} />
    {feedback && <Status feedback={feedback} />}
    {save.error && <Problem error={save.error} />}
    {word ? <>
      {listening ? <Card style={{ backgroundColor: color.tint }}><Heading>Listening challenge</Heading>
        {word.audio_url ? <Audio key={word.id} url={word.audio_url} label={word.text} /> : <Copy>No approved recording yet.</Copy>}
        <Button kind="quiet" title="Read the word instead" onPress={() => setReadInstead(word.id)} />
      </Card> : <Card style={{ backgroundColor: color.tint }}><Heading>Choose the right word</Heading><Meanings meaning={word.meaning} amharic={word.amharic} /></Card>}
      <Choices options={shuffleExercise(choicesFor(word, active.choice_words.length ? active.choice_words : active.words), word.id + "-options")}
        mode={listening ? "meaning" : "word"} pending={save.isPending || active.answers.some((answer) => answer.word_id === word.id)}
        answered={active.answers.some((answer) => answer.word_id === word.id)} correctId={word.id} selectedId={selectedId}
        choose={(option) => save.mutate(() => onAnswer(word.id, option.id), {
          onSuccess: (saved) => {
            const event = lessonAnswerFeedback(word.id, saved.answers.map(({ word_id, is_correct }) => ({ question_id: word_id, is_correct })));
            if (!event) return;
            setHeldWordId(word.id); setSelectedId(option.id);
            setFeedback({ event, word: word.text, meaning: word.meaning, amharic: word.amharic });
            void playFeedback(event.outcome === "correct" ? "correct" : "retry");
          },
        })} />
      {active.answers.some((answer) => answer.word_id === word.id) && <Button title="Continue" kind="gold" icon="arrow"
        onPress={() => { setHeldWordId(undefined); setSelectedId(undefined); setFeedback(undefined); setReadInstead(undefined); onStepChange(); }} />}
    </> : <Button title={isQuiz ? "Finish quiz" : "Finish review"} kind="gold" icon="check" busy={save.isPending} onPress={() => save.mutate(() => onFinish())} />}
  </>;
}
