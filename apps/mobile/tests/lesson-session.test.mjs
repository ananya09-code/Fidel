import assert from "node:assert/strict";
import test from "node:test";
import { availableLessonWords, firstUnansweredWord, lessonAnswerFeedback, mayFinishLesson } from "../src/lesson/lesson-session-state.ts";
import { choiceOptions, listeningIndices, matchingIndices, restoredMatches } from "../../web/src/components/learn-ui/lesson/exercise-plan.ts";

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

test("repeating a finished lesson keeps every word after leaving midway", () => {
  const words = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const practiced = new Set(["a", "b", "c"]);
  const answers = [{ question_id: "a", is_correct: true }];
  assert.deepEqual(availableLessonWords(words, practiced), words);
  assert.deepEqual(availableLessonWords(words, practiced, { answers }), words);
  assert.equal(firstUnansweredWord(availableLessonWords(words, practiced, { answers }), answers), 1);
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

test("teacher feedback uses the saved result and continues the streak across a resume", () => {
  const answers = [
    { question_id: "first", is_correct: true },
    { question_id: "missed", is_correct: false },
    { question_id: "third", is_correct: true },
    { question_id: "fourth", is_correct: true },
  ];
  assert.deepEqual(lessonAnswerFeedback("fourth", answers), { id: "fourth", outcome: "correct", turn: 4, streak: 2 });
  assert.equal(lessonAnswerFeedback("missed", answers)?.outcome, "incorrect");
  assert.equal(lessonAnswerFeedback("unsaved", answers), undefined);
});

test("a restored matching round reopens pairs the learner got wrong", () => {
  const matched = restoredMatches({ a: true, b: false, c: true });
  assert.deepEqual([...matched].sort(), ["a", "c"]);
  assert.equal(matched.has("b"), false);
  assert.equal(restoredMatches({}).size, 0);
});
