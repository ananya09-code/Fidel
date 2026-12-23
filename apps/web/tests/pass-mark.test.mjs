import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/pass-mark.ts", import.meta.url), "utf8");
const exports = {};
new Function("exports", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(exports);
const { PASS_MARK_PERCENT, passMarkFor, hasPassed, startRetryRound, answerRetry, retryFinished, roundResultCopy } = exports;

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

test("results copy stays short", () => {
  assert.deepEqual(roundResultCopy(5, 10, false), { title: "Let’s fix these 5.", detail: "You need 7 of 10 to pass." });
  assert.deepEqual(roundResultCopy(2, 3, false), { title: "Let’s fix this word.", detail: "You need 3 of 3 to pass." });
  assert.deepEqual(roundResultCopy(9, 10, false), { title: "You passed.", detail: null });
  assert.deepEqual(roundResultCopy(10, 10, false), { title: "Every word remembered.", detail: null });
  assert.deepEqual(roundResultCopy(5, 10, true), { title: "All fixed.", detail: null });
});
