import assert from "node:assert/strict";
import test from "node:test";
import { quizAvailability, reviewAction } from "../src/review/review-overview-state.ts";

test("an in-progress manual review can resume even if its queue is now empty", () => {
  assert.equal(reviewAction({ active_session: {}, queue: [] }), "Continue review");
  assert.equal(reviewAction({ active_session: null, queue: [{}] }), "Start review");
  assert.equal(reviewAction({ active_session: null, queue: [] }), "Explore lessons");
});

test("a new quiz requires two scheduled words and caps the ready count at ten", () => {
  assert.deepEqual(quizAvailability({ scheduled_count: 1, due_count: 1 }), {
    canStart: false, count: 1, enoughWords: false,
  });
  assert.deepEqual(quizAvailability({ scheduled_count: 15, due_count: 15 }), {
    canStart: true, count: 10, enoughWords: true,
  });
});

test("a saved quiz shows remaining questions and can resume before more words are due", () => {
  const data = { active_session: { total_count: 5, answers: [{}, {}] }, due_count: 0, scheduled_count: 1 };
  assert.equal(quizAvailability(data).count, 3);
  assert.equal(quizAvailability(data).canStart, true);
});
