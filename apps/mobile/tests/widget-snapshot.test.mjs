import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  buildSnapshot, daysBetween, needsWord, parseWidgetLink, sameSnapshot, widgetLink, widgetView, widgetWord,
} from "../src/widgets/widget-snapshot.ts";

const week = (today, events) => [{ date: "2026-12-20", events: 1 }, { date: today, events }];
const dashboard = (today, { streak = 3, events = 0, words = 0 } = {}) => ({ streak_days: streak, words_learned_today: words, weekly_activity: week(today, events) });
const word = { text: "ናፍቆት", transliteration: "nafqot", meaning: "x", translations: [{ language_code: "en", meaning: "longing" }], audio: { url: "https://a/n.mp3" } };
const at = (iso) => new Date(iso);
const snap = (opts, savedAt = "2026-12-27T08:00:00Z") => buildSnapshot({
  userId: "u1", language: "am", appearance: "system", dashboard: dashboard("2026-12-27", opts),
  word: widgetWord(word, at(savedAt)), now: at(savedAt),
});

test("the snapshot keeps the learner's own day, streak and English meaning", () => {
  const s = snap({ events: 2 });
  assert.equal(s.day, "2026-12-27");
  assert.equal(s.streak, 3);
  assert.equal(s.studiedOnDay, true);
  assert.deepEqual(s.word, { key: "2026-12-27", text: "ናፍቆት", transliteration: "nafqot", meaning: "longing", audio: "https://a/n.mp3" });
  assert.equal(snap({ words: 1 }).studiedOnDay, true);
  assert.equal(snap().studiedOnDay, false);
});

test("the streak follows the server's rule as days pass", () => {
  // Studied today: it holds today and tomorrow, then breaks.
  const studied = snap({ events: 1 });
  assert.equal(widgetView(studied, at("2026-12-27T20:00:00")).streak, 3);
  assert.equal(widgetView(studied, at("2026-12-27T20:00:00")).studiedToday, true);
  assert.equal(widgetView(studied, at("2026-12-28T09:00:00")).streak, 3);
  assert.equal(widgetView(studied, at("2026-12-28T09:00:00")).studiedToday, false);
  assert.equal(widgetView(studied, at("2026-12-29T09:00:00")).streak, 0);
  // Not yet studied today: the streak shows today, and is gone once today ends without study.
  const notYet = snap();
  assert.equal(widgetView(notYet, at("2026-12-27T21:00:00")).streak, 3);
  assert.equal(widgetView(notYet, at("2026-12-28T09:00:00")).streak, 0);
  assert.equal(widgetView(snap({ streak: 0 }), at("2026-12-27T21:00:00")).streak, 0);
});

test("the word shows only on its own day, and the widget then fetches a new one", () => {
  const s = snap();
  assert.equal(widgetView(s, at("2026-12-27T22:00:00Z")).word?.text, "ናፍቆት");
  assert.equal(widgetView(s, at("2026-12-28T01:00:00Z")).word, null);
  assert.equal(needsWord(s, at("2026-12-27T22:00:00Z")), false);
  assert.equal(needsWord(s, at("2026-12-28T01:00:00Z")), true);
  assert.equal(needsWord(null, at("2026-12-28T01:00:00Z")), false);
  assert.equal(widgetWord(null, at("2026-12-28T01:00:00Z")), null);
});

test("no snapshot means signed out, and an old one asks to open the app", () => {
  assert.deepEqual(widgetView(null, at("2026-12-27T10:00:00Z")), { kind: "signed-out" });
  assert.equal(widgetView(snap(), at("2027-01-04T09:00:00Z")).kind, "stale");
  assert.equal(widgetView({ ...snap(), savedAt: "nonsense" }, at("2026-12-27T10:00:00Z")).kind, "stale");
});

test("saving again with the same content doesn't count as a change", () => {
  assert.equal(sameSnapshot(snap({}, "2026-12-27T08:00:00Z"), { ...snap({}, "2026-12-27T08:00:00Z"), savedAt: "2026-12-27T09:00:00Z" }), true);
  assert.equal(sameSnapshot(snap(), snap({ streak: 4 })), false);
  assert.equal(sameSnapshot(null, null), true);
  assert.equal(sameSnapshot(snap(), null), false);
});

test("days are counted across months and years", () => {
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
  assert.equal(daysBetween("2026-12-27", "2026-12-27"), 0);
  assert.equal(daysBetween("2026-12-28", "2026-12-27"), -1);
});

test("widget links open the word, and the speaker asks to play it", () => {
  assert.deepEqual(parseWidgetLink(widgetLink()), { to: "word", play: false });
  assert.deepEqual(parseWidgetLink(widgetLink(true)), { to: "word", play: true });
  assert.equal(parseWidgetLink("et.fidelapp.mobile://alarm/start"), null);
  assert.equal(parseWidgetLink(null), null);
});

test("the widget is declared in the native build with the app's fonts", () => {
  const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
  const plugin = app.plugins.find((entry) => Array.isArray(entry) && entry[0] === "react-native-android-widget");
  assert.ok(plugin, "react-native-android-widget plugin");
  const widget = plugin[1].widgets.find((entry) => entry.name === "WordOfTheDay");
  assert.ok(widget && widget.updatePeriodMillis >= 1_800_000);
  for (const font of plugin[1].fonts) readFileSync(new URL(`../${font}`, import.meta.url));
  const source = readFileSync(new URL("../src/widgets/widgets-supported.ts", import.meta.url), "utf8");
  assert.match(source, new RegExp(`"${widget.name}"`));
});
