import assert from "node:assert/strict";
import { test } from "node:test";

import { buildNotices, isUnread, noticeKey, parseSeen, whenLabel } from "../src/lib/notification-inbox.ts";

// Sunday 20 December 2026, 20:00 local time.
const now = new Date(2026, 11, 20, 20, 0);
const item = (local_date, kind) => ({ local_date, kind });

test("reminders split into today and earlier, newest first, with readable days", () => {
  const items = [item("2026-12-01", "goal"), item("2026-12-20", "streak"), item("2026-12-16", "goal"), item("2026-12-19", "quiz")];
  const { today, earlier } = buildNotices({ items, seen: [], goalMetToday: false, now });
  assert.deepEqual(today.map((n) => [n.kind, n.when, n.action]), [["streak", "Today", "Start lesson"]]);
  assert.deepEqual(earlier.map((n) => n.when), ["Yesterday", "Wednesday", "Dec 1"]);
  assert.ok(earlier.every((n) => n.action === undefined));
});

test("a reminder is new until seen, even when another came the same day", () => {
  const seen = [noticeKey(item("2026-12-20", "goal"))];
  assert.equal(isUnread(item("2026-12-20", "goal"), seen, now), false);
  assert.equal(isUnread(item("2026-12-20", "quiz"), seen, now), true);
});

test("a first visit marks only today's reminders as new", () => {
  assert.equal(isUnread(item("2026-12-20", "goal"), null, now), true);
  assert.equal(isUnread(item("2026-12-19", "goal"), null, now), false);
});

test("reaching the goal adds a read item and drops the nudge to start a lesson", () => {
  const { today } = buildNotices({ items: [item("2026-12-20", "goal")], seen: null, goalMetToday: true, now });
  assert.deepEqual(today.map((n) => [n.kind, n.unread, n.action]), [["done", false, undefined], ["goal", true, undefined]]);
});

test("damaged saved state is treated as never opened", () => {
  assert.equal(parseSeen(null), null);
  assert.equal(parseSeen("not json"), null);
  assert.equal(parseSeen('{"a":1}'), null);
  assert.deepEqual(parseSeen('["2026-12-20-goal",3]'), ["2026-12-20-goal"]);
});

test("day labels hold across a clock change", () => {
  assert.equal(whenLabel("2026-03-07", new Date(2026, 2, 9, 0, 30)), "Saturday");
  assert.equal(whenLabel("2026-03-08", new Date(2026, 2, 9, 0, 30)), "Yesterday");
});
