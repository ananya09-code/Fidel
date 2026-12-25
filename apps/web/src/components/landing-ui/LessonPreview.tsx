import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, Pause, RotateCcw, Volume2 } from "lucide-react";
import { FidelTeacherMark } from "@/components/common-ui/FidelTeacherMark";
import { getWords } from "@/lib/api/words";
import "./lesson-preview.css";
import { msg, t } from "@/i18n/translate";
import { MeaningOrder } from "@/i18n/parts";

const steps = [msg("Learn"), msg("Practise"), msg("Review")] as const;
const words = [
  { text: "Galatoomi", english: "Thank you", amharic: "አመሰግናለሁ" },
  { text: "Buna", english: "Coffee", amharic: "ቡና" },
];

/** A deliberately unsaved sample, separate from authenticated lesson progress. */
export function LessonPreview() {
  const [active, setActive] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [feedback, setFeedback] = useState(() => t("Pick a word, then its meaning."));
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);
  const [loadAudio, setLoadAudio] = useState(false);
  const recording = useQuery({
    queryKey: ["words", "landing-greeting"],
    queryFn: ({ signal }) => getWords({ language_code: "om", search: "Galatoomi", page_size: 10 }, signal),
    enabled: loadAudio,
    staleTime: 60 * 60_000,
    retry: false,
  });
  const audioUrl = recording.data?.data.find(word => word.text.toLowerCase() === "galatoomi" && word.audio.available)?.audio.url;

  useEffect(() => () => { player.current?.pause(); }, []);

  async function listen() {
    setLoadAudio(true);
    if (!audioUrl) return;
    if (playing) { player.current?.pause(); setPlaying(false); return; }
    let audio = player.current;
    if (!audio) {
      audio = new Audio(audioUrl);
      audio.addEventListener("ended", () => setPlaying(false));
      audio.addEventListener("pause", () => setPlaying(false));
      player.current = audio;
    }
    setAudioError(false);
    try { await audio.play(); setPlaying(true); } catch { setAudioError(true); setPlaying(false); }
  }

  function match(index: number) {
    if (selected === null) { setFeedback(t("Choose an Afaan Oromoo word first.")); return; }
    if (selected !== index) { setFeedback(t("Almost. Try the other meaning.")); return; }
    const next = [...matched, index];
    setMatched(next);
    setSelected(null);
    setFeedback(next.length === 2 ? t("Two little words. Two new connections.") : t("That’s a match. One more to go."));
  }

  function reset() {
    setActive(0); setFlipped(false); setSelected(null); setMatched([]);
    setFeedback(t("Pick a word, then its meaning.")); setRevealed(false); setReviewed(false);
    player.current?.pause(); setPlaying(false);
  }

  return <section id="practice" className="editorial-section lesson-preview" aria-labelledby="practice-heading">
    <div className="editorial-section-intro">
      <h2 id="practice-heading">{t("Learn it, say it,")}<br />{t("keep it.")}</h2>
      <div><p>{t("A small thank-you goes a long way.")}<br />{t("Try taking one through Fidel.")}</p><p className="lesson-preview-note">{t("Sample lesson · your progress isn’t saved here.")}</p></div>
    </div>
    <div className="lesson-preview-nav" role="group" aria-label={t("Explore the sample lesson")}>
      {steps.map((step, index) => <button key={step} type="button" aria-pressed={active === index} onClick={() => setActive(index)}>{t(step)}<ArrowRight size={18} aria-hidden="true" /></button>)}
      <button type="button" className="lesson-preview-reset" aria-label={t("Restart sample lesson")} onClick={reset}><RotateCcw size={18} aria-hidden="true" /></button>
    </div>
    <div className="lesson-preview-spread" data-ui="Sample Fidel lesson">
      <article className={`lesson-preview-panel preview-learn ${active === 0 ? "is-active" : ""}`} aria-labelledby="preview-learn-title">
        <div className="preview-panel-heading"><h3 id="preview-learn-title">{t("Meet your first word.")}</h3><span>{t("Afaan Oromoo")}</span></div>
        <button className={`preview-flashcard ${flipped ? "is-flipped" : ""}`} type="button" onClick={() => setFlipped(value => !value)} aria-label={flipped ? t("Show Galatoomi") : t("Flip Galatoomi to see its meaning")} aria-pressed={flipped}>
          <span className="preview-card-inner">
            <span className="preview-card-face"><span lang="om" className="preview-large-word">Galatoomi</span><span>Ga-la-too-mi</span><span className="preview-card-hint">{t("Tap to turn it over")} <RotateCcw size={15} aria-hidden="true" /></span></span>
            <span className="preview-card-face preview-card-back"><MeaningOrder amharic="አመሰግናለሁ"><span className="preview-large-word">Thank you</span><span lang="am">አመሰግናለሁ</span></MeaningOrder><span className="preview-card-hint">{t("A conversation starts here.")}</span></span>
          </span>
        </button>
        <div className="preview-audio-row"><button type="button" onClick={() => void listen()} disabled={loadAudio && !audioUrl && (recording.isFetching || recording.isFetched)}>{playing ? <Pause size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}{playing ? t("Pause") : audioUrl ? t("Listen") : loadAudio ? recording.isFetching ? t("Finding audio…") : t("Audio unavailable") : t("Find native audio")}</button><span>{audioError ? t("Audio couldn’t play. Try again.") : t("Hear it. Then make it yours.")}</span></div>
        <button type="button" className="preview-mobile-next" onClick={() => setActive(1)}>{t("Try a match")} <ArrowRight size={18} aria-hidden="true" /></button>
      </article>

      <article className={`lesson-preview-panel preview-practise ${active === 1 ? "is-active" : ""}`} aria-labelledby="preview-practise-title">
        <div className="preview-panel-heading"><h3 id="preview-practise-title">{t("Put two and two together.")}</h3><span>{t("Match the pairs")}</span></div>
        <div className="preview-match-grid">
          <div>{words.map((word, index) => <button type="button" key={word.text} lang="om" disabled={matched.includes(index)} aria-pressed={selected === index} onClick={() => { setSelected(index); setFeedback(t("Now choose its meaning.")); }} className={matched.includes(index) ? "is-matched" : ""}>{word.text}{matched.includes(index) && <Check size={17} aria-hidden="true" />}</button>)}</div>
          <div>{[1, 0].map(index => <button type="button" key={index} disabled={matched.includes(index)} onClick={() => match(index)} className={matched.includes(index) ? "is-matched" : ""}><span>{words[index].english}<span lang="am">{words[index].amharic}</span></span>{matched.includes(index) && <Check size={17} aria-hidden="true" />}</button>)}</div>
        </div>
        <div className="preview-teacher"><FidelTeacherMark /><p role="status">{feedback}</p></div>
        <button type="button" className="preview-mobile-next" onClick={() => setActive(2)}>{t("Come back to it")} <ArrowRight size={18} aria-hidden="true" /></button>
      </article>

      <article className={`lesson-preview-panel preview-review ${active === 2 ? "is-active" : ""}`} aria-labelledby="preview-review-title">
        <div className="preview-panel-heading"><h3 id="preview-review-title">{t("Remember this one?")}</h3><span>{t("A little later…")}</span></div>
        <div className="preview-recall"><p>{t("What does this word mean?")}</p><p lang="om" className="preview-large-word">Galatoomi</p><div className="preview-recall-answer" aria-live="polite">{revealed ? <MeaningOrder amharic="አመሰግናለሁ"><span>Thank you</span><span lang="am">አመሰግናለሁ</span></MeaningOrder> : <span>{t("Let it come back to you.")}</span>}</div>
          <button className="preview-recall-button" type="button" disabled={reviewed} onClick={() => revealed ? setReviewed(true) : setRevealed(true)}>{reviewed ? <><Check size={18} aria-hidden="true" /> {t("A little more familiar")}</> : revealed ? t("I remembered it") : t("Reveal meaning")}</button>
        </div>
        <div className="preview-review-rhythm" aria-label={t("Example review intervals, adapted to your answers in the app")}><span className="is-done">{t("Today")}</span><span className={reviewed ? "is-done" : ""}>{t("In 3 days")}</span><span>{t("Later")}</span></div>
        <p className="preview-review-note" role="status">{reviewed ? t("That’s the idea. Your answers shape when words return.") : t("Words return over time, at a pace shaped by your answers.")}</p>
      </article>
    </div>
  </section>;
}
