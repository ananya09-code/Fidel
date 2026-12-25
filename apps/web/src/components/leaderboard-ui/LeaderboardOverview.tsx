import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Flame } from "lucide-react";

import { PageState } from "@/components/common-ui/PageState";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import { useLeaderboard, useLeaderboardProfile } from "@/hooks/use-leaderboard";
import type { Leaderboard, LeaderboardEntry, LeaderboardProfile } from "@/lib/api/leaderboard";
import { learningLanguageCodes, type LearningLanguage } from "@/lib/languages";
import { leaderboardPeriods, podiumOrder, shouldPinMe, type LeaderboardPeriod } from "@/lib/leaderboard";
import { Diamond } from "./LeaderboardDiamond";
import { LeaderboardNameForm } from "./LeaderboardNameForm";
import "@/components/common-ui/app-ui.css";
import "./leaderboard.css";
import { errorText, msg, t, tn } from "@/i18n/translate";
import { courseName } from "@/i18n/labels";
import { Rich } from "@/i18n/parts";
import { myHeadline, myRowMessage, noelLine, resetLabel } from "@/lib/leaderboard-copy";

type ViewProps = {
  board: Leaderboard;
  period: LeaderboardPeriod;
  language: LearningLanguage;
  onPeriod: (period: LeaderboardPeriod) => void;
  onLanguage: (language: LearningLanguage) => void;
  namePrompt?: React.ReactNode;
};

/** The tibeb strip: a quiet row of diamonds. */
function Tibeb({ className = "" }: { className?: string }) {
  return <span className={`lb-tibeb ${className}`} aria-hidden="true" />;
}

function Row({ entry }: { entry: LeaderboardEntry }) {
  return <li className="lb-row" data-me={entry.is_me || undefined} aria-current={entry.is_me ? "true" : undefined}>
    <span className="lb-rank">{entry.rank}</span>
    <Diamond name={entry.public_name} size="sm" />
    <span className="lb-who">
      <span className="lb-name">{entry.public_name}{entry.is_me && <span className="lb-you">{t("You")}</span>}</span>
    </span>
    <span className="lb-streak">{entry.streak_days > 0 && <><Flame size={13} aria-hidden="true" /><span aria-hidden="true">{entry.streak_days}</span><span className="sr-only">{t("{count}-day streak", { count: entry.streak_days })}</span></>}</span>
    <span className="lb-words"><strong>{entry.words_learned}</strong><span>{entry.words_learned === 1 ? t("word") : t("words")}</span></span>
  </li>;
}

function Podium({ entries }: { entries: LeaderboardEntry[] }) {
  return <ol className="lb-podium" aria-label={t("Top three")}>
    {podiumOrder(entries.slice(0, 3)).map((entry, index) => <li key={`${entry.rank}-${entry.public_name}`} className="lb-podium-place" data-place={entry.rank} data-me={entry.is_me || undefined} style={{ animationDelay: `${index * 90}ms` }}>
      <Diamond name={entry.public_name} size="lg" />
      <span className="lb-podium-name">{entry.public_name}{entry.is_me && <span className="lb-you">{t("You")}</span>}</span>
      <span className="lb-podium-words"><strong>{entry.words_learned}</strong> {entry.words_learned === 1 ? t("word") : t("words")}</span>
      <span className="lb-podium-step"><Tibeb /><span className="lb-podium-rank"><span className="sr-only">{t("Rank")} </span>{entry.rank}</span></span>
    </li>)}
  </ol>;
}

