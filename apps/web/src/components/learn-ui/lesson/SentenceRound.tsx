import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, Volume2 } from "lucide-react";
import { useAuth } from "@clerk/tanstack-react-start";
import { useQueryClient } from "@tanstack/react-query";
import type { CastMember } from "@/lib/character-cast";
import { bankOrder } from "./sentence-plan";
import { sentenceQueryKey, submitSentenceAnswer, type SentenceAnswerResult, type SentenceExercise } from "@/lib/api/sentences";
import "./lesson.css";
import "./sentence-round.css";
import { errorText, t } from "@/i18n/translate";
import { amharicLeads } from "@/i18n/labels";

type Rects = Map<string, DOMRect>;

/** The element a tile is shown as right now: in the answer line once chosen, otherwise in the bank. */
const tileKey = (selected: readonly string[], id: string) => `${selected.includes(id) ? "answer" : "bank"}:${id}`;

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Build a sentence from word tiles. Tiles glide between the word bank and the
 * answer line so the learner sees each word take its place.
 */
export function SentenceRound({ exercise, character, onContinue, onBuilt, kicker = t("Practice · Use your words"), progress = t("Sentence"), continueLabel = t("Continue practice") }: {
  exercise: SentenceExercise;
  character: CastMember;
  onContinue: () => void;
  onBuilt?: () => void;
  kicker?: string;
  progress?: string;
  continueLabel?: string;
}) {
  const { getToken, userId } = useAuth();
  const queryClient = useQueryClient();
  const audio = useRef<HTMLAudioElement>(null);
  const answerLine = useRef<HTMLDivElement>(null);
  const tileElements = useRef(new Map<string, HTMLButtonElement>());
  const before = useRef<Rects | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<SentenceAnswerResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const tiles = exercise.tiles;
  const [bank] = useState(() => bankOrder(tiles, exercise.id));
  const built = Boolean(result?.is_correct);

  useEffect(() => () => { audio.current?.pause(); }, []);

  // FLIP: measure every tile before a move, then slide each one from where it was.
  useLayoutEffect(() => {
    const previous = before.current;
    before.current = null;
    if (!previous || reducedMotion()) return;
    for (const [id, from] of previous) {
      const element = tileElements.current.get(tileKey(selected, id));
      if (!element) continue;
      const to = element.getBoundingClientRect();
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      element.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
        { duration: 280, easing: "cubic-bezier(.2,.75,.25,1)" },
      );
    }
  }, [selected]);

  function register(key: string) {
    return (element: HTMLButtonElement | null) => {
      if (element) tileElements.current.set(key, element);
      else tileElements.current.delete(key);
    };
  }

  function arrange(next: string[]) {
    const rects: Rects = new Map();
    for (const tile of tiles) {
      const element = tileElements.current.get(tileKey(selected, tile.id));
      if (element) rects.set(tile.id, element.getBoundingClientRect());
    }
    before.current = rects;
    setSelected(next);
    setResult(null);
    setError(null);
  }

  async function play() {
    if (!audio.current) return;
    setError(null);
    try {
      audio.current.currentTime = 0;
      await audio.current.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
      setError(t("Audio couldn't play. You can still build the sentence."));
    }
  }

  async function check() {
    if (saving || selected.length !== tiles.length) return;
    setSaving(true);
    setError(null);
    try {
      const answer = await submitSentenceAnswer(getToken, exercise.id, selected);
      setResult(answer);
      if (answer.is_correct) {
        onBuilt?.();
        if (exercise.audio_url) void play();
        void queryClient.invalidateQueries({ queryKey: sentenceQueryKey(userId, exercise.language_code) });
      } else if (!reducedMotion()) {
        answerLine.current?.animate(
          [{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0)" }],
          { duration: 260, easing: "ease-out" },
        );
      }
    } catch (cause) {
      setError(errorText(cause, "Couldn't save this sentence. Try again."));
    } finally {
      setSaving(false);
    }
  }

  return <div className="fidel-study study-sentence-round">
    <header className="study-header"><span>{kicker}</span><span>{progress}</span></header>
    <h1>{t("Build a sentence")}</h1>
    <div className="study-sentence-scene">
      <img src={character.image} alt="" width={116} height={140} />
      <div className="study-sentence-speech">
        <span>{t("{name} says", { name: character.name })}</span>
        {exercise.language_code !== "am" && exercise.meaning && amharicLeads(exercise.meaning_amharic)
          ? <><strong lang="am">{exercise.meaning_amharic}</strong><span lang="en">{exercise.meaning}</span></>
          : <><strong>{exercise.meaning ?? t("Listen and put the words in order.")}</strong>
            {exercise.meaning_amharic && exercise.language_code !== "am" && <span lang="am">{exercise.meaning_amharic}</span>}</>}
        {exercise.audio_url && <button type="button" onClick={() => void play()} disabled={playing}><Volume2 size={18} aria-hidden="true" />{playing ? t("Playing…") : t("Listen to the sentence")}</button>}
      </div>
    </div>
    <p className="study-sentence-instruction" id={`${exercise.id}-instruction`}>{t("Tap the words in the order you would say them.")}</p>
    <div ref={answerLine} className={`study-sentence-answer${built ? " is-built" : ""}`} role="group" aria-label={t("Your sentence")} aria-describedby={`${exercise.id}-instruction`}>
      {selected.length === 0 && <span className="study-sentence-placeholder">{t("Your sentence will appear here")}</span>}
      {selected.map((id, index) => {
        const tile = tiles.find((item) => item.id === id)!;
        return <button type="button" key={id} ref={register(`answer:${id}`)} lang={exercise.language_code} style={{ "--tile-index": index } as CSSProperties}
          disabled={saving || built} onClick={() => arrange(selected.filter((item) => item !== id))} aria-label={t("Remove {text}", { text: tile.text })}>{tile.text}</button>;
      })}
    </div>
    <div className="study-sentence-bank" role="group" aria-label={t("Word bank")}>
      {bank.map((tile) => {
        const used = selected.includes(tile.id);
        return <button type="button" key={tile.id} ref={register(`bank:${tile.id}`)} lang={exercise.language_code} className={used ? "is-used" : undefined}
          disabled={used || saving || built} aria-hidden={used || undefined} tabIndex={used ? -1 : undefined}
          onClick={() => arrange([...selected, tile.id])}>{tile.text}</button>;
      })}
    </div>
    <div aria-live="polite">
      {result && <div className={`study-sentence-feedback ${result.is_correct ? "is-correct" : "is-try-again"}`} role="status">
        <strong>{result.is_correct ? t("You built it.") : t("Almost. Try another order.")}</strong>
        {result.is_correct ? <span lang={exercise.language_code}>{result.sentence}</span> : result.hint && <span>{t(result.hint)}</span>}
      </div>}
    </div>
    {error && <p className="study-error" role="alert">{error}</p>}
    <div className="study-sentence-actions">
      {built ? <>
        <span />
        <button type="button" className="study-primary" onClick={onContinue} autoFocus>{continueLabel}<ArrowRight size={18} aria-hidden="true" /></button>
      </> : <>
        <button type="button" className="study-text-button" disabled={saving} onClick={onContinue}>{t("Skip for now")}</button>
        <button type="button" className="study-primary" disabled={saving || selected.length !== tiles.length} onClick={() => void check()}>{saving ? t("Saving…") : t("Check")}<ArrowRight size={18} aria-hidden="true" /></button>
      </>}
    </div>
    {exercise.audio_url && <audio ref={audio} src={exercise.audio_url} preload="none" onEnded={() => setPlaying(false)} onError={() => { setPlaying(false); setError(t("Audio couldn't play. You can still build the sentence.")); }} />}
  </div>;
}
