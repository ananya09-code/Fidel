import assert from "node:assert/strict";
import test from "node:test";
import { clampTrim, trimIsValid } from "../src/trim.ts";

test("a trim must keep 0.2 to 30 seconds inside the clip and change something", () => {
  assert.equal(trimIsValid(0, 2, 2), false, "keeping the whole clip changes nothing");
  assert.equal(trimIsValid(0.3, 2, 2), true);
  assert.equal(trimIsValid(0, 1.5, 2), true);
  assert.equal(trimIsValid(1, 1.1, 2), false, "shorter than 0.2 s");
  assert.equal(trimIsValid(0, 2.5, 2), false, "past the end");
  assert.equal(trimIsValid(0.5, 31, 40), false, "longer than 30 s");
  assert.equal(trimIsValid(0.2, 1, 0), false, "unknown length");
});

test("nudging keeps the edges in order and inside the clip", () => {
  assert.deepEqual(clampTrim(-0.05, 2, 2), { start: 0, end: 2 });
  assert.deepEqual(clampTrim(0, 2.05, 2), { start: 0, end: 2 });
  assert.deepEqual(clampTrim(1.95, 2, 2), { start: 1.8, end: 2 });
  assert.deepEqual(clampTrim(1, 1.05, 2), { start: 0.85, end: 1.05 });
});
