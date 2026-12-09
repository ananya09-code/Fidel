import type { CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { useSentences } from "@/hooks/use-sentences";
import { usePreferences } from "@/hooks/use-preferences";
import type { SentenceExercise } from "@/lib/api/sentences";
import { bankOrder, pickSentenceSession, sentenceReadiness } from "@/components/learn-ui/lesson/sentence-plan";
import "./sentences.css";

/** Presentation only, so the card can be previewed without auth. */
export function SentenceLearnCardView({ exercises, languageCode }: { exercises: SentenceExercise[]; languageCode: string }) {
  const { ready, fresh } = sentenceReadiness(exercises);
  const preview = pickSentenceSession(exercises, 1)[0] ?? exercises[0];
  const headline = fresh > 0 ? `${fresh} ${fresh === 1 ? "sentence is" : "sentences are"} ready for you`
    : ready > 0 ? "Build your sentences again" : "Your words will become sentences";
  const detail = ready > 0 ? "Put words you’ve learned in order and hear them spoken."
    : "A sentence opens once you’ve learned every word in it.";
  return <Link to="/Learn/sentences" className="learn-sentences-card" aria-label={`Build sentences: ${headline}`}>
    <span className="learn-sentences-tiles" aria-hidden="true" lang={languageCode}>
      {bankOrder(preview.tiles, preview.id).slice(0, 4).map((tile, index) => <span key={tile.id} style={{ "--tile-index": index } as CSSProperties}>{ready > 0 ? tile.text : ""}</span>)}
    </span>
    <span className="learn-sentences-copy">
      <span className="learn-sentences-kicker">Build sentences</span>
      <strong>{headline}</strong>
      <span>{detail}</span>
    </span>
    <span className="learn-sentences-direction">{ready > 0 ? "Start" : "See how"}<ArrowRight size={18} aria-hidden="true" /></span>
  </Link>;
}

/** Shown on Learn only when the learner's language has sentences. */
export function SentenceLearnCard() {
  const preferences = usePreferences();
  const languageCode = preferences.data?.learning_language;
  const sentences = useSentences(languageCode);
  if (!languageCode || !sentences.data?.exercises.length) return null;
  return <SentenceLearnCardView exercises={sentences.data.exercises} languageCode={languageCode} />;
}
