import type { CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { useSentences } from "@/hooks/use-sentences";
import { usePreferences } from "@/hooks/use-preferences";
import type { SentenceExercise } from "@/lib/api/sentences";
import { bankOrder, pickSentenceSession, sentenceReadiness } from "@/components/learn-ui/lesson/sentence-plan";
import "./sentences.css";
import { t, tn } from "@/i18n/translate";

/** Presentation only, so the entry can be previewed without auth. */
export function SentenceReviewEntryView({ exercises, languageCode }: { exercises: SentenceExercise[]; languageCode: string }) {
  const { ready, fresh } = sentenceReadiness(exercises);
  const preview = pickSentenceSession(exercises, 1)[0] ?? exercises[0];
  const detail = fresh > 0 ? tn(fresh, "{count} new sentence is ready", "{count} new sentences are ready")
    : ready > 0 ? tn(ready, "{count} sentence to build again", "{count} sentences to build again")
    : t("A sentence opens once you’ve learned every word in it.");
  return <Link to="/review/sentences" className="sentence-entry">
    <span className="sentence-entry-tiles" aria-hidden="true" lang={languageCode}>
      {bankOrder(preview.tiles, preview.id).slice(0, 3).map((tile, index) =>
        <span key={tile.id} style={{ "--tile-index": index } as CSSProperties}>{ready > 0 ? tile.text : ""}</span>)}
    </span>
    <div className="sentence-entry-copy">
      <h2>{t("Build sentences")}</h2>
      <p>{detail}</p>
    </div>
    <span className="sentence-entry-cta"><span>{ready > 0 ? t("Start building") : t("See how")}</span><ArrowRight size={16} aria-hidden="true" /></span>
  </Link>;
}

/** Review page entry, shown only when the learner's language has sentences. */
export function SentenceReviewEntry() {
  const preferences = usePreferences();
  const languageCode = preferences.data?.learning_language;
  const sentences = useSentences(languageCode);
  if (!languageCode || !sentences.data?.exercises.length) return null;
  return <SentenceReviewEntryView exercises={sentences.data.exercises} languageCode={languageCode} />;
}
