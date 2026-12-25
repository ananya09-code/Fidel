import type { UserPreferences } from "@/lib/api/preferences";
import { msg } from "../i18n/translate.ts";

export function settingsDraft(prefs: UserPreferences) {
  const { learning_language, interface_language, proficiency_level, daily_goal_words, reminders_enabled, quiz_notifications_enabled,
    streak_notifications_enabled, reminder_time, sound_enabled, sound_volume, haptics_enabled, appearance } = prefs;
  return { learning_language, interface_language, proficiency_level, daily_goal_words, reminders_enabled, quiz_notifications_enabled,
    streak_notifications_enabled, reminder_time, sound_enabled, sound_volume, haptics_enabled, appearance };
}

export type AccountSettingsDraft = ReturnType<typeof settingsDraft>;

type SetupPreferences = Pick<UserPreferences, "learning_language" | "daily_goal_words" | "appearance" | "motivations" | "proficiency_level">;

export function onboardingDraft({ learning_language, daily_goal_words, appearance, motivations, proficiency_level }: SetupPreferences) {
  return { learning_language, daily_goal_words, appearance, motivations, proficiency_level };
}

export function canAdvanceSetup(step: number, choices: Pick<SetupPreferences, "proficiency_level" | "motivations">) {
  if (step === 1) return choices.proficiency_level !== null;
  if (step === 2) return choices.motivations.length > 0;
  return true;
}

// Same wording as onboarding, so a learner sees one name for their level everywhere.
export const proficiencyOptions = {
  beginner: msg("Complete beginner"), some: msg("I know a little"), conversational: msg("I can have simple conversations"), improving: msg("I want to improve"),
} as const satisfies Record<NonNullable<UserPreferences["proficiency_level"]>, string>;

/** Short level names for the value column of a settings row. */
export const proficiencyShort = {
  beginner: msg("Beginner"), some: msg("A little"), conversational: msg("Conversational"), improving: msg("Improving"),
} as const satisfies Record<NonNullable<UserPreferences["proficiency_level"]>, string>;

export function hasReminders(settings: AccountSettingsDraft) {
  return settings.reminders_enabled || settings.quiz_notifications_enabled || settings.streak_notifications_enabled;
}

export function reminderTimeInput(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

export function validReminderTime(value: string) {
  return /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
}
