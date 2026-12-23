/**
 * The lesson pass mark, shared by web and mobile.
 *
 * A practice round below the mark asks the learner to retry the words they
 * missed before continuing. Retry answers are practice only and are never
 * saved, so a missed word still counts as missed for reviews and scores.
 */
export const PASS_MARK_PERCENT = 70;

/** Correct answers needed to pass a round of `total` questions. */
export function passMarkFor(total: number): number {
  return Math.ceil((total * PASS_MARK_PERCENT) / 100);
}

export function hasPassed(correct: number, total: number): boolean {
  return total <= 0 || correct >= passMarkFor(total);
}

export type RetryRound = {
  /** Word ids still to answer; the first one is asked next. */
  queue: string[];
  /** Word ids answered correctly in this retry round. */
  cleared: string[];
  /** Questions asked so far, so a repeated word gets fresh option order. */
  turn: number;
};

export function startRetryRound(wordIds: string[]): RetryRound {
  return { queue: [...new Set(wordIds)], cleared: [], turn: 0 };
}

/** A correct answer clears the word; a wrong one sends it to the end. */
export function answerRetry(round: RetryRound, correct: boolean): RetryRound {
  const [current, ...rest] = round.queue;
  if (current === undefined) return round;
  return correct
    ? { queue: rest, cleared: [...round.cleared, current], turn: round.turn + 1 }
    : { queue: [...rest, current], cleared: round.cleared, turn: round.turn + 1 };
}

export function retryFinished(round: RetryRound): boolean {
  return round.queue.length === 0;
}

/** The words that the results screen asks about, in learner-facing text. */
export function roundResultCopy(correct: number, total: number, retried: boolean) {
  const missed = total - correct;
  if (retried) {
    return {
      title: "You got them all.",
      detail: "Every missed word is right now. They’ll come back in your reviews to help them stick.",
    };
  }
  if (correct === total) {
    return { title: "Every word remembered.", detail: "You recalled every word in this practice." };
  }
  if (hasPassed(correct, total)) {
    return { title: "You passed.", detail: `${correct} of ${total} right. You can go over the ${missed === 1 ? "word" : `${missed} words`} you missed, or keep going.` };
  }
  return {
    title: `Let’s fix ${missed === 1 ? "this word" : `these ${missed}`} first.`,
    detail: `${correct} of ${total} right. You need ${passMarkFor(total)} to pass. Look over the answers, then get the missed ${missed === 1 ? "word" : "words"} right to keep going.`,
  };
}
