import { Link } from "@tanstack/react-router";
import { Flame } from "lucide-react";

import { PageState } from "@/components/common-ui/PageState";
import { NoelAside } from "@/components/onboarding/NoelAside";
import { useLeaderboard, useLeaderboardProfile } from "@/hooks/use-leaderboard";
import type { Leaderboard, LeaderboardEntry, LeaderboardProfile } from "@/lib/api/leaderboard";
import { learningLanguageCodes, learningLanguages, type LearningLanguage } from "@/lib/languages";
import {
  initials, leaderboardPeriods, myRowMessage, noelLine, podiumOrder, resetLabel,
  shouldPinMe, streakLabel, wordsLabel, type LeaderboardPeriod,
} from "@/lib/leaderboard";
import { LeaderboardNameForm } from "./LeaderboardNameForm";
import "@/components/common-ui/app-ui.css";
import "./leaderboard.css";

type ViewProps = {
  board: Leaderboard;
  period: LeaderboardPeriod;
  language: LearningLanguage;
  onPeriod: (period: LeaderboardPeriod) => void;
  onLanguage: (language: LearningLanguage) => void;
  namePrompt?: React.ReactNode;
};

function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return <span className={`leaderboard-avatar is-${size}`} aria-hidden="true">{initials(name)}</span>;
}

function Row({ entry }: { entry: LeaderboardEntry }) {
  return <li className="leaderboard-row" aria-current={entry.is_me ? "true" : undefined} data-me={entry.is_me || undefined}>
    <span className="leaderboard-rank">{entry.rank}</span>
    <Avatar name={entry.public_name} />
    <span className="leaderboard-name">{entry.public_name}{entry.is_me && <span className="leaderboard-you"> (you)</span>}</span>
    <span className="leaderboard-streak">{entry.streak_days > 0 && <><Flame size={14} aria-hidden="true" />{streakLabel(entry.streak_days)}</>}</span>
    <strong className="leaderboard-words">{wordsLabel(entry.words_learned)}</strong>
  </li>;
}

export function LeaderboardView({ board, period, language, onPeriod, onLanguage, namePrompt }: ViewProps) {
  const podium = podiumOrder(board.entries.slice(0, 3));
  const me = board.me;
  return <div className="fidel-leaderboard">
    <header className="app-page-title">
      <div><h1>Leaderboard</h1><p>Ranked by words learned. Every word counts once.</p></div>
      <label className="leaderboard-language">
        <span className="sr-only">Language</span>
        <select value={language} onChange={(event) => onLanguage(event.target.value as LearningLanguage)}>
          {learningLanguageCodes.map((code) => <option key={code} value={code}>{learningLanguages[code].name}</option>)}
        </select>
      </label>
    </header>

    {namePrompt}

    <div className="leaderboard-tabs" role="tablist" aria-label="Leaderboard period">
      {leaderboardPeriods.map((item) => <button key={item.value} type="button" role="tab" aria-selected={period === item.value} onClick={() => onPeriod(item.value)}>{item.label}</button>)}
      {period === "week" && <p className="leaderboard-reset">{resetLabel(board.resets_at)}</p>}
    </div>

    <NoelAside className="leaderboard-noel">{noelLine(board.entries.length, period)}</NoelAside>

    {board.entries.length === 0
      ? <PageState kind="empty" title={period === "week" ? `Nobody has learned ${learningLanguages[language].name} words this week yet` : "No words learned yet"} description="Learn a word in a lesson or review to start the board." />
      : <>
        <ol className="leaderboard-podium" aria-label="Top three">
          {podium.map((entry) => <li key={`${entry.rank}-${entry.public_name}`} data-place={entry.rank} data-me={entry.is_me || undefined}>
            <Avatar name={entry.public_name} size="lg" />
            <span className="leaderboard-podium-name">{entry.public_name}</span>
            <span className="leaderboard-podium-words">{wordsLabel(entry.words_learned)}</span>
            <span className="leaderboard-podium-step"><span className="sr-only">Rank </span>{entry.rank}</span>
          </li>)}
        </ol>
        <ol className="leaderboard-list" aria-label="Rankings">
          {board.entries.map((entry) => <Row key={`${entry.rank}-${entry.public_name}-${entry.is_me}`} entry={entry} />)}
        </ol>
        <p className="leaderboard-count">{board.participants} {board.participants === 1 ? "learner" : "learners"} on this board</p>
      </>}

    {me && shouldPinMe(me) && <aside className="leaderboard-me" aria-label="Your place">
      <span className="leaderboard-rank">{me.rank ?? "–"}</span>
      <Avatar name={me.public_name} />
      <span className="leaderboard-name">{me.public_name}<span className="leaderboard-me-message">{myRowMessage(me, period)}</span></span>
      <Link to="/settings" className="app-text-link">Name and visibility</Link>
    </aside>}
  </div>;
}

export function NamePrompt({ profile }: { profile: LeaderboardProfile }) {
  return <section className="leaderboard-prompt" aria-labelledby="leaderboard-prompt-title">
    <div>
      <h2 id="leaderboard-prompt-title">Choose the name others see</h2>
      <p>Others see you as <strong>{profile.public_name}</strong> right now. Keep it, change it, or hide yourself.</p>
    </div>
    <LeaderboardNameForm profile={profile} submitLabel="Save my choice" idPrefix="leaderboard-prompt" />
  </section>;
}

export default function LeaderboardOverview({ period, language, onPeriod, onLanguage }: {
  period: LeaderboardPeriod; language: LearningLanguage;
  onPeriod: (period: LeaderboardPeriod) => void; onLanguage: (language: LearningLanguage) => void;
}) {
  const board = useLeaderboard(language, period);
  const profile = useLeaderboardProfile();
  const title = <header className="app-page-title"><h1>Leaderboard</h1></header>;
  if (board.isPending) return <div className="fidel-leaderboard">{title}<PageState kind="loading" title="Loading the leaderboard" /></div>;
  if (board.isError || !board.data) return <div className="fidel-leaderboard">{title}<PageState kind="error" title="Couldn't load the leaderboard" description={board.error?.message} actionLabel="Try again" onAction={() => void board.refetch()} /></div>;
  const prompt = profile.data && !profile.data.name_confirmed ? <NamePrompt key={profile.data.public_name} profile={profile.data} /> : null;
  return <LeaderboardView board={board.data} period={period} language={language} onPeriod={onPeriod} onLanguage={onLanguage} namePrompt={prompt} />;
}
