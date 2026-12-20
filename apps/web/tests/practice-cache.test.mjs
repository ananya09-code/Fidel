import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { practiceOptions } from "../src/lib/practice-cache.ts";

test("practice reuses the pending and completed preload only for the same learner and course", async () => {
  const client = new QueryClient();
  let calls = 0;
  const load = async () => ++calls;
  const options = practiceOptions("a", "om", "food", load);
  const warming = client.prefetchQuery(options);
  assert.equal(await client.fetchQuery(options), 1);
  await warming;
  const before = calls;
  assert.equal(await client.fetchQuery(options), 1);
  assert.equal(calls - before, 0);
  assert.equal(await client.fetchQuery(practiceOptions("b", "om", "food", load)), 2);
  assert.equal(await client.fetchQuery(practiceOptions("a", "ti", "food", load)), 3);
  assert.equal(await client.fetchQuery(practiceOptions("a", "om", "places", load)), 4);
  client.clear();
});

test("failed prefetch allows normal foreground request", async () => {
  const client = new QueryClient();
  let calls = 0;
  const options = practiceOptions(null, "am", "food", async () => {
    if (++calls === 1) throw new Error("offline");
    return "loaded";
  });
  await client.prefetchQuery(options);
  assert.equal(await client.fetchQuery(options), "loaded");
  assert.equal(calls, 2);
  client.clear();
});
