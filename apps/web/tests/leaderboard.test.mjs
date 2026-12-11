import assert from "node:assert/strict";
import { test } from "node:test";

import {
  initials, isLeaderboardPeriod, leaderboardEnabled, myRowMessage, noelLine,
  podiumOrder, resetLabel, shouldPinMe, streakLabel, wordsLabel,
} from "../src/lib/leaderboard.ts";

test("initials work for Latin and Ethiopic names", () => {
  assert.equal(initials("Selam T."), "ST");
  assert.equal(initials("ሰላም ተ."), "ሰተ");
  assert.equal(initials("  "), "F");
});

test("word and streak labels", () => {
  assert.equal(wordsLabel(1), "1 word");
  assert.equal(wordsLabel(12), "12 words");
  assert.equal(streakLabel(0), "");
  assert.equal(streakLabel(4), "4-day streak");
});

test("only known periods are accepted from the URL", () => {
  assert.equal(isLeaderboardPeriod("week"), true);
  assert.equal(isLeaderboardPeriod("all_time"), true);
  assert.equal(isLeaderboardPeriod("monthly"), false);
});

test("the nav flag is off unless set to true", () => {
  assert.equal(leaderboardEnabled(undefined), false);
  assert.equal(leaderboardEnabled(""), false);
  assert.equal(leaderboardEnabled("true"), true);
});

test("reset text uses the viewer's time and says tonight on Sunday", () => {
  const resetsAt = "2026-12-14T00:00:00-05:00";
  assert.equal(resetLabel(resetsAt, new Date("2026-12-13T12:00:00-05:00"), "America/New_York"), "New week starts tonight at midnight");
  assert.equal(resetLabel(resetsAt, new Date("2026-12-09T12:00:00-05:00"), "America/New_York"), "New week starts Monday, Dec 14");
  assert.equal(resetLabel("not a date"), "New week starts Monday");
});

test("own row is pinned only when it is not already listed", () => {
  assert.equal(shouldPinMe(null), false);
  assert.equal(shouldPinMe({ rank: 2, words_learned: 3, in_entries: true, visibility: "everyone" }), false);
  assert.equal(shouldPinMe({ rank: 120, words_learned: 3, in_entries: false, visibility: "everyone" }), true);
});

test("own-row messages stay encouraging", () => {
  const messages = [
    myRowMessage({ rank: null, words_learned: 4, in_entries: false, visibility: "hidden" }, "week"),
    myRowMessage({ rank: null, words_learned: 0, in_entries: false, visibility: "everyone" }, "week"),
    myRowMessage({ rank: 300, words_learned: 1, in_entries: false, visibility: "everyone" }, "all_time"),
  ];
  assert.equal(messages[0], "You're hidden. 4 words learned this week.");
  assert.equal(messages[1], "Learn your first word this week to join the board.");
  assert.equal(messages[2], "1 word learned. Keep going!");
  for (const message of [...messages, noelLine(0, "week"), noelLine(5, "week"), noelLine(5, "all_time")]) {
    assert.doesNotMatch(message, /last|behind|dropped|lose|fail/i);
  }
});

test("podium puts first place in the middle", () => {
  assert.deepEqual(podiumOrder([1, 2, 3]), [2, 1, 3]);
  assert.deepEqual(podiumOrder([1]), [1]);
  assert.deepEqual(podiumOrder([1, 2]), [2, 1]);
});
