import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { am } from "../src/i18n/am.ts";
import { amharicLeads, topicText, resultCopy } from "../src/i18n/labels.ts";
import { errorText, setLanguageSource, shownLanguage, supportedLanguage, t, tn } from "../src/i18n/translate.ts";
import { i18nModules } from "./i18n-modules.mjs";

afterEach(() => setLanguageSource(() => "en"));

/** Every text passed to t, tn, msg or errorText, found by reading the code. */
function usedTexts() {
  const root = new URL("../src/", import.meta.url);
  const used = new Map();
  for (const file of readdirSync(root, { recursive: true })) {
    if (!/\.tsx?$/.test(file) || /i18n[\\/](am|translate)\.ts$/.test(file)) continue;
    const source = readFileSync(new URL(file, root), "utf8");
    if (!source.includes("i18n") && !file.startsWith("i18n")) continue;
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const literals = (node) => ts.isStringLiteralLike(node) ? [node.text]
      : ts.isConditionalExpression(node) ? [...literals(node.whenTrue), ...literals(node.whenFalse)] : [];
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const args = { t: [0], msg: [0], tn: [1, 2], errorText: [1] }[node.expression.text] ?? [];
        for (const index of args) if (node.arguments[index]) for (const text of literals(node.arguments[index])) if (text) used.set(text, file);
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  return used;
}

const placeholders = (text) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();

test("every website text has Amharic with the same placeholders", () => {
  const used = usedTexts();
  assert.ok(used.size > 500);
  assert.deepEqual([...used].filter(([text]) => !am[text]).map(([text, file]) => `${file}: ${text}`), []);
  for (const text of used.keys()) {
    // Amharic may leave a count out of the singular, where the word itself says "one".
    for (const name of placeholders(am[text])) assert.ok(placeholders(text).includes(name), `${text}: ${name} is not in the English`);
    for (const name of placeholders(text)) if (name !== "{count}") assert.ok(am[text].includes(name), `${text}: ${name} is missing`);
  }
  assert.deepEqual(Object.keys(am).filter((text) => !used.has(text)), [], "Amharic entries no page uses");
});

test("text falls back to English and fills its placeholders", () => {
  setLanguageSource(() => "am");
  assert.equal(t("Not in any list {name}", { name: "Noel" }), "Not in any list Noel");
  assert.equal(tn(1, "{count} odd word", "{count} odd words"), "1 odd word");
  assert.equal(tn(3, "{count} odd word", "{count} odd words"), "3 odd words");
  assert.notEqual(t("Settings"), "Settings");
});

test("each call reads the language again, so one server can serve both", () => {
  let language = "am";
  setLanguageSource(() => language);
  const amharic = t("Settings");
  language = "en";
  assert.equal(t("Settings"), "Settings");
  assert.notEqual(amharic, "Settings");
});

test("only languages with their own text are chosen", () => {
  assert.equal(supportedLanguage("am-ET"), "am");
  assert.equal(supportedLanguage("en-GB"), "en");
  assert.equal(supportedLanguage("ti"), undefined);
  assert.equal(supportedLanguage(null), undefined);
});

test("Settings shows the language the page is in, even when the account has another", () => {
  assert.equal(shownLanguage("en"), "en");
  assert.equal(shownLanguage("am"), "en");
  assert.equal(shownLanguage("ti"), "ti", "a language the website doesn't have yet is kept");
  setLanguageSource(() => "am");
  assert.equal(shownLanguage("am"), "am");
  assert.equal(shownLanguage("en"), "am");
  assert.equal(shownLanguage("ti"), "am");
});

test("unknown errors use the fallback outside English", () => {
  assert.equal(errorText(new Error("Odd server text"), "Please try again."), "Odd server text");
  setLanguageSource(() => "am");
  assert.equal(errorText(new Error("Odd server text"), "Please try again."), am["Please try again."]);
  assert.equal(errorText(new Error("No words need review."), "Please try again."), am["No words need review."]);
});

test("topics match in any case and keep unknown names", () => {
  assert.equal(topicText("common_expressions"), "Common expressions");
  assert.equal(topicText("Odd-topic"), "Odd-topic");
  setLanguageSource(() => "am");
  assert.equal(topicText("Common Expressions"), am["Common expressions"]);
  assert.equal(topicText("home"), am["House and home"]);
});

test("the Amharic meaning comes first only on the Amharic website, and only when there is one", () => {
  const { MeaningOrder } = i18nModules["@/i18n/parts"];
  const show = (amharic) => renderToStaticMarkup(React.createElement(MeaningOrder, { amharic }, React.createElement("b", null, "Water"), React.createElement("i", null, amharic ?? "none")));
  assert.equal(show("ውሃ"), "<b>Water</b><i>ውሃ</i>");
  setLanguageSource(() => "am");
  assert.equal(show("ውሃ"), "<i>ውሃ</i><b>Water</b>");
  assert.equal(show(null), "<b>Water</b><i>none</i>");
  assert.equal(amharicLeads(""), false);
});

test("lesson results localize retry counts and keep mastery distinct", () => {
  setLanguageSource(() => "am");
  assert.match(resultCopy(6, 10, 4, false, false).detail, /ከ10 ጥያቄዎች 7.*4 ቃላት/);
  assert.match(resultCopy(6, 10, 1, false, false).detail, /አንድ ቃል/);
  assert.equal(resultCopy(7, 10, 0, false, false).title, "ይህን ዙር አልፈዋል!");
  assert.match(resultCopy(6, 10, 0, true, true).detail, /አይቀየርም.*መከለስ/);
});
