import assert from "node:assert/strict";
import { test } from "node:test";

import { deckReducer, initialDeckState, learnedWordsLabel, shuffleIds } from "../src/lib/review-deck.ts";

const synced = deckReducer(initialDeckState, { type: "sync", ids: ["a", "b", "c"] });

test("sync keeps the current order and appends new words", () => {
  assert.deepEqual(synced.order, ["a", "b", "c"]);
  const shuffled = { ...synced, order: ["c", "a", "b"] };
  const more = deckReducer(shuffled, { type: "sync", ids: ["a", "b", "c", "d"] });
  assert.deepEqual(more.order, ["c", "a", "b", "d"]);
  assert.equal(deckReducer(more, { type: "sync", ids: ["a", "b", "c", "d"] }), more);
});

test("sync drops removed words and keeps the index in range", () => {
  const atEnd = { ...synced, index: 3 };
  const smaller = deckReducer(atEnd, { type: "sync", ids: ["a"] });
  assert.deepEqual(smaller.order, ["a"]);
  assert.equal(smaller.index, 1);
});

test("each card keeps its own hidden meaning", () => {
  const hidden = deckReducer(synced, { type: "toggleMeaning" });
  assert.deepEqual(hidden.hidden, ["a"]);
  const next = deckReducer(hidden, { type: "next" });
  assert.equal(next.index, 1);
  assert.equal(next.direction, "next");
  assert.deepEqual(next.hidden, ["a"], "the next card is not affected");
  const back = deckReducer(next, { type: "previous" });
  assert.equal(back.direction, "previous");
  assert.deepEqual(back.hidden, ["a"], "a card stays hidden when you come back to it");
  assert.deepEqual(deckReducer(back, { type: "toggleMeaning" }).hidden, []);
  assert.deepEqual(deckReducer(hidden, { type: "sync", ids: ["b", "c"] }).hidden, []);
});

test("next and previous stop at the ends", () => {
  assert.equal(deckReducer(synced, { type: "previous" }), synced);
  let state = synced;
  for (let step = 0; step < 5; step += 1) state = deckReducer(state, { type: "next" });
  assert.equal(state.index, 3);
  assert.equal(deckReducer(state, { type: "toggleMeaning" }), state);
  assert.equal(deckReducer(state, { type: "restart" }).index, 0);
});

test("shuffle is seeded, keeps every word and starts over", () => {
  const ids = Array.from({ length: 20 }, (_, index) => `w${index}`);
  assert.deepEqual(shuffleIds(ids, 7), shuffleIds(ids, 7));
  assert.notDeepEqual(shuffleIds(ids, 7), shuffleIds(ids, 8));
  assert.deepEqual([...shuffleIds(ids, 7)].sort(), [...ids].sort());
  assert.notDeepEqual(shuffleIds(["x", "y"], 1), ["x", "y"]);
  for (let seed = 0; seed < 50; seed += 1) assert.notEqual(shuffleIds(ids, seed)[0], ids[0]);
  const moved = deckReducer(deckReducer(synced, { type: "toggleMeaning" }), { type: "next" });
  const shuffled = deckReducer(moved, { type: "shuffle", seed: 3 });
  assert.equal(shuffled.index, 0);
  assert.deepEqual(shuffled.hidden, ["a"]);
  assert.equal(shuffled.shuffleCount, 1);
});

test("count labels", () => {
  assert.equal(learnedWordsLabel(1), "1 word learned");
  assert.equal(learnedWordsLabel(1432), "1,432 words learned");
});
