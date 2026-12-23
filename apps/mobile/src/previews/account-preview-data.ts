import type { DashboardSummary, StudyActivity } from "@/lib/api/dashboard";
import type { AccountSettingsDraft } from "../profile/account-settings-state";

export const sampleSettings: AccountSettingsDraft = {
  learning_language: "om", interface_language: "en", proficiency_level: "beginner", daily_goal_words: 10,
  reminders_enabled: true, quiz_notifications_enabled: false, streak_notifications_enabled: true,
  reminder_time: "19:00", sound_enabled: true, sound_volume: 75, haptics_enabled: true, appearance: "system",
};

export const sampleIdentity = {
  name: "Sami Bekele", username: "sami", email: "sami@example.com", joinedLabel: "Joined September 2026",
};

export const sampleProfileProgress: DashboardSummary = {
  daily_word_goal: 10, words_learned_today: 4, study_minutes_today: 8, streak_days: 3, learned_words: 24,
  lessons_completed: 5, reviews_completed: 3, correct_answers: 72, needs_review_words: 6,
  weekly_activity: [], recent_activity: [], current_lesson: null,
};

const today = new Date();
const days = Array.from({ length: 365 }, (_, index) => {
  const date = new Date(today);
  date.setUTCDate(today.getUTCDate() + index - 364);
  const pattern = [0, 4, 0, 11, 2, 7, 0, 0, 5, 22, 13, 0, 6, 4];
  return { date: date.toISOString().slice(0, 10), answers: pattern[index % pattern.length] };
});

export const sampleStudyActivity: StudyActivity = { timezone: "UTC", days, start_date: days[0].date, end_date: days[364].date };
