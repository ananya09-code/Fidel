/**
 * The lesson pass mark, shared by web and mobile.
 *
 * A practice round below the mark asks the learner to retry the words they
 * missed before continuing. Successful retries are checkpointed separately
 * so a missed word still counts as missed for reviews and scores.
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

/** Only the original score determines a pass. Clearing retries unlocks progress. */
export function lessonFeedback(correct: number, total: number, pending: number, retried: boolean, complete: boolean) {
  if (pending > 0) return {
    title: "Session finished",
    detail: `You needed ${passMarkFor(total)} of ${total} to pass. Get ${pending === 1 ? "the last word" : `these ${pending} words`} right to continue.`,
  };
  const reminder = complete ? " Keep reviewing to build mastery." : "";
  if (retried) return {
    title: complete ? "Lesson complete!" : "Retry complete!",
    detail: "You got every missed word right. Your first score stays the same." + reminder,
  };
  return {
    title: complete ? "Lesson complete!" : "Session passed!",
    detail: (correct === total ? "You got every word right on your first try."
      : "You passed. You can practise the missed words now or keep going.") + reminder,
  };
}
