import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { useReviewDeckTotal } from "@/hooks/use-review-deck";
import { learnedWordsLabel } from "@/lib/review-deck";
import "./flashcard-deck.css";

/** Overview card that opens the flashcard deck. Hidden until the count loads. */
export function FlashcardDeckEntry() {
  const total = useReviewDeckTotal();
  if (total.data === undefined) return null;
  const count = total.data;
  return <Link to="/review" search={{ start: false, view: "deck" }} className="deck-entry">
    <span className="deck-entry-stack" aria-hidden="true"><span /><span /><span>ፊ</span></span>
    <div className="deck-entry-copy">
      <h2>Your flashcards</h2>
      <p>{count ? learnedWordsLabel(count) + ". Flip through them, or hide the meaning and test yourself." : "Words you get right in lessons and reviews collect here."}</p>
    </div>
    <span className="deck-entry-cta"><span>Browse cards</span><ArrowRight size={16} aria-hidden="true" /></span>
  </Link>;
}
