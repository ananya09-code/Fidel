import type { DashboardSummary } from "@/lib/api/dashboard";
import { msg, t } from "../i18n/translate.ts";
import { isStreakMilestone, streakMilestones } from "./noel.ts";

export type StreakMilestone = (typeof streakMilestones)[number];

type MilestoneCopy = { tag: string; geez: string; noelStep: number; line: (language: string) => string };

/** Each milestone gets its own name, Ge'ez numeral and line from Noel. */
export const milestoneCopy: Record<StreakMilestone, MilestoneCopy> = {
  3: { tag: msg("First habit"), geez: "፫", noelStep: 0, line: () => t("Three days in a row. That’s how a habit starts.") },
  7: { tag: msg("One full week"), geez: "፯", noelStep: 5, line: (language) => t("A full week of {language}. I’m proud of you.", { language }) },
  14: { tag: msg("Two weeks strong"), geez: "፲፬", noelStep: 2, line: () => t("Two weeks. The words are starting to stay.") },
  30: { tag: msg("One month"), geez: "፴", noelStep: 5, line: () => t("A whole month of showing up. That’s real.") },
  100: { tag: msg("One hundred days"), geez: "፻", noelStep: 5, line: (language) => t("One hundred days. {language} is yours now.", { language }) },
};

/** The milestone to celebrate today, or null. Uses the API's learner-local activity, like the Home note. */
export function celebrationMilestone(streakDays: number, activity: DashboardSummary["weekly_activity"]): StreakMilestone | null {
  return isStreakMilestone(streakDays, activity) ? streakDays as StreakMilestone : null;
}

/** One celebration per learner, milestone and learner-local day; a seen flag, not progress. */
export function celebrationKey(userId: string, milestone: StreakMilestone, today: string): string {
  return `fidel:streak-celebrated:${userId}:${milestone}:${today}`;
}

/** Position of each milestone on the track, and the next one to reach. */
export function milestoneTrack(milestone: StreakMilestone) {
  const index = streakMilestones.indexOf(milestone);
  return {
    stops: streakMilestones.map((days, i) => ({ days, state: i < index ? "done" as const : i === index ? "now" as const : "ahead" as const })),
    progress: index / (streakMilestones.length - 1),
    next: streakMilestones[index + 1] ?? null,
  };
}

export function shareText(milestone: StreakMilestone, language: string): string {
  return t("I’ve studied {language} on Fidel {count} days in a row.", { language, count: milestone });
}
