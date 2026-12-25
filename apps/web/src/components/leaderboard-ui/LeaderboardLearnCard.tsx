import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { useLeaderboard } from "@/hooks/use-leaderboard";
import { usePreferences } from "@/hooks/use-preferences";
import type { Leaderboard } from "@/lib/api/leaderboard";
import { podiumOrder } from "@/lib/leaderboard";
import { Diamond } from "./LeaderboardDiamond";
import "./leaderboard-card.css";
import { t, tn } from "@/i18n/translate";
import { courseName } from "@/i18n/labels";

/** Presentation only, so the card can be previewed without auth. */
export function LeaderboardCardView({ board, languageName }: { board?: Leaderboard; languageName: string }) {
  const me = board?.me;
  const top = podiumOrder(board?.entries.slice(0, 3) ?? []);
  const ranked = me && me.rank !== null && me.words_learned > 0;
  const headline = ranked ? t("You’re #{rank} this week", { rank: me.rank ?? "" }) : me?.visibility === "hidden" ? t("You’re learning quietly") : t("Climb the board, word by word");
  const detail = ranked
    ? tn(me.words_learned, "{count} word learned in {languageName} so far.", "{count} words learned in {languageName} so far.", { languageName })
    : t("Every {languageName} word you learn this week moves you up.", { languageName });
  return <Link to="/leaderboard" search={{ period: "week" }} className="lb-card" aria-label={t("Leaderboard: {headline}", { headline })}>
    <span className="lb-card-tibeb" aria-hidden="true" />
    {/* Desktop: the full card with a small podium. */}
    <span className="lb-card-full">
      <span className="lb-card-copy">
        <span className="lb-card-kicker">{t("This week’s leaderboard")}</span>
        <strong>{headline}</strong>
        <span className="lb-card-detail">{detail}</span>
      </span>
      <span className="lb-card-podium" aria-hidden="true">
        {top.length
          ? top.map((entry) => <span key={`${entry.rank}-${entry.public_name}`} className="lb-card-place" data-place={entry.rank}><Diamond name={entry.public_name} size={entry.rank === 1 ? "md" : "sm"} /><span className="lb-card-step">{entry.rank}</span></span>)
          : [2, 1, 3].map((place) => <span key={place} className="lb-card-place is-empty" data-place={place}><span className="lb-card-empty-diamond" /><span className="lb-card-step">{place}</span></span>)}
      </span>
      <span className="lb-card-direction">{t("See the leaderboard")} <ArrowUpRight size={18} aria-hidden="true" /></span>
    </span>
    {/* Phones: a slim strip. */}
    <span className="lb-strip" aria-hidden="true">
      <span className="lb-strip-cluster">
        {top.length
          ? top.map((entry) => <span key={`${entry.rank}-${entry.public_name}`} className="lb-strip-slot" data-place={entry.rank}><Diamond name={entry.public_name} size="sm" /></span>)
          : [2, 1, 3].map((place) => <span key={place} className="lb-strip-slot is-empty" data-place={place}><span className="lb-card-empty-diamond" /></span>)}
      </span>
      <span className="lb-strip-copy">
        <span className="lb-card-kicker">{t("This week’s leaderboard")}</span>
        <strong>{headline}</strong>
      </span>
      <span className="lb-strip-arrow"><ArrowUpRight size={18} /></span>
    </span>
  </Link>;
}

export function LeaderboardLearnCard() {
  const preferences = usePreferences();
  const language = preferences.data?.learning_language;
  const board = useLeaderboard(language, "week");
  return <LeaderboardCardView board={board.data} languageName={courseName(language ?? "om")} />;
}
