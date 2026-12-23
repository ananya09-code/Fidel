import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { answerRetry, retryFinished, startRetryRound } from "@/lib/pass-mark";
import { playFeedbackSound } from "@/lib/feedback-sounds";
import { playFeedbackHaptic } from "@/lib/feedback-haptics";
import type { FlashcardWord } from "./Flashcard";
import { choiceOptions, shuffleExercise } from "./exercise-plan";

type RetryRoundProps = {
  missedWords: FlashcardWord[];
  /** The practice session's words and saved choices, used for wrong options. */
  choicePool: FlashcardWord[];
  soundEnabled: boolean;
  soundVolume: number;
  hapticsEnabled: boolean;
  onExit: () => void;
  onDone: () => void;
};

/**
 * Practice-only retry of missed words: a wrong answer comes back at the end.
 * Nothing here is saved, so the first answers keep counting for scores and reviews.
 */
export function RetryRound({ missedWords, choicePool, soundEnabled, soundVolume, hapticsEnabled, onExit, onDone }: RetryRoundProps) {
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
  const fixed = round.cleared.length + (answered && correct ? 1 : 0);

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

  return <div className="fidel-study is-retry">
    <header className="study-header"><button type="button" className="study-text-button" onClick={onExit}><ArrowLeft size={18} aria-hidden="true" />Back</button></header>
    <div className="study-progress-label"><h1>Retry</h1><span>{fixed} / {missedWords.length}</span></div>
    <progress className="study-progress" value={fixed} max={missedWords.length} aria-label="Missed words fixed" />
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
      <span className="study-save-status" />
      <button type="button" className="study-primary" disabled={!answered} onClick={next}>Next<ArrowRight size={18} aria-hidden="true" /></button>
    </div>
  </div>;
}
