import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import type { DashboardSummary } from "@/lib/api/dashboard";
import { studyWeek } from "@/lib/weekly-streak";
import { isStreakMilestone } from "@/lib/noel";
import { NoelAside } from "@/components/onboarding/NoelAside";
import { t } from "@/i18n/translate";
import { studyDayLabel } from "@/i18n/labels";

export function WeeklyStreak({ streakDays, activity }: {
  streakDays: number;
  activity: DashboardSummary["weekly_activity"];
}) {
  const week = studyWeek(activity);
  const milestone = isStreakMilestone(streakDays, activity);

  return <div className="home-streak">
    <div className="home-streak-heading">
      <h2>{t("Study streak")}</h2>
      <Link to="/profile" className="home-streak-link" aria-label={t("View your full study activity")}>{t("Year view")} <ArrowRight size={14} aria-hidden="true" /></Link>
    </div>
    <p className="home-streak-value"><span>{streakDays.toLocaleString()}</span> {streakDays === 1 ? t("day") : t("days")}</p>
    {week.length > 0 && <ol className="home-streak-week" aria-label={t("This week’s study activity")}>
      {week.map((day) => <li key={day.date} className={`home-streak-day home-streak-day--${day.state}${day.isToday ? " home-streak-day--today" : ""}`} aria-label={studyDayLabel(day, day.state === "studied" ? t("studied") : day.state === "upcoming" ? t("upcoming") : day.isToday ? t("ready to study") : t("no study recorded"))}>
        <span aria-hidden="true">{t(day.label)}</span><span className="home-streak-mark" aria-hidden="true" />
      </li>)}
    </ol>}
    {milestone && <NoelAside step={5} className="home-streak-noel">{t("{streakDays} days in a row. See you for another word tomorrow.", { streakDays })}</NoelAside>}
  </div>;
}
