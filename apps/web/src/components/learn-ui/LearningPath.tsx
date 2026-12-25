import { languageLabel } from "@/lib/languages";
import { ArrowRight, Check, ChevronDown, LockKeyhole, Play } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useLearningPath } from "@/hooks/use-learning-path";
import { useLearningProgress } from "@/hooks/use-learning-progress";
import { usePreferences } from "@/hooks/use-preferences";
import { PageState } from "@/components/common-ui/PageState";
import { characterForTopic } from "@/lib/character-cast";
import { NoelAside } from "@/components/onboarding/NoelAside";
import type { LearningPathResponse, ProgressSummary } from "@/lib/api/learning";
import "./learn-path.css";
import { errorText, msg, t, tn } from "@/i18n/translate";
import { topicText } from "@/i18n/labels";
import { Rich } from "@/i18n/parts";

export function LearningPathView({ path, progress }: { path: LearningPathResponse; progress: ProgressSummary }) {
  const lessons = path.levels.flatMap((level) => level.lessons);
  const ids = new Set(lessons.map((lesson) => lesson.id));
  const completed = new Set(progress.completed_lesson_keys);
  const finished = lessons.filter((lesson) => completed.has(lesson.id)).length;
  const attempt = progress.in_progress.find((item) => ids.has(item.lesson_key) && !completed.has(item.lesson_key));
  const next = lessons.find((lesson) => lesson.id === attempt?.lesson_key) ?? lessons.find((lesson) => !completed.has(lesson.id));
  const language = t(languageLabel(path.language_code));
  const companion = characterForTopic(path.language_code, next?.title ?? "education");
  return <>
    <header className="learn-page-title"><div><h1>{t("Your learning path")}</h1><p>{language}</p></div><Link to="/dictionary" search={{ category: undefined }} className="learn-dictionary">{t("Explore words")} <ArrowRight size={16} aria-hidden="true" /></Link></header>
    {!lessons.length ? <div className="learn-empty"><NoelAside step={1}>{t("Lessons for this language are being prepared. You can explore approved words in the Dictionary meanwhile.")}</NoelAside><PageState kind="empty" title={t("Lessons are on their way")} description={t("No lessons are available for this language yet.")} compact /><Link to="/dictionary" search={{ category: undefined }}>{t("Explore words")} <ArrowRight size={16} aria-hidden="true" /></Link></div> : <>
      <section className="learn-next" data-guide-target="Learn" aria-labelledby="learn-next-title">
        <img className="learn-teacher learn-cast-character" src={companion.image} alt="" width="76" height="84" />
        <div className="learn-next-copy">{!attempt && <p>{next ? t("Your next lesson") : t("Every lesson completed")}</p>}<h2 id="learn-next-title">{next ? topicText(next.title) : t("Look how far you’ve come.")}</h2><p>{next ? tn(next.word_count, "{count} word", "{count} words") + (attempt ? ` · ${t("{done} of {total} practice questions finished", { done: attempt.question_index, total: attempt.question_count })}` : "") : t("Keep familiar words fresh with a review.")}</p></div>
        {next ? <Link className="learn-start" to="/Learn/$lessonId" params={{ lessonId: next.id }} search={{ language_code: path.language_code }}>{attempt ? t("Continue lesson") : t("Start lesson")}<ArrowRight size={18} aria-hidden="true" /></Link> : <Link className="learn-start" to="/review" search={{ start: false }}>{t("Review words")}<ArrowRight size={18} aria-hidden="true" /></Link>}
      </section>
      <div className="learn-overall"><p><Rich text={msg("{done} of {total} lessons completed")} values={{ done: <strong>{finished}</strong>, total: lessons.length }} /></p><progress value={finished} max={lessons.length} aria-label={t("Learning path completion")} /></div>
      <div className="learn-units">{path.levels.map((level) => {
        const done = level.lessons.filter((lesson) => completed.has(lesson.id)).length;
        const active = level.lessons.some((lesson) => lesson.id === next?.id);
        return <details key={level.id} className="learn-unit" open={active || (!next && done > 0)}>
          <summary><span className={`learn-unit-marker${done === level.lessons.length && done > 0 ? " is-done" : active ? " is-active" : ""}`} aria-hidden="true">{done === level.lessons.length && done > 0 ? <Check size={18} /> : <span />}</span><span className="learn-unit-title"><h2>{topicText(level.title)}</h2><span>{tn(level.total_words, "{count} word", "{count} words")}</span></span><span className="learn-unit-count">{done}/{level.lessons.length}<span> {t("completed")}</span></span><ChevronDown className="learn-chevron" size={18} aria-hidden="true" /></summary>
          <ol className="learn-trail">{level.lessons.map((lesson, index) => {
            const state = completed.has(lesson.id) ? "done" : lesson.id === next?.id ? "active" : "locked";
            return <li key={lesson.id} className={`learn-stop is-${state}`}><div className="learn-stop-layout"><span className="learn-node" aria-hidden="true">{state === "done" ? <Check size={21} /> : state === "active" ? <Play size={20} fill="currentColor" /> : <LockKeyhole size={18} />}</span><div className="learn-stop-copy"><h3>{topicText(lesson.title)}</h3><span>{tn(lesson.word_count, "{count} word", "{count} words")}{state === "done" ? ` · ${t("Completed")}` : state === "active" ? ` · ${t("Up next")}` : <span className="sr-only"> · {t("Locked")}</span>}</span></div>{state !== "locked" && <Link className="learn-stop-link" to="/Learn/$lessonId" params={{ lessonId: lesson.id }} search={{ language_code: path.language_code }} aria-label={state === "done" ? t("Practise {title}", { title: topicText(lesson.title) }) : t("Start {title}", { title: topicText(lesson.title) })}><ArrowRight size={20} aria-hidden="true" /></Link>}</div>{index < level.lessons.length - 1 && <svg className="learn-trail-line" viewBox="0 0 88 38" preserveAspectRatio="none" aria-hidden="true"><path d={index % 2 === 0 ? "M24 0 C24 20 64 18 64 38" : "M64 0 C64 20 24 18 24 38"} /></svg>}</li>;
          })}</ol>
        </details>;
      })}</div>
    </>}
  </>;
}

export function LearningPath() {
  const preferences = usePreferences();
  const progress = useLearningProgress();
  const path = useLearningPath(preferences.data?.learning_language ?? "om");
  if (preferences.isPending || progress.isPending || path.isPending) return <PageState kind="loading" title={t("Loading your learning path")} />;
  if (preferences.isError || progress.isError || path.isError || !path.data || !progress.data) return <><h1>{t("Your learning path")}</h1><PageState kind="error" title={t("Couldn't load your learning path")} description={errorText(preferences.error ?? progress.error ?? path.error, "Please try again.")} actionLabel={t("Try again")} onAction={() => { void preferences.refetch(); void progress.refetch(); void path.refetch(); }} /></>;
  return <LearningPathView path={path.data} progress={progress.data} />;
}
