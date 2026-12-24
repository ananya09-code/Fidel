import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/pass-mark.ts", import.meta.url), "utf8");
const exports = {};
new Function("exports", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(exports);
const { PASS_MARK_PERCENT, passMarkFor, hasPassed, startRetryRound, answerRetry, retryFinished, lessonFeedback } = exports;

test("the pass mark is 70% of the round, rounded up", () => {
  assert.equal(PASS_MARK_PERCENT, 70);
  assert.equal(passMarkFor(10), 7);
  assert.equal(passMarkFor(5), 4);
  assert.equal(passMarkFor(3), 3);
  assert.equal(passMarkFor(1), 1);
  assert.equal(hasPassed(7, 10), true);
  assert.equal(hasPassed(6, 10), false);
  assert.equal(hasPassed(5, 10), false);
  assert.equal(hasPassed(0, 0), true);
});

test("a wrong retry answer sends the word to the end until every word is right", () => {
  let round = startRetryRound(["harka", "ija", "gurra"]);
  round = answerRetry(round, true);
  assert.deepEqual(round.queue, ["ija", "gurra"]);
  round = answerRetry(round, false);
  assert.deepEqual(round.queue, ["gurra", "ija"]);
  assert.equal(retryFinished(round), false);
  round = answerRetry(round, true);
  round = answerRetry(round, true);
  assert.equal(retryFinished(round), true);
  assert.deepEqual(round.cleared, ["harka", "gurra", "ija"]);
  assert.equal(round.turn, 4);
  assert.deepEqual(answerRetry(round, true), round);
});

test("duplicate missed words are retried once", () => {
  assert.deepEqual(startRetryRound(["a", "a", "b"]).queue, ["a", "b"]);
});

test("session, retry and full lesson outcomes keep first-attempt meaning", () => {
  assert.match(lessonFeedback(10, 10, 0, false, true).detail, /reviewing to build mastery/);
  assert.match(lessonFeedback(2, 3, 1, false, false).detail, /3 of 3/);
  assert.equal(lessonFeedback(6, 10, 4, false, false).title, "Session finished");
  assert.match(lessonFeedback(6, 10, 1, false, false).detail, /last word/);
  assert.equal(lessonFeedback(7, 10, 0, false, false).title, "Session passed!");
  assert.equal(lessonFeedback(6, 10, 0, true, false).title, "Retry complete!");
  assert.equal(lessonFeedback(6, 10, 0, true, true).title, "Lesson complete!");
  assert.match(lessonFeedback(6, 10, 0, true, true).detail, /first score/);
});
