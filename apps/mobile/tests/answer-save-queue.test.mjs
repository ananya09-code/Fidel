import assert from "node:assert/strict";
import { test } from "node:test";
import { createAnswerSaveQueue, isRetryableSaveError } from "../src/lesson/answer-save-queue.ts";

const instant = () => Promise.resolve();
const apiError = (status) => Object.assign(new Error(`status ${status}`), { status });

test("saves answers one at a time, in the order they were given", async () => {
  const order = [];
  const queue = createAnswerSaveQueue({ wait: instant });
  for (const id of ["a", "b", "c"]) {
    queue.enqueue(async () => {
      await new Promise((resolve) => setTimeout(resolve, id === "a" ? 20 : 1));
      order.push(id);
    });
  }
  await queue.flush();
  assert.deepEqual(order, ["a", "b", "c"]);
});

test("retries network and server failures but not rejected answers", async () => {
  assert.equal(isRetryableSaveError(apiError(0)), true);
  assert.equal(isRetryableSaveError(apiError(503)), true);
  assert.equal(isRetryableSaveError(apiError(409)), false);
  assert.equal(isRetryableSaveError(new Error("parse")), false);

  let calls = 0;
  const queue = createAnswerSaveQueue({ wait: instant });
  queue.enqueue(async () => { calls++; if (calls < 3) throw apiError(502); });
  await queue.flush();
  assert.equal(calls, 3);

  let rejected = 0;
  const states = [];
  const strict = createAnswerSaveQueue({ wait: instant, onChange: (state) => states.push(state) });
  strict.enqueue(async () => { rejected++; throw apiError(422); });
  await assert.rejects(strict.flush(), /status 422/);
  // One try when queued, one more when the lesson is finished.
  assert.equal(rejected, 2);
  assert.deepEqual(states.at(-1), { pending: 0, failed: 1, error: "status 422" });
});

test("a failed save can succeed later and then the lesson can finish", async () => {
  let online = false;
  const queue = createAnswerSaveQueue({ delays: [], wait: instant });
  queue.enqueue(async () => { if (!online) throw apiError(0); });
  await assert.rejects(queue.flush());
  online = true;
  await queue.flush();
});