export function LeaderboardView({ board, period, language, onPeriod, onLanguage, namePrompt }: ViewProps) {
  const me = board.me;
  const languageName = courseName(language);
  const rest = board.entries.length > 3 ? board.entries.slice(3) : [];
  // The hero card already shows your place; the pinned row appears once it scrolls away.
  const heroMe = useRef<HTMLDivElement>(null);
  const [heroInView, setHeroInView] = useState(true);
  useEffect(() => {
    const node = heroMe.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setHeroInView(entry.isIntersecting), { threshold: 0 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div className="fidel-leaderboard">
    <section className="lb-hero" aria-labelledby="lb-title">
      <Tibeb className="lb-hero-tibeb" />
      <div className="lb-hero-copy">
        <p className="lb-eyebrow">{languageName} <span aria-hidden="true">·</span> {period === "week" ? t("This week") : t("All time")}</p>
        <h1 id="lb-title">{t("Leaderboard")}</h1>
        <p className="lb-hero-lede">{t("Word by word, together. Each word you learn counts once.")}</p>
        <div className="lb-noel-say">
          <span className="lb-noel" aria-hidden="true"><NoelGuide step={board.entries.length ? 2 : 0} /></span>
          <p><strong>{t("Noel")}</strong>{noelLine(board.entries.length, period)}</p>
        </div>
      </div>
      {me && <div className="lb-hero-me" ref={heroMe} aria-label={t("Your place")}>
        <Diamond name={me.public_name} size="md" />
        <p className="lb-hero-me-title">{myHeadline(me)}</p>
        <p className="lb-hero-me-words"><Rich values={{ count: <strong>{me.words_learned}</strong> }} text={period === "week"
          ? me.words_learned === 1 ? msg("{count} word learned this week") : msg("{count} words learned this week")
          : me.words_learned === 1 ? msg("{count} word learned") : msg("{count} words learned")} /></p>
        <Link to="/settings" className="lb-hero-me-link">{me.public_name} <span aria-hidden="true">·</span> {t("Edit name")}<ArrowRight size={14} aria-hidden="true" /></Link>
      </div>}
    </section>

    {namePrompt}

    <div className="lb-controls">
      <div className="lb-tabs" role="tablist" aria-label={t("Leaderboard period")}>
        {leaderboardPeriods.map((item) => <button key={item.value} type="button" role="tab" aria-selected={period === item.value} onClick={() => onPeriod(item.value)}>{t(item.label)}</button>)}
      </div>
      <label className="lb-language">
        <span className="sr-only">{t("Language")}</span>
        <select value={language} onChange={(event) => onLanguage(event.target.value as LearningLanguage)}>
          {learningLanguageCodes.map((code) => <option key={code} value={code}>{courseName(code)}</option>)}
        </select>
      </label>
    </div>
    {period === "week" && <p className="lb-reset">{resetLabel(board.resets_at)}</p>}

    {board.entries.length === 0
      ? <div className="lb-empty"><h2>{period === "week" ? t("A fresh week of {languageName}", { languageName }) : t("No {languageName} words learned yet", { languageName })}</h2><p>{t("Learn a word in a lesson or review to start the board.")}</p><Link to="/Learn" className="app-primary lb-empty-cta">{t("Start learning")}<ArrowRight size={16} aria-hidden="true" /></Link></div>
      : <>
        <Podium entries={board.entries} />
        {rest.length > 0 && <ol className="lb-list" aria-label={t("More rankings")} start={4}>
          {rest.map((entry) => <Row key={`${entry.rank}-${entry.public_name}-${entry.is_me}`} entry={entry} />)}
        </ol>}
        <p className="lb-count"><Tibeb className="lb-count-tibeb" />{period === "week"
          ? tn(board.participants, "{count} learner learning {languageName} this week", "{count} learners learning {languageName} this week", { languageName })
          : tn(board.participants, "{count} learner learning {languageName}", "{count} learners learning {languageName}", { languageName })}</p>
      </>}

    {me && shouldPinMe(me) && !heroInView && board.entries.length > 0 && <aside className="lb-pinned" aria-label={t("Your place on the board")}>
      <span className="lb-rank">{me.rank ?? "–"}</span>
      <Diamond name={me.public_name} size="sm" />
      <span className="lb-who"><span className="lb-name">{me.public_name}<span className="lb-you">{t("You")}</span></span><span className="lb-pinned-message">{myRowMessage(me, period)}</span></span>
      <span className="lb-words"><strong>{me.words_learned}</strong><span>{me.words_learned === 1 ? t("word") : t("words")}</span></span>
    </aside>}
  </div>;
}

export function NamePrompt({ profile }: { profile: LeaderboardProfile }) {
  return <section className="lb-prompt" aria-labelledby="lb-prompt-title">
    <div className="lb-prompt-intro">
      <span className="lb-prompt-noel" aria-hidden="true"><NoelGuide step={1} /></span>
      <div>
        <p className="lb-eyebrow">{t("One quick thing")}</p>
        <h2 id="lb-prompt-title">{t("Choose the name others see")}</h2>
        <p><Rich text={msg("Keep it, change it, or hide yourself. Right now you appear as {name}")} values={{ name: <strong>{profile.public_name}</strong> }} /></p>
      </div>
    </div>
    <LeaderboardNameForm profile={profile} submitLabel={t("Save my choice")} idPrefix="leaderboard-prompt" />
  </section>;
}

export default function LeaderboardOverview({ period, language, onPeriod, onLanguage }: {
  period: LeaderboardPeriod; language: LearningLanguage;
  onPeriod: (period: LeaderboardPeriod) => void; onLanguage: (language: LearningLanguage) => void;
}) {
  const board = useLeaderboard(language, period);
  const profile = useLeaderboardProfile();
  const title = <header className="app-page-title"><h1>{t("Leaderboard")}</h1></header>;
  if (board.isPending) return <div className="fidel-leaderboard">{title}<PageState kind="loading" title={t("Loading the leaderboard")} /></div>;
  if (board.isError || !board.data) return <div className="fidel-leaderboard">{title}<PageState kind="error" title={t("Couldn't load the leaderboard")} description={errorText(board.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => void board.refetch()} /></div>;
  const prompt = profile.data && !profile.data.name_confirmed ? <NamePrompt key={profile.data.public_name} profile={profile.data} /> : null;
  return <LeaderboardView board={board.data} period={period} language={language} onPeriod={onPeriod} onLanguage={onLanguage} namePrompt={prompt} />;
}
