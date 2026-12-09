import assert from "node:assert/strict";
import { test } from "node:test";
import { sentenceAfterWord } from "../src/components/learn-ui/lesson/sentence-plan.ts";

test("offers only a ready, unseen sentence containing the newly learned word", () => {
  const exercises = [
    { id: "waiting", locked: true, completed: false, tiles: [{ word_id: "new" }] },
    { id: "done", locked: false, completed: true, tiles: [{ word_id: "new" }] },
    { id: "other", locked: false, completed: false, tiles: [{ word_id: "other" }] },
    { id: "ready", locked: false, completed: false, tiles: [{ word_id: "old" }, { word_id: "new" }] },
  ];
  assert.equal(sentenceAfterWord(exercises, "new", new Set())?.id, "ready");
  assert.equal(sentenceAfterWord(exercises, "new", new Set(["ready"])), undefined);
});

test("a sentence session offers new ready sentences first, then ones already built", async () => {
  const { pickSentenceSession, sentenceReadiness } = await import("../src/components/learn-ui/lesson/sentence-plan.ts");
  const exercises = [
    { id: "built", locked: false, completed: true },
    { id: "waiting", locked: true, completed: false },
    { id: "new-1", locked: false, completed: false },
    { id: "new-2", locked: false, completed: false },
  ];
  assert.deepEqual(pickSentenceSession(exercises).map((item) => item.id), ["new-1", "new-2", "built"]);
  assert.deepEqual(pickSentenceSession(exercises, 2).map((item) => item.id), ["new-1", "new-2"]);
  assert.deepEqual(pickSentenceSession([{ id: "waiting", locked: true, completed: false }]), []);
  assert.deepEqual(sentenceReadiness(exercises), { ready: 3, fresh: 2 });
});

test("the word bank is mixed, stable for one exercise, and never already in order", async () => {
  const { bankOrder } = await import("../src/components/learn-ui/lesson/sentence-plan.ts");
  const tiles = ["Koottu", "buna", "dhugi"];
  for (const seed of ["a", "b", "c", "exercise-1", "exercise-2", "00000000-0000-0000-0000-000000000000"]) {
    const bank = bankOrder(tiles, seed);
    assert.deepEqual([...bank].sort(), [...tiles].sort());
    assert.notDeepEqual(bank, tiles);
    assert.deepEqual(bankOrder(tiles, seed), bank);
  }
  assert.deepEqual(bankOrder(["only"], "x"), ["only"]);
});
