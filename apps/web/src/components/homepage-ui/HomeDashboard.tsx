import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { DashboardSummary } from "@/lib/api/dashboard";
import type { QuestItem } from "@/lib/api/quests";
import type { NextLesson } from "@/lib/lesson-path";
import { characterForQuest } from "@/lib/character-cast";
import { NoelAside } from "@/components/onboarding/NoelAside";
import { homeNoelMoment } from "@/lib/noel";
import { WeeklyStreak } from "./WeeklyStreak";
import { TakeFidelCard } from "./TakeFidelCard";
import "./home.css";
import { dateLocale, msg, t, tn } from "@/i18n/translate";
import { topicText } from "@/i18n/labels";

type Props = {
  data: DashboardSummary;
  languageCode: "om" | "am" | "ti";
  topics: ReactNode;
  dailyWord: ReactNode;
  memoryCheck?: ReactNode;
  nextQuest?: QuestItem;
  /** Suggested between lessons, once the learner has started the path. */
  nextLesson?: NextLesson;
};

/** Presentation only: all learner figures come from the authenticated dashboard. */
export function HomeDashboard({ data, languageCode, topics, dailyWord, memoryCheck, nextQuest, nextLesson }: Props) {
  const current = data.current_lesson;
  const isNew = !nextLesson && !data.lessons_completed && !data.learned_words && !data.needs_review_words;
  const lessonTotal = current?.question_count ?? 0;
  const lessonDone = Math.min(lessonTotal, current?.question_index ?? 0);
  const noel = homeNoelMoment(data);
  const goalPercent = Math.min(100, data.words_learned_today / data.daily_word_goal * 100);

  return (
    <div className="fidel-home">
      <header className="home-title">
        <div>
          <h1>{languageCode === "om" ? "Akkam" : "ሰላም"}</h1>
        </div>
      </header>

      <section className="home-summary" aria-label={t("Your learning progress")}>
        <div className="home-goal" data-guide-target="Home">
          <h2>{t("Today’s word goal")}</h2>
          <p className="home-goal-value">{data.words_learned_today.toLocaleString()} <span>{t("/ {dailyWordGoal} words", { dailyWordGoal: data.daily_word_goal })}</span></p>
          <div className="home-track" role="progressbar" aria-label={t("Daily word goal")} aria-valuemin={0} aria-valuemax={data.daily_word_goal} aria-valuenow={Math.min(data.words_learned_today, data.daily_word_goal)}>
            <span style={{ width: `${goalPercent}%` }} />
          </div>
        </div>
        {[
          [t("Words learned"), data.learned_words],
          [t("Lessons completed"), data.lessons_completed],
        ].map(([label, value]) => (
          <div className="home-stat" key={label}>
            <h2>{label}</h2><p>{value.toLocaleString()}</p>
          </div>
        ))}
        <WeeklyStreak streakDays={data.streak_days} activity={data.weekly_activity} />
      </section>

      <div className="home-main-grid">
        <section className="home-next home-panel">
          <div className="home-section-heading"><h2>{t("Your next lesson")}</h2><Link to="/Learn" className="home-text-link">{t("Learning path")} <ArrowRight size={15} aria-hidden="true" /></Link></div>
          <div className="home-lesson-body">
            <h3>{current ? topicText(current.title) : nextLesson?.kind === "lesson" ? topicText(nextLesson.title) : nextLesson ? t("Look how far you’ve come.") : isNew ? t("Start with a few words") : t("Keep learning")}</h3>
            {!current && nextLesson && <p>{nextLesson.kind === "lesson" ? tn(nextLesson.word_count, "{count} word", "{count} words") : t("Keep familiar words fresh with a review.")}</p>}
            {noel && <NoelAside step={noel.step} className="home-lesson-noel">{noel.text}</NoelAside>}
          </div>
          {current && (
            <div className="home-lesson-progress">
              <div><span>{t("Session progress")}</span><span>{t("{lessonDone} / {lessonTotal} cards", { lessonDone, lessonTotal })}</span></div>
              <div className="home-track" role="progressbar" aria-label={t("Lesson session progress")} aria-valuemin={0} aria-valuemax={lessonTotal || 1} aria-valuenow={lessonDone}><span style={{ width: `${lessonTotal ? lessonDone / lessonTotal * 100 : 0}%` }} /></div>
            </div>
          )}
          <div className="home-lesson-actions">
            {current ? <Link className="home-primary" to="/Learn/$lessonId" params={{ lessonId: current.lesson_key }} search={{ language_code: languageCode }}>{t("Continue lesson")} <ArrowRight size={17} aria-hidden="true" /></Link>
              : nextLesson?.kind === "lesson" ? <Link className="home-primary" to="/Learn/$lessonId" params={{ lessonId: nextLesson.id }} search={{ language_code: languageCode }}>{t("Start lesson")} <ArrowRight size={17} aria-hidden="true" /></Link>
              : nextLesson ? <Link className="home-primary" to="/review" search={{ start: false }}>{t("Review words")} <ArrowRight size={17} aria-hidden="true" /></Link>
              : <Link className="home-primary" to="/Learn">{t("Start learning")} <ArrowRight size={17} aria-hidden="true" /></Link>}
            <Link to="/review" search={{ start: false }} className="home-review-link"><span>{t("Review your words")}</span><span>{t("{needsReviewWords} to review", { needsReviewWords: data.needs_review_words })} <ArrowRight size={15} aria-hidden="true" /></span></Link>
          </div>
        </section>
        <div className="home-word-panel home-panel">{dailyWord}</div>
      </div>

      <TakeFidelCard />

      {nextQuest && <section className="home-quest-invite" aria-labelledby="home-quest-title">
        <img src={characterForQuest(languageCode, nextQuest.id, nextQuest.character).image} alt="" width="66" height="82" loading="lazy" />
        <div><h2 id="home-quest-title">{t(nextQuest.title)}</h2><p>{nextQuest.locked ? nextQuest.missing_words.length ? tn(nextQuest.missing_words.length, "Collect {count} word to visit {name}.", "Collect {count} words to visit {name}.", { name: characterForQuest(languageCode, nextQuest.id, nextQuest.character).name }) : t(nextQuest.reasons[0] ?? msg("Keep learning to open this door.")) : t("{name} is waiting at the next door.", { name: characterForQuest(languageCode, nextQuest.id, nextQuest.character).name })}</p></div>
        <Link to="/quest" className="home-quest-link">{nextQuest.locked ? t("See the village") : t("Continue your quest")} <ArrowRight size={16} aria-hidden="true" /></Link>
      </section>}

      {memoryCheck}
      <div className="home-bottom-grid">
        <div className="home-panel">{topics}</div>
        <section className="home-panel home-history">
          <div className="home-section-heading"><h2>{t("Recent learning")}</h2><Link to="/profile" className="home-text-link">{t("Your activity")} <ArrowRight size={15} aria-hidden="true" /></Link></div>
          {data.recent_activity.length ? <ul>{data.recent_activity.slice(0, 3).map((activity, index) => (
            <li key={`${activity.occurred_at}-${index}`}>
              <div><h3>{topicText(activity.title)}</h3><p>{activity.kind === "lesson" ? t("Lesson") : t("Review")} <span aria-hidden="true">·</span> <time dateTime={activity.occurred_at}>{new Intl.DateTimeFormat(dateLocale(), { month: "short", day: "numeric" }).format(new Date(activity.occurred_at))}</time></p></div>
              <span className="home-result">{activity.correct_count} / {activity.total_count}<small>{t("correct")}</small></span>
            </li>
          ))}</ul> : <p className="home-empty">{t("Your completed lessons and reviews will appear here. Start a lesson to make your first entry.")}</p>}
        </section>
      </div>
    </div>
  );
}
