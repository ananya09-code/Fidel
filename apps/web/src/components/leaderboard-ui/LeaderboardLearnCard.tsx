import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { useLeaderboard } from "@/hooks/use-leaderboard";
import { usePreferences } from "@/hooks/use-preferences";
import type { Leaderboard } from "@/lib/api/leaderboard";
import { learningLanguages } from "@/lib/languages";
import { podiumOrder } from "@/lib/leaderboard";
import { Diamond } from "./LeaderboardDiamond";
import "./leaderboard-card.css";

/** Presentation only, so the card can be previewed without auth. */
export function LeaderboardCardView({ board, languageName }: { board?: Leaderboard; languageName: string }) {
  const me = board?.me;
  const top = podiumOrder(board?.entries.slice(0, 3) ?? []);
  const ranked = me && me.rank !== null && me.words_learned > 0;
  const headline = ranked ? `You’re #${me.rank} this week` : me?.visibility === "hidden" ? "You’re learning quietly" : "Climb the board, word by word";
  const detail = ranked
    ? `${me.words_learned} ${me.words_learned === 1 ? "word" : "words"} learned in ${languageName} so far.`
    : `Every ${languageName} word you learn this week moves you up.`;
  return <Link to="/leaderboard" search={{ period: "week" }} className="lb-card" aria-label={`Leaderboard: ${headline}`}>
    <span className="lb-card-tibeb" aria-hidden="true" />
    <span className="lb-card-cluster" aria-hidden="true">
      {top.length
        ? top.map((entry) => <span key={`${entry.rank}-${entry.public_name}`} className="lb-card-slot" data-place={entry.rank}><Diamond name={entry.public_name} size="sm" /></span>)
        : [2, 1, 3].map((place) => <span key={place} className="lb-card-slot is-empty" data-place={place}><span className="lb-card-empty-diamond" /></span>)}
    </span>
    <span className="lb-card-copy">
      <span className="lb-card-kicker">This week’s leaderboard</span>
      <strong>{headline}</strong>
      <span className="lb-card-detail">{detail}</span>
    </span>
    <span className="lb-card-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
  </Link>;
}

export function LeaderboardLearnCard() {
  const preferences = usePreferences();
  const language = preferences.data?.learning_language;
  const board = useLeaderboard(language, "week");
  return <LeaderboardCardView board={board.data} languageName={learningLanguages[language ?? "om"].name} />;
}
