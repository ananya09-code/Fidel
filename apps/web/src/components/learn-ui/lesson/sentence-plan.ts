type SentenceCandidate = {
  id: string;
  locked: boolean;
  completed: boolean;
  tiles: { word_id: string }[];
};

/** Offer one ready sentence that uses the word just answered correctly. */
export function sentenceAfterWord<T extends SentenceCandidate>(
  exercises: T[], wordId: string, shown: ReadonlySet<string>,
): T | undefined {
  return exercises.find((exercise) =>
    !exercise.locked && !exercise.completed && !shown.has(exercise.id)
    && exercise.tiles.some((tile) => tile.word_id === wordId),
  );
}

type CatalogueSentence = SentenceCandidate & { missing_words: string[]; audio_available: boolean };

/**
 * Decide locally whether answering a word correctly unlocks a sentence, so the
 * learner never waits for another request. A sentence qualifies when its only
 * missing words were learned in this session (including the word just answered).
 */
export function sentenceUnlockedBy<T extends CatalogueSentence>(
  exercises: T[], wordId: string, learnedWords: ReadonlySet<string>, shown: ReadonlySet<string>,
): T | undefined {
  return exercises.find((exercise) =>
    !exercise.completed && exercise.audio_available && !shown.has(exercise.id)
    && exercise.tiles.some((tile) => tile.word_id === wordId)
    && exercise.missing_words.every((word) => learnedWords.has(word)),
  );
}

type PracticeSentence = { id: string; locked: boolean; completed: boolean };

/**
 * Choose sentences for a short practice session: the learner's ready sentences,
 * new ones first (in catalogue order), then ones already built for a refresher.
 */
export function pickSentenceSession<T extends PracticeSentence>(exercises: T[], limit = 5): T[] {
  const ready = exercises.filter((exercise) => !exercise.locked);
  return [...ready.filter((exercise) => !exercise.completed), ...ready.filter((exercise) => exercise.completed)].slice(0, limit);
}

/** Sentences the learner can build right now, and how many of those are new to them. */
export function sentenceReadiness(exercises: PracticeSentence[]) {
  const ready = exercises.filter((exercise) => !exercise.locked);
  return { ready: ready.length, fresh: ready.filter((exercise) => !exercise.completed).length };
}

/**
 * Mix the word bank so it never shows the sentence already in order. Tiles are
 * stored in sentence order, so the shuffle is seeded by the exercise id: the
 * bank stays the same across re-renders and reloads of one exercise.
 */
export function bankOrder<T>(tiles: readonly T[], seed: string): T[] {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619) >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const mixed = [...tiles];
  for (let index = mixed.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [mixed[index], mixed[swap]] = [mixed[swap], mixed[index]];
  }
  if (mixed.length > 1 && mixed.every((tile, index) => tile === tiles[index])) mixed.push(mixed.shift()!);
  return mixed;
}
