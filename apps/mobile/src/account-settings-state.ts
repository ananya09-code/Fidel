import type { UserPreferences } from "@/lib/api/preferences";

export function settingsDraft(prefs: UserPreferences) {
  const { learning_language, interface_language, proficiency_level, daily_goal_words, reminders_enabled, quiz_notifications_enabled,
    streak_notifications_enabled, reminder_time, sound_enabled, sound_volume, haptics_enabled, appearance } = prefs;
  return { learning_language, interface_language, proficiency_level, daily_goal_words, reminders_enabled, quiz_notifications_enabled,
    streak_notifications_enabled, reminder_time, sound_enabled, sound_volume, haptics_enabled, appearance };
}

export type AccountSettingsDraft = ReturnType<typeof settingsDraft>;

export const proficiencyOptions = {
  beginner: "Just starting", some: "I know a little", conversational: "I can have a conversation", improving: "I’m polishing my skills",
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
