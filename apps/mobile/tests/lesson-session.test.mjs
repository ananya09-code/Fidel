import assert from "node:assert/strict";
import test from "node:test";
import { availableLessonWords, firstUnansweredWord, mayFinishLesson } from "../src/lesson-session-state.ts";
import { choiceOptions, listeningIndices, matchingIndices } from "../../web/src/components/learn-ui/lesson/exercise-plan.ts";

test("resuming keeps the current session's saved words and skips finished sessions' words", () => {
  const words = [{ id: "previous" }, { id: "current" }, { id: "next" }];
  const answers = [{ question_id: "current", is_correct: false }];
  const session = availableLessonWords(words, new Set(["previous", "current"]), { answers });
  assert.deepEqual(session.map(({ id }) => id), ["current", "next"]);
  assert.equal(firstUnansweredWord(session, answers), 1);
  assert.equal(mayFinishLesson(session, { question_count: 2, answers }), false);
  assert.equal(mayFinishLesson(session, { question_count: 2, answers: [...answers, { question_id: "next", is_correct: true }] }), true);
  assert.equal(mayFinishLesson(session.slice(0, 1), { question_count: 2, answers }), false);
});

test("voice-only practice uses recorded words outside the matching round", () => {
  const words = Array.from({ length: 8 }, (_, index) => ({ id: String(index), word: `Word ${index}`, meaning: `Meaning ${index}`,
    audioUrl: index === 1 || index === 3 ? `https://example.test/${index}.mp3` : null }));
  assert.deepEqual(matchingIndices(words, "practice"), [2, 3, 4, 5, 6]);
  assert.deepEqual(listeningIndices(words, "practice"), [1]);
  assert.deepEqual(listeningIndices(words.map((word) => ({ ...word, audioUrl: null })), "practice"), []);
});

test("choice labels are distinct and single-word lessons can use the wider choice pool", () => {
  const target = { id: "1", word: "Akkam", meaning: "Hello" };
  const duplicate = { id: "2", word: " akkam ", meaning: "Another gloss" };
  const sameMeaning = { id: "3", word: "Nagaa", meaning: "hello" };
  const choice = { id: "4", word: "Bishaan", meaning: "Water" };
  assert.deepEqual(choiceOptions(target, [target, duplicate], [sameMeaning, choice]).map(({ id }) => id).sort(), ["1", "4"]);
  assert.deepEqual(choiceOptions(target, [target], []), [target]);
});
