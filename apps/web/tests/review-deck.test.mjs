import assert from "node:assert/strict";
import { test } from "node:test";

import {
  deckReducer, HIDE_MEANING_KEY, initialDeckState, learnedWordsLabel,
  readHideMeaning, shuffleIds, writeHideMeaning,
} from "../src/lib/review-deck.ts";

const synced = deckReducer(initialDeckState, { type: "sync", ids: ["a", "b", "c"] });

test("sync keeps the current order and appends new words", () => {
  assert.deepEqual(synced.order, ["a", "b", "c"]);
  const shuffled = { ...synced, order: ["c", "a", "b"], shuffleCount: 1 };
  const more = deckReducer(shuffled, { type: "sync", ids: ["a", "b", "c", "d"] });
  assert.deepEqual(more.order, ["c", "a", "b", "d"]);
  assert.equal(deckReducer(more, { type: "sync", ids: ["a", "b", "c", "d"] }), more);
});

test("new words go on top until the learner moves, then at the end", () => {
  assert.deepEqual(deckReducer(synced, { type: "sync", ids: ["new", "a", "b", "c"] }).order, ["new", "a", "b", "c"]);
  const moved = deckReducer(synced, { type: "next" });
  const later = deckReducer(moved, { type: "sync", ids: ["new", "a", "b", "c"] });
  assert.deepEqual(later.order, ["a", "b", "c", "new"]);
  assert.equal(later.index, 1);
});

test("sync drops removed words and keeps the index in range", () => {
  const atEnd = { ...synced, index: 3 };
  const smaller = deckReducer(atEnd, { type: "sync", ids: ["a"] });
  assert.deepEqual(smaller.order, ["a"]);
  assert.equal(smaller.index, 1);
});

test("moving between cards always hides the meaning again", () => {
  const flipped = deckReducer(synced, { type: "flip" });
  assert.equal(flipped.revealed, true);
  const next = deckReducer(flipped, { type: "next" });
  assert.equal(next.index, 1);
  assert.equal(next.revealed, false);
  assert.equal(next.direction, "next");
  const back = deckReducer(deckReducer(next, { type: "flip" }), { type: "previous" });
  assert.equal(back.index, 0);
  assert.equal(back.revealed, false);
  assert.equal(back.direction, "previous");
});

test("next and previous stop at the ends", () => {
  assert.equal(deckReducer(synced, { type: "previous" }), synced);
  let state = synced;
  for (let step = 0; step < 5; step += 1) state = deckReducer(state, { type: "next" });
  assert.equal(state.index, 3);
  assert.equal(deckReducer(state, { type: "flip" }), state);
  assert.equal(deckReducer(state, { type: "restart" }).index, 0);
});

test("shuffle is seeded, keeps every word and starts over", () => {
  const ids = Array.from({ length: 20 }, (_, index) => `w${index}`);
  assert.deepEqual(shuffleIds(ids, 7), shuffleIds(ids, 7));
  assert.notDeepEqual(shuffleIds(ids, 7), shuffleIds(ids, 8));
  assert.deepEqual([...shuffleIds(ids, 7)].sort(), [...ids].sort());
  assert.notDeepEqual(shuffleIds(["x", "y"], 1), ["x", "y"]);
  for (let seed = 0; seed < 50; seed += 1) assert.notEqual(shuffleIds(ids, seed)[0], ids[0]);
  const moved = { ...deckReducer(synced, { type: "next" }), revealed: true };
  const shuffled = deckReducer(moved, { type: "shuffle", seed: 3 });
  assert.equal(shuffled.index, 0);
  assert.equal(shuffled.revealed, false);
  assert.equal(shuffled.shuffleCount, 1);
});

test("the hide meaning preference survives broken storage", () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.equal(readHideMeaning(storage), false);
  writeHideMeaning(storage, true);
  assert.equal(values.get(HIDE_MEANING_KEY), "true");
  assert.equal(readHideMeaning(storage), true);
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); } };
  assert.equal(readHideMeaning(broken), false);
  assert.doesNotThrow(() => writeHideMeaning(broken, true));
  assert.equal(readHideMeaning(undefined), false);
});

test("count labels", () => {
  assert.equal(learnedWordsLabel(1), "1 word learned");
  assert.equal(learnedWordsLabel(1432), "1,432 words learned");
});
