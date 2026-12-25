import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle, Pause, RotateCcw, Shuffle, Volume2 } from "lucide-react";

import { NoelAside } from "@/components/onboarding/NoelAside";
import type { DeckWord } from "@/lib/api/reviews";
import {
  deckReducer, initialDeckState, learnedWordsLabel, readHideMeaning, writeHideMeaning,
} from "@/lib/review-deck";
import "./review.css";
import "./flashcard-deck.css";
import { t, tn } from "@/i18n/translate";
import { amharicLeads, topicText } from "@/i18n/labels";
import { MeaningOrder } from "@/i18n/parts";

type Props = {
  words: DeckWord[];
  total: number;
  isLoadingMore?: boolean;
  loadMoreError?: string | null;
  onRetryLoadMore?: () => void;
  onBack: () => void;
};

type Snapshot = { word: DeckWord; revealed: boolean; direction: "next" | "previous"; fromX: number };

/* Motion language: cards are physical. They slide off the top of the stack,
   the next card rises from underneath, and flips settle with a small overshoot. */
const SETTLE = "cubic-bezier(.22,1,.36,1)";
const THROW = "cubic-bezier(.32,.72,0,1)";
const UNDER_1 = "translate3d(0,14px,0) scale(.955)";
const UNDER_2 = "translate3d(0,28px,0) scale(.91)";
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Listen({ word, playing, onToggle }: { word: DeckWord; playing: boolean; onToggle: () => void }) {
  return <button
    type="button" className="deck-listen" disabled={!word.audio_url}
    onClick={(event) => { event.stopPropagation(); onToggle(); }}
    aria-label={!word.audio_url ? t("Audio unavailable") : playing ? t("Pause {word}", { word: word.text }) : t("Listen to {word}", { word: word.text })}
    title={word.audio_url ? t("Listen to pronunciation") : t("Audio unavailable")}
  >{playing ? <Pause size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}</button>;
}

function Meanings({ word }: { word: DeckWord }) {
  return <dl className="deck-meanings">
    <MeaningOrder amharic={word.amharic}><div><dt>{t("English")}</dt><dd>{word.meaning}</dd></div>
    <div><dt>{t("Amharic")}</dt><dd lang="am">{word.amharic ?? t("Translation unavailable")}</dd></div></MeaningOrder>
  </dl>;
}

function CardFaces({ word, recall, revealed, playing, onToggleAudio }: {
  word: DeckWord; recall: boolean; revealed: boolean; playing: boolean; onToggleAudio: () => void;
}) {
  const topic = <span className="deck-topic">{topicText(word.category)}</span>;
  if (!recall) {
    return <div className="deck-card-inner">
      <div className="deck-face deck-front is-study">
        <div className="deck-face-top">{topic}<Listen word={word} playing={playing} onToggle={onToggleAudio} /></div>
        <h2 className="deck-word">{word.text}</h2>
        <Meanings word={word} />
      </div>
    </div>;
  }
  return <div className={"deck-card-inner is-3d" + (revealed ? " is-flipped" : "")}>
    <div className="deck-face deck-front" aria-hidden={revealed} inert={revealed}>
      <div className="deck-face-top">{topic}<Listen word={word} playing={playing} onToggle={onToggleAudio} /></div>
      <h2 className="deck-word">{word.text}</h2>
      <p className="deck-hint"><RotateCcw size={14} aria-hidden="true" />{t("Tap the card to see the meaning")}</p>
    </div>
    <div className="deck-face deck-back" aria-hidden={!revealed} inert={!revealed}>
      <div className="deck-face-top">{topic}<Listen word={word} playing={playing} onToggle={onToggleAudio} /></div>
      <p className="deck-back-word">{word.text}</p>
      {amharicLeads(word.amharic) ? <><p className="deck-back-meaning" lang="am">{word.amharic}</p><p className="deck-back-amharic" lang="en">{word.meaning}</p></> : <><p className="deck-back-meaning">{word.meaning}</p>
      <p className="deck-back-amharic" lang="am">{word.amharic ?? t("Amharic translation unavailable")}</p></>}
    </div>
  </div>;
}

