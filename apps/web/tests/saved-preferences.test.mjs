import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { forgetSavedPreferences, readSavedPreferences, savePreferences } from "../src/lib/saved-preferences.ts";

const parse = value => value?.learning_language ? { success: true, data: value } : { success: false };
const settings = { learning_language: "om", onboarding_completed: true };
let store;
beforeEach(() => {
  store = new Map();
  globalThis.localStorage = {
    getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key),
  };
});

test("a learner's settings open only for that learner", () => {
  savePreferences("user_a", settings);
  assert.deepEqual(readSavedPreferences("user_a", parse), settings);
  assert.equal(readSavedPreferences("user_b", parse), undefined);
  assert.equal(readSavedPreferences(null, parse), undefined);
  forgetSavedPreferences();
  assert.equal(readSavedPreferences("user_a", parse), undefined);
});

test("unfinished setup is never remembered and clears an older copy", () => {
  savePreferences("user_a", settings);
  savePreferences("user_a", { ...settings, onboarding_completed: false });
  assert.equal(readSavedPreferences("user_a", parse), undefined);
});

test("damaged, outdated or blocked storage falls back to the account", () => {
  store.set("fidel.preferences", "{");
  assert.equal(readSavedPreferences("user_a", parse), undefined);
  savePreferences("user_a", { onboarding_completed: true });
  assert.equal(readSavedPreferences("user_a", parse), undefined);
  globalThis.localStorage = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } };
  savePreferences("user_a", settings);
  assert.equal(readSavedPreferences("user_a", parse), undefined);
  forgetSavedPreferences();
});
