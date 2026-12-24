
import { useMemo, useRef, useState } from "react";
import { useAuth } from "@clerk/tanstack-react-start";
import { useQuery } from "@tanstack/react-query";
import type { FlashcardWord } from "./Flashcard";
import { ArrowLeft, ArrowRight, Check, LoaderCircle, RotateCcw, X } from "lucide-react";
import { NoelAside } from "@/components/onboarding/NoelAside";
import { topicLabel } from "@/components/homepage-ui/labels";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import { lessonCompleteLine } from "@/lib/noel";
import { MatchingRound } from "./MatchingRound";
import { choiceOptions, listeningIndices, matchingIndices } from "./exercise-plan";
import { ListeningPrompt } from "./ListeningPrompt";
import { TeacherFeedback } from "./TeacherFeedback";
import { correctRun, type EncouragementEvent } from "./encouragement";
import { usePreferences } from "@/hooks/use-preferences";
import { playFeedbackSound, prepareFeedbackSound } from "@/lib/feedback-sounds";
import { characterFor, companionRoleFor, reviewCharacterFor } from "@/lib/character-cast";
import { playFeedbackHaptic } from "@/lib/feedback-haptics";
import { getSentenceExercises, sentenceQueryKey, type SentenceExercise } from "@/lib/api/sentences";
import { SentenceRound } from "./SentenceRound";
import { RetryRound } from "./RetryRound";
import { hasPassed, lessonFeedback } from "@/lib/pass-mark";
import { sentenceUnlockedBy } from "./sentence-plan";
import { createAnswerSaveQueue, type SaveQueueState } from "./answer-save-queue";
import "./lesson.css";

type LessonQuizProps = {
  words: FlashcardWord[];
  choiceWords?: FlashcardWord[];
  variant?: "practice" | "quiz";
  category?: string;
  languageCode?: "am" | "om" | "ti";
  initialQuestionIndex?: number;
  initialAnswers?: Record<string, boolean>;
  onBack?: () => void;
  onContinue?: () => void;
  remainingWordCount?: number;
  /** Every word in the lesson, for Noel's note when the lesson is finished. */
  lessonWordCount?: number;
  onRetryMissed?: (words: FlashcardWord[]) => void;
  onAnswer?: (answer: {
    questionId: string;
    wordId: string;
    selectedWordId: string;
    questionIndex: number;
    questionType?: "multiple_choice" | "matching" | "self_review";
    remembered?: boolean;
  }) => Promise<void> | void;
  onFinish?: (result: {
    retryWordId?: string;
    score: number;
    total: number;
    missedWords: FlashcardWord[];
  }) => Promise<{ saved: boolean; lessonCompleted?: boolean; pending?: string[] } | void> | { saved: boolean; lessonCompleted?: boolean; pending?: string[] } | void;
};

type QuizQuestion = {
  word: FlashcardWord;
  options: FlashcardWord[];
};