export function FlashcardDeck({ words, total, isLoadingMore = false, loadMoreError, onRetryLoadMore, onBack }: Props) {
  const [state, dispatch] = useReducer(deckReducer, initialDeckState);
  // The deck only renders in the browser (its data needs a signed-in session), so storage is safe to read here.
  const [hideMeaning, setHideMeaning] = useState(() => readHideMeaning(typeof window === "undefined" ? null : window.localStorage));
  const [leaving, setLeaving] = useState<Snapshot | null>(null);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const liftRef = useRef<HTMLDivElement>(null);
  const leavingRef = useRef<HTMLDivElement>(null);
  const under1Ref = useRef<HTMLDivElement>(null);
  const under2Ref = useRef<HTMLDivElement>(null);
  const running = useRef<Animation[]>([]);
  const pointer = useRef<{ x: number; y: number; at: number; id: number } | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const refocus = useRef(false);
  const shownShuffle = useRef(0);

  const byId = useMemo(() => new Map(words.map((word) => [word.id, word])), [words]);
  useEffect(() => { dispatch({ type: "sync", ids: words.map((word) => word.id) }); }, [words]);
  useEffect(() => () => { audio.current?.pause(); running.current.forEach((animation) => animation.cancel()); }, []);

  const count = state.order.length;
  const finished = count > 0 && state.index >= count;
  const current = finished ? undefined : byId.get(state.order[state.index]);
  const remaining = count - state.index;
  const underCards = shuffling ? Math.min(2, Math.max(count - 1, 0)) : Math.min(2, Math.max(remaining - 1, 0));
  const shownTotal = Math.max(total, count);

  function settle() {
    running.current.forEach((animation) => animation.finish());
    running.current = [];
  }

  function track(...animations: (Animation | undefined)[]) {
    for (const animation of animations) if (animation) running.current.push(animation);
  }

  function stopAudio() {
    audio.current?.pause();
    audio.current = null;
    setPlayingId(null);
    setAudioError(null);
  }

  function toggleAudio(word: DeckWord) {
    if (!word.audio_url) return;
    if (playingId === word.id) {
      stopAudio();
      return;
    }
    audio.current?.pause();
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

  function move(direction: "next" | "previous") {
    if (shuffling) return;
    if (direction === "previous" && state.index === 0) return;
    if (direction === "next" && finished) return;
    settle();
    stopAudio();
    refocus.current = document.activeElement === cardRef.current;
    if (current && !reducedMotion()) setLeaving({ word: current, revealed: state.revealed, direction, fromX: dragX });
    setDragX(0);
    setDragging(false);
    dispatch({ type: direction });
  }

  function flip() {
    if (!hideMeaning || !current || shuffling) return;
    dispatch({ type: "flip" });
    if (reducedMotion() || !liftRef.current) return;
    track(liftRef.current.animate([
      { transform: "translate3d(0,0,0) scale(1)" },
      { transform: "translate3d(0,-10px,0) scale(1.035)", offset: .42 },
      { transform: "translate3d(0,0,0) scale(1)" },
    ], { duration: 620, easing: "cubic-bezier(.3,.7,.3,1)" }));
  }

  function shuffle() {
    if (count < 2 || shuffling) return;
    settle();
    stopAudio();
    setLeaving(null);
    const seed = Math.floor(Math.random() * 2 ** 31);
    if (reducedMotion()) {
      dispatch({ type: "shuffle", seed });
      return;
    }
    setShuffling(true);
  }

  // The riffle runs once the under cards are on screen; the new order is dealt when it ends.
  useLayoutEffect(() => {
    if (!shuffling) return;
    const top = cardRef.current ?? undefined;
    const options = { duration: 820, easing: "cubic-bezier(.45,0,.25,1)" };
    const animations = [
      top?.animate([
        { transform: "translate3d(0,0,0) rotate(0)" },
        { transform: "translate3d(-34%,-4px,0) rotate(-5deg)", offset: .25 },
        { transform: "translate3d(0,0,0) rotate(0)", offset: .5 },
        { transform: "translate3d(-22%,-2px,0) rotate(-3deg)", offset: .75 },
        { transform: "translate3d(0,0,0) rotate(0)" },
      ], options),
      under1Ref.current?.animate([
        { transform: UNDER_1 },
        { transform: "translate3d(34%,6px,0) scale(.97) rotate(5deg)", offset: .25 },
        { transform: UNDER_1, offset: .5 },
        { transform: "translate3d(22%,6px,0) scale(.97) rotate(3deg)", offset: .75 },
        { transform: UNDER_1 },
      ], options),
      under2Ref.current?.animate([
        { transform: UNDER_2 },
        { transform: "translate3d(0,14px,0) scale(.93)", offset: .25 },
        { transform: UNDER_2, offset: .5 },
        { transform: "translate3d(0,18px,0) scale(.92)", offset: .75 },
        { transform: UNDER_2 },
      ], options),
    ];
    track(...animations);
    let cancelled = false;
    void Promise.all(animations.map((animation) => animation?.finished)).then(() => {
      if (cancelled) return;
      setShuffling(false);
      dispatch({ type: "shuffle", seed: Math.floor(Math.random() * 2 ** 31) });
    }).catch(() => { if (!cancelled) setShuffling(false); });
    return () => { cancelled = true; };
  }, [shuffling]);

  // Deal the top card after a shuffle.
  useLayoutEffect(() => {
    if (state.shuffleCount === shownShuffle.current) return;
    shownShuffle.current = state.shuffleCount;
    if (reducedMotion() || !cardRef.current) return;
    track(cardRef.current.animate([
      { transform: UNDER_1, opacity: .4 },
      { transform: "translate3d(0,-8px,0) scale(1.015)", opacity: 1, offset: .6 },
      { transform: "translate3d(0,0,0) scale(1)", opacity: 1 },
    ], { duration: 520, easing: SETTLE }));
  }, [state.shuffleCount]);

  // Keep keyboard focus on the deck when the top card is replaced.
  const currentId = current?.id;
  useLayoutEffect(() => {
    if (refocus.current) cardRef.current?.focus({ preventScroll: true });
    refocus.current = false;
  }, [currentId]);

  // Card-to-card motion: runs after React has put the new top card in place.
  useLayoutEffect(() => {
    if (!leaving) return;
    const width = Math.min(cardRef.current?.clientWidth ?? leavingRef.current?.clientWidth ?? 480, 560);
    const tilt = leaving.fromX / 18;
    const animations: (Animation | undefined)[] = [];
    if (leaving.direction === "next") {
      animations.push(leavingRef.current?.animate([
        { transform: `translate3d(${leaving.fromX}px,0,0) rotate(${tilt}deg)`, opacity: 1 },
        { transform: `translate3d(${-width * 1.25}px,-28px,0) rotate(-16deg)`, opacity: 0 },
      ], { duration: 460, easing: THROW, fill: "forwards" }));
      animations.push(cardRef.current?.animate([
        { transform: UNDER_1, filter: "brightness(.97)" },
        { transform: "translate3d(0,0,0) scale(1)", filter: "brightness(1)" },
      ], { duration: 480, easing: SETTLE }));
      animations.push(under1Ref.current?.animate([{ transform: UNDER_2 }, { transform: UNDER_1 }], { duration: 480, easing: SETTLE }));
      animations.push(under2Ref.current?.animate([
        { transform: "translate3d(0,40px,0) scale(.87)", opacity: 0 },
        { transform: UNDER_2, opacity: 1 },
      ], { duration: 480, easing: SETTLE }));
    } else {
      animations.push(cardRef.current?.animate([
        { transform: `translate3d(${-width * 1.2}px,-24px,0) rotate(-14deg)`, opacity: 0 },
        { transform: "translate3d(0,0,0) rotate(0)", opacity: 1 },
      ], { duration: 520, easing: "cubic-bezier(.34,1.22,.64,1)" }));
      animations.push(leavingRef.current?.animate([
        { transform: `translate3d(${leaving.fromX}px,0,0) scale(1)`, opacity: 1 },
        { transform: UNDER_1, opacity: 0 },
      ], { duration: 420, easing: SETTLE, fill: "forwards" }));
    }
    track(...animations);
    const snapshot = leaving;
    void Promise.all(animations.map((animation) => animation?.finished)).then(() => {
      setLeaving((value) => (value === snapshot ? null : value));
    }).catch(() => {});
  }, [leaving]);

  function toggleHideMeaning() {
    const next = !hideMeaning;
    setHideMeaning(next);
    writeHideMeaning(window.localStorage, next);
    if (state.revealed) dispatch({ type: "flip" });
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select")) return;
    const onButton = Boolean(target.closest("button, a"));
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      if (!event.repeat) move(event.key === "ArrowRight" ? "next" : "previous");
    } else if ((event.key === " " || event.key === "Enter") && !onButton) {
      event.preventDefault();
      if (!event.repeat) flip();
    }
  }

  function resetDrag() {
    pointer.current = null;
    setDragging(false);
    setDragX(0);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (shuffling || (event.pointerType === "mouse" && event.button !== 0)) return;
    if ((event.target as HTMLElement).closest("button")) return;
    pointer.current = { x: event.clientX, y: event.clientY, at: performance.now(), id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    if (!dragging && Math.abs(event.clientY - start.y) > Math.max(12, Math.abs(dx))) {
      resetDrag();
      return;
    }
    if (!dragging && Math.abs(dx) < 6) return;
    setDragging(true);
    const atStart = dx > 0 && state.index === 0;
    setDragX(Math.max(-300, Math.min(300, dx * (atStart ? .18 : .9))));
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const elapsed = Math.max(performance.now() - start.at, 1);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    pointer.current = null;
    if (!dragging) {
      setDragX(0);
      if (Math.abs(dx) < 6 && elapsed < 600) flip();
      return;
    }
    const velocity = Math.abs(dx) / elapsed;
    if (Math.abs(dx) > 72 || (Math.abs(dx) > 24 && velocity > .55)) move(dx < 0 ? "next" : "previous");
    else resetDrag();
  }

  if (total === 0 && count === 0) {
    return <div className="fidel-review"><DeckHeader onBack={onBack} subtitle={t("No learned words yet")} />
      <section className="deck-empty">
        <h2>{t("Your flashcards will collect here")}</h2>
        <NoelAside step={1}>{t("Every word you get right in a lesson or a review becomes a flashcard you can come back to.")}</NoelAside>
        <Link to="/Learn" className="review-primary">{t("Start a lesson")}<ArrowRight size={18} aria-hidden="true" /></Link>
      </section>
    </div>;
  }

  const progress = count ? Math.min(state.index + (finished ? 0 : 1), count) / shownTotal : 0;
  const recall = hideMeaning;

  return <div className="fidel-review">
    <DeckHeader onBack={onBack} subtitle={learnedWordsLabel(shownTotal)} />
    <section className="deck" aria-label={t("Flashcards")} onKeyDown={onKeyDown}>
      <div className="deck-toolbar">
        <button
          type="button" role="switch" aria-checked={hideMeaning}
          className={"deck-switch" + (hideMeaning ? " is-on" : "")} onClick={toggleHideMeaning}
        >
          {hideMeaning ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          <span>{t("Hide meaning")}</span>
          <span className="deck-switch-track" aria-hidden="true"><span /></span>
        </button>
        <button type="button" className="deck-tool" onClick={shuffle} disabled={count < 2 || shuffling}>
          <Shuffle size={16} aria-hidden="true" className={shuffling ? "is-spinning" : undefined} />{t("Shuffle")}
        </button>
      </div>
      <div className="deck-progress" aria-hidden="true"><span style={{ transform: `scaleX(${progress})` }} /></div>
      <p className="deck-count" aria-live="polite">
        {finished ? t("All {count} cards done", { count }) : t("Card {min} of {shownTotal}", { min: Math.min(state.index + 1, count), shownTotal })}
        {isLoadingMore && <span className="deck-count-loading"><LoaderCircle size={12} aria-hidden="true" className="review-spinner" />{t("Loading more")}</span>}
      </p>

      <div className="deck-stage-clip">
        {finished ? <div className="deck-done" role="status">
          <span className="deck-done-stack" aria-hidden="true"><span /><span /><span /></span>
          <h2>{isLoadingMore ? t("Loading more of your words…") : t("You went through every card")}</h2>
          <p>{tn(count, "{count} word reviewed. Shuffle them for a fresh round, or start again from your newest words.", "{count} words reviewed. Shuffle them for a fresh round, or start again from your newest words.")}</p>
          <div className="deck-done-actions">
            <button type="button" className="review-primary" onClick={shuffle} disabled={count < 2}><Shuffle size={18} aria-hidden="true" />{t("Shuffle and go again")}</button>
            <button type="button" className="deck-tool" onClick={() => dispatch({ type: "restart" })}><RotateCcw size={16} aria-hidden="true" />{t("Start over")}</button>
          </div>
        </div> : <div className={"deck-stage" + (shuffling ? " is-shuffling" : "")}>
          {underCards >= 2 && <div ref={under2Ref} className="deck-under deck-under-2" aria-hidden="true"><span>ፊደል</span></div>}
          {underCards >= 1 && <div ref={under1Ref} className="deck-under deck-under-1" aria-hidden="true"><span>ፊደል</span></div>}
          {leaving && <div
            ref={leavingRef} aria-hidden="true" inert
            className={"deck-card is-leaving" + (leaving.direction === "previous" ? " is-tucking" : "")}
          >
            <div className="deck-card-lift"><CardFaces word={leaving.word} recall={recall} revealed={leaving.revealed} playing={false} onToggleAudio={() => {}} /></div>
          </div>}
          {current && <div
            key={current.id} ref={cardRef}
            className={"deck-card" + (dragging ? " is-dragging" : "") + (recall ? " is-recall" : "")}
            tabIndex={0} role="group" aria-roledescription={t("flashcard")}
            aria-label={[`${current.text}.`, t("Card {index} of {total}.", { index: state.index + 1, total: shownTotal }), recall && (state.revealed ? t("Meaning shown.") : t("Press Space to see the meaning."))].filter(Boolean).join(" ")}
            style={{ transform: `translate3d(${dragX}px,0,0) rotate(${dragX / 18}deg)` }}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={resetDrag}
          >
            <div ref={liftRef} className="deck-card-lift">
              <CardFaces word={current} recall={recall} revealed={state.revealed} playing={playingId === current.id} onToggleAudio={() => toggleAudio(current)} />
            </div>
          </div>}
        </div>}
      </div>

      {audioError && <p className="review-error" role="alert">{audioError}</p>}
      {loadMoreError && <p className="review-error" role="alert">{loadMoreError} {onRetryLoadMore && <button type="button" className="review-text-button" onClick={onRetryLoadMore}>{t("Try again")}</button>}</p>}

      {!finished && <div className="deck-controls">
        <button type="button" className="deck-nav" onClick={() => move("previous")} disabled={state.index === 0 || shuffling} aria-label={t("Previous card")}>
          <ArrowLeft size={18} aria-hidden="true" /><span>{t("Previous")}</span>
        </button>
        {recall && <button type="button" className="deck-flip" onClick={flip} disabled={shuffling} aria-expanded={state.revealed}>
          <RotateCcw size={16} aria-hidden="true" />{state.revealed ? t("Flip back") : t("Show meaning")}
        </button>}
        <button type="button" className="deck-nav is-next" onClick={() => move("next")} disabled={shuffling} aria-label={state.index === count - 1 ? t("Finish deck") : t("Next card")}>
          <span>{state.index === count - 1 ? t("Finish") : t("Next")}</span><ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>}
      {!finished && <p className="deck-hint-keys">{t("Swipe or use the arrow keys.")} {recall ? t("Tap or press Space to flip.") : t("Turn on Hide meaning to test yourself.")}</p>}
    </section>
  </div>;
}

function DeckHeader({ onBack, subtitle }: { onBack: () => void; subtitle: string }) {
  return <header className="deck-header">
    <button type="button" className="deck-return" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />{t("Review")}</button>
    <h1>{t("Your flashcards")}</h1>
    <p>{subtitle}</p>
  </header>;
}
