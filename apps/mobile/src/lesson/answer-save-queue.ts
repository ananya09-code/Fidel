/**
 * Saves practice answers in the background, one at a time and in order.
 *
 * Feedback is shown as soon as the learner answers; the server still scores
 * and stores every answer. Lesson and review answer endpoints are idempotent
 * (a repeated answer does not change the first one), so a network blip or a
 * waking server can be retried safely.
 */
export type SaveTask = () => Promise<unknown>;
export type SaveQueueState = { pending: number; failed: number; error: string | null };

const DEFAULT_DELAYS = [600, 1800, 4000];

/** Network failures, timeouts, rate limits and server errors may pass on retry. */
export function isRetryableSaveError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("status" in error)) return false;
  const status = Number((error as { status: unknown }).status);
  return status === 0 || status === 408 || status === 429 || status >= 500;
}

function messageOf(error: unknown) {
  return error instanceof Error && error.message ? error.message : "Unable to save your answer.";
}

export function createAnswerSaveQueue(options: {
  onChange?: (state: SaveQueueState) => void;
  delays?: number[];
  wait?: (ms: number) => Promise<void>;
} = {}) {
  const delays = options.delays ?? DEFAULT_DELAYS;
  const wait = options.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let chain: Promise<void> = Promise.resolve();
  let pending = 0;
  let error: string | null = null;
  const failed: SaveTask[] = [];
  const emit = () => options.onChange?.({ pending, failed: failed.length, error });

  async function run(task: SaveTask) {
    for (let attempt = 0; ; attempt++) {
      try {
        await task();
        return;
      } catch (reason) {
        if (attempt >= delays.length || !isRetryableSaveError(reason)) throw reason;
        await wait(delays[attempt]);
      }
    }
  }

  function schedule(task: SaveTask) {
    pending++;
    emit();
    chain = chain
      .then(() => run(task))
      .catch((reason: unknown) => {
        failed.push(task);
        error = messageOf(reason);
      })
      .finally(() => {
        pending--;
        emit();
      });
  }

  async function settle() {
    let current: Promise<void>;
    do {
      current = chain;
      await current;
    } while (current !== chain);
  }

  function retryFailed() {
    const tasks = failed.splice(0);
    error = null;
    tasks.forEach(schedule);
    emit();
  }

  return {
    enqueue: schedule,
    retryFailed,
    /** Wait for every answer to be saved, retrying failures once more. */
    async flush() {
      await settle();
      if (failed.length) {
        retryFailed();
        await settle();
      }
      if (failed.length) throw new Error(error ?? "Unable to save your answer.");
    },
  };
}
