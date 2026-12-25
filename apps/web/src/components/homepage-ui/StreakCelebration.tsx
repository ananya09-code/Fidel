import { useEffect, useRef, useState, type CSSProperties } from "react";
import { X } from "lucide-react";

import type { DashboardSummary } from "@/lib/api/dashboard";
import { NoelGuide } from "@/components/onboarding/NoelGuide";
import { studyWeek } from "@/lib/weekly-streak";
import { celebrationKey, celebrationMilestone, milestoneCopy, milestoneTrack, shareText, type StreakMilestone } from "@/lib/streak-celebration";
import "./streak-celebration.css";
import { t } from "@/i18n/translate";
import { studyDayLabel } from "@/i18n/labels";

type Props = {
  userId: string | null | undefined;
  streakDays: number;
  activity: DashboardSummary["weekly_activity"];
  language: string;
};

/** Shown once per milestone day, after the learner's first study of the day lands on 3, 7, 14, 30 or 100 days. */
export function StreakCelebration({ userId, streakDays, activity, language }: Props) {
  const milestone = celebrationMilestone(streakDays, activity);
  const today = activity.at(-1)?.date;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!milestone || !userId || !today) return;
    const key = celebrationKey(userId, milestone, today);
    try { if (window.localStorage.getItem(key)) return; } catch { /* storage unavailable: still celebrate this visit */ }
    // Let Home paint first, then celebrate on top of it.
    const timer = window.setTimeout(() => {
      try { window.localStorage.setItem(key, "seen"); } catch { /* shown this visit only */ }
      setOpen(true);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [milestone, userId, today]);

  if (!open || !milestone) return null;
  return <StreakCelebrationDialog milestone={milestone} activity={activity} language={language} onClose={() => setOpen(false)} />;
}

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts from 0 to the milestone once, easing out; shows the final number at once under reduced motion. */
function useCountUp(target: number, delay: number, duration: number) {
  const [value, setValue] = useState(() => prefersReducedMotion() ? target : 0);
  useEffect(() => {
    if (prefersReducedMotion()) return; // already showing the final number
    let frame = 0;
    let start: number | null = null;
    const tick = (time: number) => {
      start ??= time;
      const t = Math.min(1, Math.max(0, (time - start - delay) / duration));
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, delay, duration]);
  return value;
}

export function StreakCelebrationDialog({ milestone, activity, language, onClose }: {
  milestone: StreakMilestone;
  activity: DashboardSummary["weekly_activity"];
  language: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const copy = milestoneCopy[milestone];
  const track = milestoneTrack(milestone);
  const week = studyWeek(activity);
  const count = useCountUp(milestone, 260, milestone >= 30 ? 900 : 650);
  const [shareNote, setShareNote] = useState("");

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    primary.current?.focus({ preventScroll: true });
    return () => { if (node?.open) node.close(); };
  }, []);

  const share = async () => {
    const text = shareText(milestone, language);
    try {
      if (navigator.share) { await navigator.share({ title: "Fidel", text, url: window.location.origin }); return; }
      await navigator.clipboard.writeText(`${text} ${window.location.origin}`);
      setShareNote(t("Copied. Paste it anywhere to share."));
    } catch (error) {
      if ((error as DOMException)?.name !== "AbortError") setShareNote(t("Couldn’t share from this browser."));
    }
  };

  return <dialog
    ref={dialog}
    className={`streak-celebration streak-celebration--${milestone}`}
    aria-labelledby="streak-celebration-title"
    aria-describedby="streak-celebration-line"
    onClose={onClose}
    onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
  >
    <div className="streak-card">
      <span className="streak-weave" aria-hidden="true" />
      <button type="button" className="streak-close" onClick={() => dialog.current?.close()} aria-label={t("Close")}><X size={22} aria-hidden="true" /></button>

      <div className="streak-hero" aria-hidden="true">
        <span className="streak-ring" />
        <span className="streak-diamond" />
        <span className="streak-number"><b>{count}</b><span lang="am">{copy.geez}</span></span>
        <span className="streak-noel"><NoelGuide step={copy.noelStep} /></span>
      </div>

      <p className="streak-tag">{t(copy.tag)}</p>
      <h2 id="streak-celebration-title" className="streak-title">{t("{milestone} day streak!", { milestone })}</h2>
      <p id="streak-celebration-line" className="streak-quote"><strong>{t("Noel")}</strong>{copy.line(language)}</p>

      {week.length > 0 && <ol className="streak-week" aria-label={t("This week’s study")}>
        {week.map((day, index) => <li key={day.date} className={`streak-day streak-day--${day.state}${day.isToday ? " streak-day--today" : ""}`} style={{ "--i": index } as CSSProperties} aria-label={studyDayLabel(day, day.state === "studied" ? t("studied") : t("not studied"))}>
          <span className="streak-day-mark" aria-hidden="true" /><span aria-hidden="true">{t(day.label).charAt(0)}</span>
        </li>)}
      </ol>}

      <div className="streak-track" role="img" aria-label={track.next ? t("Milestones: next is {next} days", { next: track.next }) : t("Every milestone reached")}>
        <div className="streak-track-line" aria-hidden="true"><span style={{ "--progress": track.progress } as CSSProperties} /></div>
        <ol aria-hidden="true">{track.stops.map((stop) => <li key={stop.days} className={`streak-stop streak-stop--${stop.state}`}><span />{stop.days}</li>)}</ol>
        <p aria-hidden="true">{track.next ? t("Next stop: {next} days", { next: track.next }) : t("Every milestone reached")}</p>
      </div>

      <div className="streak-actions">
        <button ref={primary} type="button" className="streak-primary" onClick={() => dialog.current?.close()}>{t("Keep going")}</button>
        <button type="button" className="streak-secondary" onClick={() => void share()}>{t("Share my streak")}</button>
        <p className="streak-share-note" role="status">{shareNote}</p>
      </div>
    </div>
  </dialog>;
}
