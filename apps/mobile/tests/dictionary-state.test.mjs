import assert from "node:assert/strict";
import test from "node:test";
import { dictionaryMeanings, dictionaryTopics, selectDictionaryWords } from "../src/dictionary-state.ts";

const words = [{ id: "first" }, { id: "second" }];
const states = new Map([["second", { is_favorite: true }], ["off-page", { is_favorite: true }]]);

test("favorites filters the loaded words and hides the featured word", () => {
  assert.deepEqual(selectDictionaryWords(words, states, true, ""), { visible: [words[1]], featured: undefined });
  assert.deepEqual(selectDictionaryWords(words, states, false, ""), { visible: words, featured: words[0] });
});

test("search and topic results do not repeat the featured word", () => {
  assert.equal(selectDictionaryWords(words, states, false, "coffee").featured, undefined);
  assert.equal(selectDictionaryWords(words, states, false, "", "food").featured, undefined);
});

test("a linked topic stays selectable before it appears in the category feed", () => {
  const categories = [{ name: "food", word_count: 3 }];
  assert.deepEqual(dictionaryTopics(categories, "greetings"), [{ name: "greetings", word_count: undefined }, ...categories]);
  assert.deepEqual(dictionaryTopics(categories, "food"), categories);
});

test("English uses the explicit translation first and Amharic stays independent", () => {
  assert.deepEqual(dictionaryMeanings({ meaning: "greeting", translations: [
    { language_code: "en", meaning: "Hello" }, { language_code: "am", meaning: "ሰላም" },
  ] }), { english: "Hello", amharic: "ሰላም" });
  assert.deepEqual(dictionaryMeanings({ meaning: "greeting", translations: [] }), { english: "greeting", amharic: undefined });
});
