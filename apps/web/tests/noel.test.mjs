import assert from "node:assert/strict";
import { test } from "node:test";

import { daysSinceStudy, homeNoelMoment, isStreakMilestone, lessonCompleteLine, noelStuckLine } from "../src/lib/noel.ts";

const day = (date, events = 0) => ({ date, events, minutes: events });
const base = { learned_words: 12, lessons_completed: 1, current_lesson: null, streak_days: 0 };

test("Noel greets a brand-new learner on Home", () => {
  const moment = homeNoelMoment({ ...base, learned_words: 0, lessons_completed: 0, weekly_activity: [day("2026-12-09")] });
  assert.equal(moment?.kind, "first");
});

test("Noel stays quiet on Home for a learner who studied recently", () => {
  assert.equal(homeNoelMoment({ ...base, weekly_activity: [day("2026-12-08", 3), day("2026-12-09")] }), null);
  assert.equal(homeNoelMoment({ ...base, weekly_activity: [day("2026-12-09", 1)] }), null);
});

test("Noel welcomes a learner back after two or more days away, without pressure", () => {
  const moment = homeNoelMoment({ ...base, weekly_activity: [day("2026-12-06", 2), day("2026-12-07"), day("2026-12-08"), day("2026-12-09")] });
  assert.equal(moment?.kind, "return");
  assert.doesNotMatch(moment.text, /streak|lose|miss/i);
  assert.equal(homeNoelMoment({ ...base, weekly_activity: [day("2026-12-08"), day("2026-12-09")] })?.kind, "return");
});

test("the streak milestone note wins, so Home shows one Noel", () => {
  const activity = [day("2026-12-07", 1), day("2026-12-08", 1), day("2026-12-09", 1)];
  assert.equal(isStreakMilestone(3, activity), true);
  assert.equal(homeNoelMoment({ ...base, learned_words: 0, lessons_completed: 0, streak_days: 3, weekly_activity: activity }), null);
  assert.equal(isStreakMilestone(4, activity), false);
});

test("no activity data means no Home note", () => {
  assert.equal(homeNoelMoment({ ...base, weekly_activity: [] }), null);
  assert.equal(daysSinceStudy([]), null);
});

test("lesson and stuck lines read plainly", () => {
  assert.equal(lessonCompleteLine("Greetings", 8), "You finished all 8 words in Greetings. They’re yours now.");
  assert.equal(lessonCompleteLine("Family", 1), "You finished the word in Family. It’s yours now.");
  assert.match(noelStuckLine(true), /not you/);
  assert.match(noelStuckLine(false), /offline/);
});