export function LessonQuiz({
  words,
  choiceWords,
  variant = "practice",
  category = "Practice",
  languageCode = "om",
  initialQuestionIndex = 0,
  initialAnswers = {},
  onBack,
  onContinue,
  remainingWordCount = 0,
  lessonWordCount = 0,
  onRetryMissed,
  onAnswer,
  onFinish,
}: LessonQuizProps) {
  const { getToken, userId } = useAuth();
  const shownSentences = useRef(new Set<string>());
  const [saveState, setSaveState] = useState<SaveQueueState>({ pending: 0, failed: 0, error: null });
  const saveQueue = useRef<ReturnType<typeof createAnswerSaveQueue> | null>(null);
  saveQueue.current ??= createAnswerSaveQueue({ onChange: setSaveState });
  // Loaded once up front so a correct answer can offer a sentence without waiting.
  const sentenceCatalogue = useQuery({
    queryKey: sentenceQueryKey(userId, languageCode),
    queryFn: ({ signal }) => getSentenceExercises(getToken, languageCode, signal),
    enabled: variant === "practice" && Boolean(onAnswer) && Boolean(userId),
    retry: false,
  });
  const feedbackPreferences = usePreferences().data;
  const soundEnabled = feedbackPreferences?.sound_enabled ?? false;
  const soundVolume = feedbackPreferences?.sound_volume ?? 75;
  const hapticsEnabled = feedbackPreferences?.haptics_enabled ?? false;
  const questions = useMemo<QuizQuestion[]>(() => {
    const usableWords = words.filter(
      (word) => word.word.trim() && word.meaning.trim(),
    );

    return usableWords.map((word) => ({
      word,
      options: choiceOptions(word, usableWords, choiceWords ?? []),
    }));
  }, [words, choiceWords]);
  const companion = variant === "quiz"
    ? reviewCharacterFor(languageCode, questions.map(({ word }) => word.id))
    : characterFor(languageCode, companionRoleFor(languageCode, questions.map(({ word }) => word.id)));

  const [currentIndex, setCurrentIndex] = useState(() => {
    // Matching can be answered out of order; never skip an unanswered word.
    const firstUnanswered = questions.findIndex(question => !(question.word.id in initialAnswers));
    return Object.keys(initialAnswers).length && firstUnanswered >= 0
      ? firstUnanswered
      : Math.min(initialQuestionIndex, Math.max(questions.length - 1, 0));
  });
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(initialAnswers).map(([questionId, isCorrect]) => [
        questionId,
        isCorrect ? questionId : "__incorrect__",
      ]),
    ),
  );
  const [finished, setFinished] = useState(false);
  const [lessonCompleted, setLessonCompleted] = useState(false);
  const [resultSaved, setResultSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [reaction, setReaction] = useState<EncouragementEvent | null>(null);
  const [readInstead, setReadInstead] = useState<string | null>(null);
  const [nextSentence, setNextSentence] = useState<SentenceExercise | null>(null);
  const [showSentence, setShowSentence] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [pendingIds, setPendingIds] = useState<string[]>();
  const [retrying, setRetrying] = useState(false);
  const [retryCleared, setRetryCleared] = useState(false);

  const currentQuestion = questions[currentIndex];
  const selectedId = currentQuestion
    ? answers[currentQuestion.word.id]
    : undefined;

  const answered = selectedId !== undefined;
  const correct = selectedId === currentQuestion?.word.id;
  const listening = listeningIndices(questions.map(question => question.word), variant).includes(currentIndex)
    && readInstead !== currentQuestion?.word.id;

  const missedWords = questions
    .filter((question) => answers[question.word.id] !== question.word.id)
    .map((question) => question.word);

  const score = questions.length - missedWords.length;
  const accuracy =
    questions.length > 0
      ? Math.round((score / questions.length) * 100)
      : 0;

  function saveInBackground(answer: Parameters<NonNullable<typeof onAnswer>>[0]) {
    if (!onAnswer) return;
    saveQueue.current!.enqueue(async () => { await onAnswer(answer); });
  }

  function selectAnswer(wordId: string, remembered?: boolean) {
    if (answered || isSaving || !currentQuestion) return;
    prepareFeedbackSound(soundEnabled, soundVolume);
    // Show the result right away; the server still scores and saves the answer.
    const right = remembered ?? wordId === currentQuestion.word.id;
    const savedAnswers = { ...answers, [currentQuestion.word.id]: right ? currentQuestion.word.id : "__incorrect__" };
    setAnswers(savedAnswers);
    setReaction({
      id: currentQuestion.word.id,
      outcome: right ? "correct" : "incorrect",
      turn: Object.keys(savedAnswers).length,
      streak: correctRun(savedAnswers),
    });
    const cue = right ? "correct" : "retry";
    playFeedbackSound(cue, soundEnabled, soundVolume);
    playFeedbackHaptic(cue, hapticsEnabled);
    saveInBackground({
      questionId: currentQuestion.word.id,
      wordId: currentQuestion.word.id,
      selectedWordId: wordId,
      questionIndex: currentIndex,
      ...(remembered === undefined ? {} : { questionType: "self_review" as const, remembered }),
    });
    // One sentence per practice session keeps the lesson about its words.
    if (variant === "practice" && right && sentenceCatalogue.data && shownSentences.current.size === 0) {
      const learned = new Set(questions
        .filter((question) => savedAnswers[question.word.id] === question.word.id)
        .map((question) => question.word.word));
      const eligible = sentenceUnlockedBy(sentenceCatalogue.data.exercises, currentQuestion.word.id, learned, shownSentences.current);
      if (eligible) {
        shownSentences.current.add(eligible.id);
        setNextSentence(eligible);
      }
    }
  }

  async function nextQuestion(nextIndex = currentIndex + 1, afterSentence = false) {
    if (!answered || isSaving) return;
    if (nextSentence && !afterSentence) {
      setShowSentence(true);
      return;
    }
    setShowSentence(false);
    setNextSentence(null);
    if (nextIndex >= questions.length) {
      prepareFeedbackSound(soundEnabled, soundVolume);
      const nextAnswers = answers;
      const finalMissedWords = questions
        .filter(
          (question) =>
            nextAnswers[question.word.id] !== question.word.id,
        )
        .map((question) => question.word);

      const finalScore = questions.length - finalMissedWords.length;

      setIsSaving(true);
      setSaveError(null);
      try {
        // Every answer must be stored before the lesson can be completed.
        await saveQueue.current!.flush();
        const completed = await onFinish?.({
          score: finalScore,
          total: questions.length,
          missedWords: finalMissedWords,
        });
        if (completed && completed.pending) setPendingIds(completed.pending);
        setLessonCompleted(Boolean(completed && completed.lessonCompleted));
        setResultSaved(Boolean(completed && completed.saved));
        setFinished(true);
        if (!completed || !completed.pending?.length) {
          playFeedbackSound("complete", soundEnabled, soundVolume);
          playFeedbackHaptic("complete", hapticsEnabled);
        }
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Unable to complete this lesson.");
      } finally {
        setIsSaving(false);
      }

      return;
    }

    setReaction(null);
    setReadInstead(null);
    setRevealed(false);
    setCurrentIndex(nextIndex);
  }

  function restartQuiz() {
    setCurrentIndex(0);
    setAnswers({});
    setFinished(false);
    setLessonCompleted(false);
    setResultSaved(false);
    setReaction(null);
  }


  if (!questions.length) {
    return <div className="fidel-study"><section className="study-milestone"><NoelAside step={1}>Your first practice will be here once you have words to learn.</NoelAside><h1>Nothing to practise yet</h1><p>Explore some words before starting your practice.</p><button type="button" className="study-primary" onClick={onBack}>Back to learning</button></section></div>;
  }

  // Saved lessons have a pass mark; the quiz and preview flows do not.
  const passMarkApplies = variant === "practice" && Boolean(onAnswer);
  if (finished && passMarkApplies) {
    const passed = hasPassed(score, questions.length);
    const mayContinue = passed || retryCleared;
    const remaining = pendingIds ? missedWords.filter(word => pendingIds.includes(word.id)) : missedWords;
    const missedCount = remaining.length === 1 ? "1 word" : `${remaining.length} words`;
    const copy = lessonFeedback(score, questions.length, mayContinue ? 0 : remaining.length, retryCleared, lessonCompleted);
    if (retrying) {
      return <RetryRound missedWords={remaining} choicePool={[...questions.map(({ word }) => word), ...(choiceWords ?? [])]} category={category}
        soundEnabled={soundEnabled} soundVolume={soundVolume} hapticsEnabled={hapticsEnabled}
        onSave={passed ? undefined : async retryWordId => {
          const result = await onFinish?.({ score, total: questions.length, missedWords, retryWordId });
          if (!result?.saved) throw new Error("Unable to save your retry.");
          setLessonCompleted(Boolean(result.lessonCompleted));
          setPendingIds(result.pending ?? []);
          return !result.pending?.length;
        }}
        onExit={() => setRetrying(false)} onDone={() => { setRetrying(false); setRetryCleared(true); }} />;
    }
    const covered = Math.max(0, lessonWordCount - remainingWordCount);
    return <div className="fidel-study"><section className="study-milestone lesson-report">
      <div className="report-heading">
        <div><strong className="report-topic">{topicLabel(category)}</strong>
          <h1>{copy.title}</h1><p role="status">{copy.detail}</p></div>
        <span className="report-noel" aria-hidden="true"><NoelGuide step={mayContinue ? 5 : 1} /></span>
      </div>
      <dl className="study-results">
        <div><dt>First score</dt><dd>{accuracy}%</dd></div>
        <div><dt>Correct</dt><dd>{score}/{questions.length}</dd></div>
        <div><dt>{retryCleared ? "Fixed" : "To revisit"}</dt><dd>{retryCleared ? missedWords.length : remaining.length}</dd></div>
      </dl>
      {lessonWordCount > 0 && <div className="report-coverage">
        <div><strong>Lesson progress</strong><span>{covered} of {lessonWordCount} words</span></div>
        <progress aria-label="Lesson progress" className="study-progress" value={covered} max={lessonWordCount} />
        {!mayContinue && <small>This session counts after you finish the retry.</small>}
      </div>}
      {remaining.length > 0 && !retryCleared && <section className="study-missed"><h2>{passed ? "Words to revisit" : "Practise these words"}</h2><ul>{remaining.map((word) => <li key={word.id}><strong lang={languageCode}>{word.word}</strong><span>{word.meaning}{word.amharic && <span lang="am">{word.amharic}</span>}</span></li>)}</ul></section>}
      <div className="study-milestone-actions">
        {!mayContinue && <button type="button" className="study-primary" onClick={() => setRetrying(true)}><RotateCcw size={16} aria-hidden="true" />Retry {missedCount}</button>}
        {mayContinue && remainingWordCount > 0 && onContinue && <button type="button" className="study-primary" onClick={onContinue}>Continue lesson ({remainingWordCount} left)<ArrowRight size={18} aria-hidden="true" /></button>}
        {passed && !retryCleared && missedWords.length > 0 && <button type="button" className="study-secondary" onClick={() => setRetrying(true)}><RotateCcw size={16} aria-hidden="true" />Retry {missedCount}</button>}
        <button type="button" className={mayContinue && remainingWordCount === 0 ? "study-primary" : "study-text-button"} onClick={onBack}>{mayContinue ? "Back to learning" : "Save and exit"}</button>
      </div>
    </section></div>;
  }

  if (finished) {
    return <div className={"fidel-study" + (variant === "quiz" ? " is-quiz" : "")}><section className="study-milestone">
      {variant !== "quiz" && lessonCompleted
        ? <div className="study-lesson-noel"><span className="study-lesson-noel-figure" aria-hidden="true"><NoelGuide step={5} /></span><p><strong>Noel</strong>{lessonCompleteLine(topicLabel(category), lessonWordCount)}</p></div>
        : <NoelAside step={5} className="study-result-noel">{variant === "quiz" ? resultSaved ? "Your quiz is saved. Come back when more words are ready." : "You finished this quiz." : resultSaved ? "This practice is saved. Keep going when you’re ready." : "Practice finished. Keep going when you’re ready."}</NoelAside>}
      <h1>{variant === "quiz" ? "Quiz complete." : lessonCompleted ? "Lesson complete." : score === questions.length ? "Every word remembered." : "A little more familiar."}</h1>
      <p>{variant === "quiz" ? score === questions.length ? "A perfect score. You remembered every word." : resultSaved ? "Your score is saved. Words you missed will return for another quiz." : "Words you missed are listed below." : score === questions.length ? "You recalled every word in this practice." : "Keep coming back. Familiarity grows with practice."}</p>
      <dl className="study-results"><div><dt>Correct</dt><dd>{score}/{questions.length}</dd></div><div><dt>Accuracy</dt><dd>{accuracy}%</dd></div><div><dt>To revisit</dt><dd>{missedWords.length}</dd></div></dl>
      {missedWords.length > 0 && <section className="study-missed"><h2>Words to revisit</h2><ul>{missedWords.map((word) => <li key={word.id}><strong>{word.word}</strong><span>{word.meaning}<span lang="am">{word.amharic ?? "Amharic translation unavailable"}</span></span></li>)}</ul></section>}
      <div className="study-milestone-actions">
        {remainingWordCount > 0 && onContinue && <button type="button" className="study-primary" onClick={onContinue}>Continue lesson ({remainingWordCount} left)<ArrowRight size={18} aria-hidden="true" /></button>}
        {missedWords.length > 0 && onRetryMissed && <button type="button" className="study-secondary" onClick={() => onRetryMissed(missedWords)}><RotateCcw size={16} aria-hidden="true" />Practise missed words</button>}
        {!onAnswer && <button type="button" className="study-secondary" onClick={restartQuiz}>Try again</button>}
        <button type="button" className="study-secondary" onClick={onBack}>{variant === "quiz" ? "Back to review" : "Back to learning"}</button>
      </div>
    </section></div>;
  }

  if (!currentQuestion) return null;

  const saveNotice = <>
    {saveState.failed > 0 && !saveError && <p className="study-error" role="alert">
      {saveState.failed === 1 ? "An answer hasn't been saved yet." : `${saveState.failed} answers haven't been saved yet.`} {saveState.error}{" "}
      <button type="button" className="study-text-button" onClick={() => saveQueue.current!.retryFailed()}>Try again</button>
    </p>}
    {saveError && <p className="study-error" role="alert">{saveError}</p>}
  </>;

  if (showSentence && nextSentence) {
    return <SentenceRound key={nextSentence.id} exercise={nextSentence} character={companion} onContinue={() => void nextQuestion(currentIndex + 1, true)} />;
  }

  const matching = matchingIndices(questions.map(question => question.word), variant);
  if (matching.includes(currentIndex)) {
    const roundWords = matching.map(index => questions[index].word);
    const nextIndex = matching[matching.length - 1] + 1;
    return <div className={"fidel-study" + (variant === "quiz" ? " is-quiz" : "")}>
      <header className="study-header"><button type="button" className="study-text-button" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />{variant === "quiz" ? "Save & exit quiz" : "Exit practice"}</button><span>{topicLabel(category)}</span></header>
      <div className="study-progress-label"><h1>Match the pairs</h1><span>{Object.keys(answers).length} / {questions.length} answered</span></div>
      <progress className="study-progress" value={Object.keys(answers).length} max={questions.length} aria-label={variant === "quiz" ? "Saved quiz answers" : "Saved practice answers"} />
      <MatchingRound words={roundWords} soundEnabled={soundEnabled} soundVolume={soundVolume} hapticsEnabled={hapticsEnabled} initialAnswers={Object.fromEntries(roundWords.filter(word => word.id in answers).map(word => [word.id, answers[word.id] === word.id]))}
        isCompleting={isSaving} continueLabel={nextIndex >= questions.length ? variant === "quiz" ? "Finish quiz" : "See my results" : variant === "quiz" ? "Continue quiz" : "Continue practice"}
        onAnswer={async (wordId, selectedWordId) => {
          const questionIndex = questions.findIndex(question => question.word.id === wordId);
          if (questionIndex < 0) throw new Error("This word is no longer in the practice session.");
          setAnswers(previous => ({ ...previous, [wordId]: selectedWordId }));
          saveInBackground({ questionId: wordId, wordId, selectedWordId, questionIndex, questionType: "matching" });
        }}
        onComplete={() => nextQuestion(nextIndex)} />
      {saveNotice}
    </div>;
  }

  if (variant === "practice" && currentQuestion.options.length < 2) {
    return <div className="fidel-study">
      <header className="study-header"><button type="button" className="study-text-button" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Exit practice</button><span>{topicLabel(category)}</span></header>
      <div className="study-progress-label"><h1>Recall this word</h1><span>{currentIndex + 1} of {questions.length}</span></div>
      <progress className="study-progress" value={currentIndex + 1} max={questions.length} aria-label="Practice progress" />
      <div className="study-feedback-space" aria-live="polite">{answered && <TeacherFeedback event={reaction ?? { id: currentQuestion.word.id, outcome: correct ? "correct" : "incorrect", turn: 0 }} animate={reaction !== null}><p>{currentQuestion.word.meaning} — <strong>{currentQuestion.word.word}</strong></p></TeacherFeedback>}</div>
      <section className="study-question"><p>Think of the word for this meaning before you reveal it.</p><dl className="study-translations"><div><dt>English</dt><dd>{currentQuestion.word.meaning}</dd></div><div><dt>Amharic</dt><dd lang="am">{currentQuestion.word.amharic ?? "Translation unavailable"}</dd></div></dl></section>
      {!revealed && !answered ? <button type="button" className="study-primary" onClick={() => setRevealed(true)}>Reveal word</button> : <section className="study-question"><strong>{currentQuestion.word.word}</strong>{currentQuestion.word.transliteration && <p>{currentQuestion.word.transliteration}</p>}</section>}
      {revealed && !answered && <div className="study-practice-actions"><button type="button" className="study-secondary" disabled={isSaving} onClick={() => void selectAnswer(currentQuestion.word.id, false)}>Need another look</button><button type="button" className="study-primary" disabled={isSaving} onClick={() => void selectAnswer(currentQuestion.word.id, true)}>I remembered</button></div>}
      {answered && <div className="study-practice-actions"><button type="button" className="study-primary" disabled={isSaving} onClick={() => void nextQuestion()}>{currentIndex === questions.length - 1 ? "See my results" : "Continue"}<ArrowRight size={18} aria-hidden="true" /></button></div>}
      {saveNotice}
    </div>;
  }

  return <div className={"fidel-study" + (variant === "quiz" ? " is-quiz" : "")}>
    <header className="study-header"><button type="button" className="study-text-button" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />{variant === "quiz" ? "Save & exit quiz" : "Exit practice"}</button><span>{topicLabel(category)}</span></header>
    <div className="study-progress-label"><h1>{listening ? "Listening challenge" : variant === "quiz" ? "Choose the right word" : "Find the matching word"}</h1><span>{variant === "quiz" ? "Question " : ""}{currentIndex + 1} of {questions.length}</span></div>
    <progress className="study-progress" value={variant === "quiz" ? Object.keys(answers).length : currentIndex + 1} max={questions.length} aria-label={variant === "quiz" ? "Quiz progress" : "Practice progress"} />
    <div className="study-feedback-space" aria-live="polite" aria-atomic="true">
      {answered && <TeacherFeedback event={reaction ?? { id: currentQuestion.word.id, outcome: correct ? "correct" : "incorrect", turn: 0 }} animate={reaction !== null} character={listening ? companion : undefined}>
        <p>{currentQuestion.word.meaning} — <strong>{currentQuestion.word.word}</strong></p>
        <p lang="am">{currentQuestion.word.amharic ?? "Amharic translation unavailable"}</p>
      </TeacherFeedback>}
    </div>
    {listening ? !answered && <ListeningPrompt key={currentQuestion.word.id} word={currentQuestion.word} character={companion} onAudioUnavailable={() => setReadInstead(currentQuestion.word.id)} /> : <section className="study-question" aria-label="Word to translate">
      <dl className="study-translations"><div><dt>English</dt><dd>{currentQuestion.word.meaning}</dd></div><div><dt>Amharic</dt><dd lang="am">{currentQuestion.word.amharic ?? "Translation unavailable"}</dd></div></dl>
    </section>}
    <div className="study-options" role="group" aria-label={listening ? "Choose the meaning you heard" : "Choose the matching word"}>
      {currentQuestion.options.map((option, index) => {
        const isCorrect = option.id === currentQuestion.word.id;
        const isSelected = selectedId === option.id;
        const status = answered && isCorrect ? " is-correct" : answered && isSelected ? " is-incorrect" : "";
        return <button type="button" key={option.id} disabled={answered || isSaving} onClick={() => void selectAnswer(option.id)} className={"study-option" + status}>
          <span className="study-option-letter">{String.fromCharCode(65 + index)}</span><span>{listening ? <><strong>{option.meaning}</strong><small lang="am">{option.amharic ?? "Amharic translation unavailable"}</small></> : option.word}</span>
          {answered && isCorrect && <Check size={20} aria-label="Correct answer" />}
          {answered && isSelected && !isCorrect && <X size={20} aria-label="Incorrect answer" />}
        </button>;
      })}
    </div>
    <div className="study-practice-actions">
      <span className="study-save-status" role="status">{isSaving ? <><LoaderCircle size={18} className="study-spinner" aria-hidden="true" /><span className="sr-only">Saving your results</span></> : variant === "quiz" && answered && !saveState.failed ? saveState.pending ? "Saving…" : "Answer saved" : null}</span>
      <button type="button" className="study-primary" disabled={!answered || isSaving} onClick={() => void nextQuestion()}>{currentIndex === questions.length - 1 ? variant === "quiz" ? "Finish quiz" : "See my results" : variant === "quiz" ? "Next question" : "Continue"}<ArrowRight size={18} aria-hidden="true" /></button>
    </div>
    {saveNotice}

  </div>;
}
