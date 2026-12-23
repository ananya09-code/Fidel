import assert from "node:assert/strict";
import { test } from "node:test";

import { celebrationKey, celebrationMilestone, milestoneCopy, milestoneTrack, shareText } from "../src/home/streak-celebration.ts";

const day = (date, events = 0) => ({ date, events, minutes: events });
const week = [day("2026-12-05", 1), day("2026-12-06", 1), day("2026-12-07", 1), day("2026-12-08", 1), day("2026-12-09", 1), day("2026-12-10", 1), day("2026-12-11", 1)];

test("celebrates only on a milestone day once today has study", () => {
  assert.equal(celebrationMilestone(7, week), 7);
  assert.equal(celebrationMilestone(8, week), null);
  assert.equal(celebrationMilestone(7, [...week.slice(0, 6), day("2026-12-11")]), null);
  assert.equal(celebrationMilestone(0, []), null);
});

test("every milestone has its own name, Ge'ez numeral and Noel line", () => {
  for (const [days, copy] of Object.entries(milestoneCopy)) {
    assert.ok(copy.tag && copy.geez, `milestone ${days}`);
    assert.match(copy.line("Afaan Oromoo"), /\S/);
    assert.doesNotMatch(copy.line("Amharic"), /lose|miss|don’t break/i);
  }
  assert.match(milestoneCopy[7].line("Tigrinya"), /Tigrinya/);
});

test("the seen flag is per learner, milestone and day", () => {
  assert.notEqual(celebrationKey("u1", 7, "2026-12-11"), celebrationKey("u2", 7, "2026-12-11"));
  assert.notEqual(celebrationKey("u1", 7, "2026-12-11"), celebrationKey("u1", 7, "2026-12-12"));
});

test("the track marks reached, current and next milestones", () => {
  const track = milestoneTrack(7);
  assert.deepEqual(track.stops.map((s) => s.state), ["done", "now", "ahead", "ahead", "ahead"]);
  assert.equal(track.next, 14);
  assert.equal(track.progress, 0.25);
  assert.equal(milestoneTrack(100).next, null);
  assert.equal(milestoneTrack(3).progress, 0);
});

test("share text names the language and the count", () => {
  assert.equal(shareText(30, "Amharic"), "I’ve studied Amharic on Fidel 30 days in a row.");
});
