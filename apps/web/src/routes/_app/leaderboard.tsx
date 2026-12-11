import { createFileRoute } from "@tanstack/react-router";

import LeaderboardOverview from "@/components/leaderboard-ui/LeaderboardOverview";
import { usePreferences } from "@/hooks/use-preferences";
import { learningLanguageCodes, type LearningLanguage } from "@/lib/languages";
import { isLeaderboardPeriod, type LeaderboardPeriod } from "@/lib/leaderboard";

type Search = { period: LeaderboardPeriod; language?: LearningLanguage };

export const Route = createFileRoute("/_app/leaderboard")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    period: isLeaderboardPeriod(search.period) ? search.period : "week",
    language: learningLanguageCodes.includes(search.language as LearningLanguage) ? search.language as LearningLanguage : undefined,
  }),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const preferences = usePreferences();
  const language = search.language ?? preferences.data?.learning_language ?? "om";
  return <div className="w-full min-w-0">
    <LeaderboardOverview
      period={search.period}
      language={language}
      onPeriod={(period) => void navigate({ search: (previous) => ({ ...previous, period }), replace: true })}
      onLanguage={(next) => void navigate({ search: (previous) => ({ ...previous, language: next }), replace: true })}
    />
  </div>;
}
