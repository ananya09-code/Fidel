import assert from "node:assert/strict";
import test from "node:test";
import { canAdvanceSetup, hasReminders, onboardingDraft, reminderTimeInput, settingsDraft, validReminderTime } from "../src/profile/account-settings-state.ts";

test("onboarding starts with saved choices and leaves unrelated preferences out of the draft", () => {
  const initial = {
    learning_language: "ti", proficiency_level: null, daily_goal_words: 15, appearance: "dark",
    motivations: ["family"], reminders_enabled: true, tour_completed_version: 3,
  };
  assert.deepEqual(onboardingDraft(initial), {
    learning_language: "ti", proficiency_level: null, daily_goal_words: 15, appearance: "dark", motivations: ["family"],
  });
  assert.equal(onboardingDraft({ ...initial, proficiency_level: "some" }).proficiency_level, "some");
});

test("setup requires an explicit level and at least one motivation", () => {
  assert.equal(canAdvanceSetup(1, { proficiency_level: null, motivations: ["family"] }), false);
  assert.equal(canAdvanceSetup(1, { proficiency_level: "beginner", motivations: [] }), true);
  assert.equal(canAdvanceSetup(2, { proficiency_level: "beginner", motivations: [] }), false);
  assert.equal(canAdvanceSetup(2, { proficiency_level: "beginner", motivations: ["family"] }), true);
});

test("settings writes preserve onboarding and other account metadata", () => {
  const draft = settingsDraft({
    learning_language: "am", interface_language: "en", proficiency_level: null, daily_goal_words: 15,
    reminders_enabled: false, quiz_notifications_enabled: true, streak_notifications_enabled: false,
    reminder_time: "08:30", sound_enabled: true, sound_volume: 65, haptics_enabled: false, appearance: "dark",
    timezone: "Africa/Addis_Ababa", motivations: ["family"], onboarding_completed: true, tour_completed_version: 4,
  });
  assert.deepEqual(draft, {
    learning_language: "am", interface_language: "en", proficiency_level: null, daily_goal_words: 15,
    reminders_enabled: false, quiz_notifications_enabled: true, streak_notifications_enabled: false,
    reminder_time: "08:30", sound_enabled: true, sound_volume: 65, haptics_enabled: false, appearance: "dark",
  });
});

test("any account reminder can reveal the shared time control", () => {
  for (const key of ["reminders_enabled", "quiz_notifications_enabled", "streak_notifications_enabled"]) {
    assert.equal(hasReminders({ [key]: true }), true);
  }
  assert.equal(hasReminders({ reminders_enabled: false, quiz_notifications_enabled: false, streak_notifications_enabled: false }), false);
});

test("mobile input formats typed digits and validates the API's 24-hour range", () => {
  assert.equal(reminderTimeInput("0735"), "07:35");
  assert.equal(reminderTimeInput("07:3"), "07:3");
  assert.equal(reminderTimeInput("07:"), "07");
  assert.equal(validReminderTime("00:00"), true);
  assert.equal(validReminderTime("23:59"), true);
  assert.equal(validReminderTime("24:00"), false);
  assert.equal(validReminderTime("18:60"), false);
  assert.equal(validReminderTime("07:3"), false);
});
