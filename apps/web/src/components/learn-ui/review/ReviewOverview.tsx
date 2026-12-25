import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle, Pause, Volume2 } from "lucide-react";
import { NoelAside } from "@/components/onboarding/NoelAside";
import type { ReviewOverview as ReviewData } from "@/lib/api/reviews";
import "./review.css";
import type { ReactNode } from "react";
import { dateLocale, t, tn } from "@/i18n/translate";
import { topicText } from "@/i18n/labels";
import { MeaningOrder } from "@/i18n/parts";

type Props = {
  data: ReviewData;
  onStart: () => void;
  isStarting?: boolean;
  error?: string | null;
  memoryCheck?: ReactNode;
  deckEntry?: ReactNode;
};

export function ReviewHeader() {
  return <header className="review-heading"><h1>{t("Review")}</h1></header>;
}

function sessionDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? t("Date unavailable") : new Intl.DateTimeFormat(dateLocale(), { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
}

export function ReviewOverview({ data, onStart, isStarting = false, error, memoryCheck, deckEntry }: Props) {
  const [hideMeanings, setHideMeanings] = useState(false);
  const [showAllWords, setShowAllWords] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => { audio.current?.pause(); }, []);
  const active = data.active_session;
  const words = showAllWords ? data.queue : data.queue.slice(0, 6);
  const history = showAllHistory ? data.history : data.history.slice(0, 4);
  const answered = active?.answers.length ?? 0;
  const canStart = Boolean(active || data.queue.length);

  function play(word: ReviewData["queue"][number]) {
    if (!word.audio_url) return;
    audio.current?.pause();
    if (playingId === word.id) {
      setPlayingId(null);
      return;
    }
    const player = new Audio(word.audio_url);
    audio.current = player;
    setAudioError(null);
    setPlayingId(word.id);
    player.onended = () => { if (audio.current === player) setPlayingId(null); };
    void player.play().catch(() => {
      if (audio.current !== player) return;
      setPlayingId(null);
      setAudioError(t("Couldn’t play {word}. Try listening again.", { word: word.text }));
    });
  }

  return <div className="fidel-review">
    <ReviewHeader />
    {memoryCheck}
    <section className="review-start-panel" aria-labelledby="review-start-title">
      <div className="review-start-copy" data-guide-target="Review">
        <h2 id="review-start-title">{active ? t("Pick up your review") : data.queue.length ? tn(data.queue.length, "{count} word to reconnect with", "{count} words to reconnect with") : t("A little room for new words")}</h2>
        {(active || !data.queue.length) && <p>{active ? t("{answered} of {total} answered. Your place is saved.", { answered, total: active.total_count }) : t("No words are waiting for review. Keep learning and come back when you need a refresher.")}</p>}
        {active && <progress value={answered} max={active.total_count} aria-label={t("Saved review progress")} />}
      </div>
      {canStart ? <button type="button" className="review-primary" disabled={isStarting} onClick={onStart}>{isStarting ? <LoaderCircle size={18} className="review-spinner" aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}{active ? t("Continue review") : t("Start review")}{isStarting && <span className="sr-only" role="status">{t("Preparing review")}</span>}</button> : <Link to="/Learn" className="review-primary">{t("Explore lessons")}<ArrowRight size={18} aria-hidden="true" /></Link>}
    </section>
    {error && <p className="review-error" role="alert">{error}</p>}
    {deckEntry}
    <div className="review-columns">
      <section className="review-queue" aria-labelledby="review-queue-title">
        <div className="review-section-heading"><h2 id="review-queue-title">{t("Words to revisit")}</h2>{data.queue.length > 0 && <button type="button" className="review-text-button" aria-pressed={hideMeanings} onClick={() => setHideMeanings(!hideMeanings)}>{hideMeanings ? t("Show meanings") : t("Hide meanings")}</button>}</div>
        {audioError && <p className="review-error" role="alert">{audioError}</p>}
        {words.length ? <ul className="review-words">{words.map((word) => <li key={word.id}>
          <div className="review-word-identity"><h3>{word.text}</h3><span>{topicText(word.category)}</span></div>
          <div className="review-meanings">{hideMeanings ? <p className="review-recall-prompt">{t("Can you remember it?")}</p> : <dl><MeaningOrder amharic={word.amharic}><div><dt>{t("English")}</dt><dd>{word.meaning}</dd></div><div><dt>{t("Amharic")}</dt><dd lang="am">{word.amharic ?? t("Translation unavailable")}</dd></div></MeaningOrder></dl>}</div>
          <button type="button" className="review-listen" disabled={!word.audio_url} onClick={() => play(word)} aria-label={playingId === word.id ? t("Pause {word}", { word: word.text }) : t("Listen to {word}", { word: word.text })} title={word.audio_url ? t("Listen to pronunciation") : t("Audio unavailable")}>{playingId === word.id ? <Pause size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}</button>
        </li>)}</ul> : <div className="review-empty"><h3>{t("Nothing to revisit right now.")}</h3><NoelAside step={1}>{t("Words you mark for review in the Dictionary will appear here.")}</NoelAside><Link to="/dictionary" search={{ category: undefined }}>{t("Find a word")}<ArrowRight size={16} aria-hidden="true" /></Link></div>}
        {data.queue.length > 6 && <button type="button" className="review-more" aria-expanded={showAllWords} onClick={() => setShowAllWords(!showAllWords)}>{showAllWords ? t("Show fewer words") : t("Show all {count} words", { count: data.queue.length })}</button>}
      </section>
      <section className="review-history" aria-labelledby="review-history-title">
        <div className="review-section-heading"><h2 id="review-history-title">{t("Recent practice")}</h2></div>
        {history.length ? <ul>{history.map((session) => <li key={session.id}><time dateTime={session.completed_at}>{sessionDate(session.completed_at)}</time><div className="review-result"><strong>{session.correct_count}/{session.total_count}<span className="sr-only"> {t("correct")}</span></strong></div></li>)}</ul> : <div className="review-history-empty"><p>{t("Your first review goes here.")}</p><span>{t("Finish a session to see how it went.")}</span></div>}
        {data.history.length > 4 && <button type="button" className="review-more" aria-expanded={showAllHistory} onClick={() => setShowAllHistory(!showAllHistory)}>{showAllHistory ? t("Show fewer sessions") : t("Show all recent sessions")}</button>}
      </section>
    </div>
  </div>;
}
