import assert from "node:assert/strict";
import test from "node:test";
import { feedbackMessageLimit, feedbackPagePath, feedbackSubmission } from "../src/shared/feedback-form.ts";

test("feedback includes the originating screen with lesson identifiers safely encoded", () => {
  assert.equal(feedbackPagePath("Review"), "/review");
  assert.equal(feedbackPagePath("Settings"), "/settings");
  assert.equal(feedbackPagePath("Learn", "om-food"), "/Learn/om-food");
  assert.equal(feedbackPagePath("Learn", "word?x=y#1"), "/Learn/word%3Fx%3Dy%231");
});

test("feedback sends only the trimmed note, category, page and explicit contact preference", () => {
  const page = feedbackPagePath("Dictionary");
  assert.deepEqual(feedbackSubmission("content", "  Please check this word.  ", page, false), {
    category: "content",
    message: "Please check this word.",
    page_path: "/dictionary",
    contact_allowed: false,
  });
  assert.equal(feedbackSubmission("idea", "More short lessons, please.", page, true).contact_allowed, true);
});

test("feedback rejects whitespace, short notes and oversized notes", () => {
  for (const note of ["     ", "   too short   ", "🙂".repeat(5), "a".repeat(feedbackMessageLimit + 1)]) {
    assert.equal(feedbackSubmission("idea", note, "/Home", false), null);
  }
  assert.ok(feedbackSubmission("idea", "a".repeat(feedbackMessageLimit), "/Home", false));
});
