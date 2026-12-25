import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { answerRetry, retryFinished, startRetryRound } from "@/lib/pass-mark";
import { playFeedbackSound } from "@/lib/feedback-sounds";
import { playFeedbackHaptic } from "@/lib/feedback-haptics";
import type { FlashcardWord } from "./Flashcard";
import { choiceOptions, shuffleExercise } from "./exercise-plan";
import { TeacherFeedback } from "./TeacherFeedback";
import { t } from "@/i18n/translate";
import { topicText } from "@/i18n/labels";
import { MeaningOrder } from "@/i18n/parts";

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
 * Practice-only retry of missed words: a wrong answer comes back at the end.
 * Nothing here is saved, so the first answers keep counting for scores and reviews.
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

  // Same layout as a normal practice question, so retrying feels like practice.
  return <div className="fidel-study">
    <header className="study-header"><button type="button" className="study-text-button" onClick={onExit}><ArrowLeft size={18} aria-hidden="true" />{t("Back to results")}</button><span>{topicText(category)}</span></header>
    <div className="study-progress-label"><h1>{t("Find the matching word")}</h1><span>{t("{fixed} of {count}", { fixed, count: missedWords.length })}</span></div>
    <progress className="study-progress" value={fixed} max={missedWords.length} aria-label={t("Missed words fixed")} />
    <div className="study-feedback-space" aria-live="polite" aria-atomic="true">
      {answered && <TeacherFeedback event={{ id: `${word.id}-${round.turn}`, outcome: correct ? "correct" : "incorrect", turn: round.turn }}>
        <p>{word.meaning} — <strong>{word.word}</strong></p>
        <p lang="am">{word.amharic ?? t("Amharic translation unavailable")}</p>
      </TeacherFeedback>}
    </div>
    <section className="study-question" aria-label={t("Word to translate")}>
      <dl className="study-translations"><MeaningOrder amharic={word.amharic}><div><dt>{t("English")}</dt><dd>{word.meaning}</dd></div><div><dt>{t("Amharic")}</dt><dd lang="am">{word.amharic ?? t("Translation unavailable")}</dd></div></MeaningOrder></dl>
    </section>
    <div className="study-options" role="group" aria-label={t("Choose the matching word")}>
      {options.map((option, index) => {
        const isCorrect = option.id === word.id;
        const isSelected = selectedId === option.id;
        const status = answered && isCorrect ? " is-correct" : answered && isSelected ? " is-incorrect" : "";
        return <button type="button" key={option.id} disabled={answered} onClick={() => choose(option.id)} className={"study-option" + status}>
          <span className="study-option-letter">{String.fromCharCode(65 + index)}</span><span>{option.word}</span>
          {answered && isCorrect && <Check size={20} aria-label={t("Correct answer")} />}
          {answered && isSelected && !isCorrect && <X size={20} aria-label={t("Incorrect answer")} />}
        </button>;
      })}
    </div>
    <div className="study-practice-actions">
      <span className="study-save-status" />
      <button type="button" className="study-primary" disabled={!answered} onClick={next}>{round.queue.length === 1 && correct ? t("See my results") : t("Continue")}<ArrowRight size={18} aria-hidden="true" /></button>
    </div>
  </div>;
}
