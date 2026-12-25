import { Link } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle } from "lucide-react";
import type { SpacedReviewOverview } from "@/lib/api/reviews";
import "./memory-check.css";
import { dateLocale, t } from "@/i18n/translate";

type Props = { data?: SpacedReviewOverview; loading?: boolean; error?: string; onRetry?: () => void };

export function MemoryCheckView({ data, loading, error, onRetry }: Props) {
  const enoughWords = (data?.scheduled_count ?? 0) >= 2;
  const active = data?.active_session;
  const canStart = Boolean(active || (data?.due_count && enoughWords));
  const next = data?.next_review_at ? new Intl.DateTimeFormat(dateLocale(), { month: "short", day: "numeric" }).format(new Date(data.next_review_at)) : null;
  const questionCount = active ? Math.max(0, active.total_count - active.answers.length) : Math.min(10, data?.due_count ?? 0);
  return <section className="memory-check" aria-label={t("Vocabulary quiz")}>
    <div className="memory-check-copy">
      <h2>{t("Quiz yourself.")}</h2>
      {(loading || error || active || !canStart) && <p>{loading ? <><LoaderCircle size={17} className="memory-spinner" aria-hidden="true" /><span role="status">{t("Preparing your quiz")}</span></> : error ? <span role="alert">{error}</span> : active ? t("{count} of {totalCount} answered. Pick up your saved quiz.", { count: active.answers.length, totalCount: active.total_count }) : !enoughWords ? t("Learn at least two words. Your first quiz opens 3 days after learning.") : next ? t("You’re all caught up. Your next quiz opens {next}.", { next }) : t("Keep learning. A new quiz will appear when your words are ready.")}</p>}
      <details className="memory-schedule"><summary>{t("When do I get a quiz?")}</summary><p>{t("Words return after 3 days, then 2 weeks, 1 month, 3 months, 6 months and 1 year as you remember them. Missed words return after 1 day.")}</p></details>
    </div>
    <div className="memory-quiz-action">
      {!loading && !error && <p className="memory-question-count"><strong>{questionCount}</strong><span>{questionCount === 1 ? t("question") : t("questions")} {active ? t("left") : t("ready")}</span></p>}
      {active && <progress className="memory-saved-progress" value={active.answers.length} max={active.total_count} aria-label={t("Saved quiz progress")} />}
      {error ? <button type="button" className="memory-action" onClick={onRetry}>{t("Try again")}</button> : canStart ? <Link to="/review" search={{ start: true, mode: "spaced" }} className="memory-action">{active ? t("Continue quiz") : t("Start quiz")}<ArrowRight size={18} aria-hidden="true" /></Link> : !loading && <Link to="/Learn" className="memory-action memory-action-secondary">{t("Learn more words")}<ArrowRight size={18} aria-hidden="true" /></Link>}
    </div>
  </section>;
}
