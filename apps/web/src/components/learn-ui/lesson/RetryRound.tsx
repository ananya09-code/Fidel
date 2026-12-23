import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { topicLabel } from "@/components/homepage-ui/labels";
import { answerRetry, retryFinished, startRetryRound } from "@/lib/pass-mark";
import { playFeedbackSound } from "@/lib/feedback-sounds";
import { playFeedbackHaptic } from "@/lib/feedback-haptics";
import type { FlashcardWord } from "./Flashcard";
import { choiceOptions, shuffleExercise } from "./exercise-plan";
import { TeacherFeedback } from "./TeacherFeedback";

type RetryRoundProps = {
  missedWords: FlashcardWord[];
  /** The practice session's words and saved choices, used for wrong options. */
  choicePool: FlashcardWord[];
  category: string;
  soundEnabled: boolean;
  soundVolume: number;
  hapticsEnabled: boolean;
  onExit: () => void;
  onDone: () => void;
};

/**
 * Practice-only retry of missed words. Nothing here is saved: the first
 * answers keep counting for scores, streaks and reviews.
 */
export function RetryRound({ missedWords, choicePool, category, soundEnabled, soundVolume, hapticsEnabled, onExit, onDone }: RetryRoundProps) {
  const [round, setRound] = useState(() => startRetryRound(missedWords.map((word) => word.id)));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const word = missedWords.find((item) => item.id === round.queue[0]);
  const options = useMemo(
    () => word ? shuffleExercise(choiceOptions(word, missedWords, choicePool), `${word.id}-retry-${round.turn}`) : [],
    [word, missedWords, choicePool, round.turn],
  );

  if (!word) return null;
  const answered = selectedId !== null;
  const correct = selectedId === word.id;

  function choose(optionId: string) {
    if (answered || !word) return;
    setSelectedId(optionId);
    const cue = optionId === word.id ? "correct" : "retry";
    playFeedbackSound(cue, soundEnabled, soundVolume);
    playFeedbackHaptic(cue, hapticsEnabled);
  }

  function next() {
    if (!answered) return;
    const nextRound = answerRetry(round, correct);
    setSelectedId(null);
    if (retryFinished(nextRound)) {
      playFeedbackSound("complete", soundEnabled, soundVolume);
      onDone();
      return;
    }
    setRound(nextRound);
  }

  const lastOne = round.queue.length === 1 && correct;
  return <div className="fidel-study is-retry">
    <header className="study-header"><button type="button" className="study-text-button" onClick={onExit}><ArrowLeft size={18} aria-hidden="true" />Back to results</button><span>{topicLabel(category)}</span></header>
    <div className="study-progress-label"><h1>Retry missed words</h1><span>{round.cleared.length} of {missedWords.length} fixed</span></div>
    <progress className="study-progress" value={round.cleared.length + (answered && correct ? 1 : 0)} max={missedWords.length} aria-label="Missed words fixed" />
    <div className="study-feedback-space" aria-live="polite" aria-atomic="true">
      {answered && <TeacherFeedback event={{ id: `${word.id}-${round.turn}`, outcome: correct ? "correct" : "incorrect", turn: round.turn }}>
        <p>{word.meaning} — <strong>{word.word}</strong></p>
        {!correct && <p>This word will come round again at the end.</p>}
      </TeacherFeedback>}
    </div>
    <section className="study-question" aria-label="Word to translate">
      <dl className="study-translations"><div><dt>English</dt><dd>{word.meaning}</dd></div><div><dt>Amharic</dt><dd lang="am">{word.amharic ?? "Translation unavailable"}</dd></div></dl>
    </section>
    <div className="study-options" role="group" aria-label="Choose the matching word">
      {options.map((option, index) => {
        const isCorrect = option.id === word.id;
        const isSelected = selectedId === option.id;
        const status = answered && isCorrect ? " is-correct" : answered && isSelected ? " is-incorrect" : "";
        return <button type="button" key={option.id} disabled={answered} onClick={() => choose(option.id)} className={"study-option" + status}>
          <span className="study-option-letter">{String.fromCharCode(65 + index)}</span><span>{option.word}</span>
          {answered && isCorrect && <Check size={20} aria-label="Correct answer" />}
          {answered && isSelected && !isCorrect && <X size={20} aria-label="Incorrect answer" />}
        </button>;
      })}
    </div>
    <div className="study-practice-actions">
      <span className="study-save-status">Practice only. Your first score stays as it is.</span>
      <button type="button" className="study-primary" disabled={!answered} onClick={next}>{lastOne ? "Finish" : "Next"}<ArrowRight size={18} aria-hidden="true" /></button>
    </div>
  </div>;
}
