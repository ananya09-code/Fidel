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

/** Short results-screen copy. `detail` is null when the title says enough. */
export function roundResultCopy(correct: number, total: number, retried: boolean): { title: string; detail: string | null } {
  const missed = total - correct;
  if (retried) return { title: "All fixed.", detail: null };
  if (correct === total) return { title: "Every word remembered.", detail: null };
  if (hasPassed(correct, total)) return { title: "You passed.", detail: null };
  return { title: `Let’s fix ${missed === 1 ? "this word" : `these ${missed}`}.`, detail: `You need ${passMarkFor(total)} of ${total} to pass.` };
}
