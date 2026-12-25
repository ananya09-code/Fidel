import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/lesson-path.ts", import.meta.url), "utf8");
const exports = {};
new Function("exports", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(exports);
const { lessonPathState, homeNextLesson } = exports;

const names = ["greetings", "numbers", "body", "animals", "adjectives"];
const path = { levels: [{ lessons: names.slice(0, 3).map((id) => ({ id })) }, { lessons: names.slice(3).map((id) => ({ id })) }] };
const progress = (values = {}) => ({ completed_lesson_keys: [], practiced_word_ids_by_lesson: {}, in_progress: [], ...values });
const states = (values) => { const { stateOf } = lessonPathState(path, progress(values)); return names.map(stateOf); };

test("a new learner starts at the first lesson with the rest locked", () => {
  assert.deepEqual(states(), ["active", "locked", "locked", "locked", "locked"]);
});

test("a lesson practised in part is next, and earlier lessons are open", () => {
  assert.deepEqual(states({ practiced_word_ids_by_lesson: { body: ["w1"] } }), ["open", "open", "active", "locked", "locked"]);
});

test("a session in progress is resumed before anything else", () => {
  const value = { practiced_word_ids_by_lesson: { numbers: ["w1"] }, in_progress: [{ lesson_key: "body" }] };
  assert.deepEqual(states(value), ["open", "open", "active", "locked", "locked"]);
});

test("lessons finished under an older order stay done and lock nothing before them", () => {
  assert.deepEqual(states({ completed_lesson_keys: ["adjectives"], practiced_word_ids_by_lesson: { adjectives: ["w1"] } }),
    ["active", "open", "open", "open", "done"]);
});

test("nothing is next once every lesson is finished, and removed lessons are ignored", () => {
  const { next, attempt } = lessonPathState(path, progress({ completed_lesson_keys: names, in_progress: [{ lesson_key: "gone" }] }));
  assert.equal(next, undefined);
  assert.equal(attempt, undefined);
});

test("Home suggests the next lesson only once the learner has started", () => {
  assert.equal(homeNextLesson(path, progress()), undefined);
  assert.equal(homeNextLesson({ levels: [] }, progress({ completed_lesson_keys: ["gone"] })), undefined);
  assert.equal(homeNextLesson(path, progress({ completed_lesson_keys: ["greetings"] })).id, "numbers");
  assert.deepEqual(homeNextLesson(path, progress({ completed_lesson_keys: names })), { kind: "complete" });
});
