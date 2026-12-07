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
