import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { SentenceRound } from "@/components/learn-ui/lesson/SentenceRound";
import { pickSentenceSession } from "@/components/learn-ui/lesson/sentence-plan";
import type { SentenceExercise } from "@/lib/api/sentences";
import type { CastMember } from "@/lib/character-cast";
import "./sentences.css";

const SESSION_SIZE = 5;

/**
 * A short run of sentences built from words the learner already knows. The
 * list is chosen once when the session starts, so saving an answer (which
 * refreshes the catalogue) never reshuffles the sentences mid-session.
 */
export function SentenceSession({ exercises, character }: { exercises: SentenceExercise[]; character: CastMember }) {
  const [round, setRound] = useState(0);
  const [session, setSession] = useState(() => pickSentenceSession(exercises, SESSION_SIZE));
  const [index, setIndex] = useState(0);
  const [built, setBuilt] = useState(0);

  if (!session.length) return <SentenceWaiting exercises={exercises} character={character} />;

  if (index >= session.length) {
    return <section className="fidel-study sentence-session-done" aria-labelledby="sentence-done-title">
      <img src={character.image} alt="" width={116} height={140} />
      <div>
        <p className="sentence-session-kicker">Sentences · Your words</p>
        <h1 id="sentence-done-title">{built > 0 ? `You built ${built} ${built === 1 ? "sentence" : "sentences"}.` : "Thanks for practising."}</h1>
        <p>{built === 1 ? "It came from words you learned." : built > 1 ? "Every one came from words you learned." : "Sentences get easier with every word you learn. Come back any time."}</p>
        <div className="sentence-session-actions">
          <button type="button" className="study-primary" onClick={() => { setSession(pickSentenceSession(exercises, SESSION_SIZE)); setIndex(0); setBuilt(0); setRound(round + 1); }}>Practise again<ArrowRight size={18} aria-hidden="true" /></button>
          <Link to="/review" search={{ start: false }} className="study-secondary">Back to Review</Link>
        </div>
      </div>
    </section>;
  }

  const last = index === session.length - 1;
  return <SentenceRound key={`${round}-${session[index].id}`} exercise={session[index]} character={character}
    kicker="Sentences · Your words" progress={`${index + 1} of ${session.length}`}
    continueLabel={last ? "Finish" : "Next sentence"}
    onBuilt={() => setBuilt((count) => count + 1)} onContinue={() => setIndex(index + 1)} />;
}

/** Nothing to build yet: say what opens a sentence, without counting what's missing against the learner. */
function SentenceWaiting({ exercises, character }: { exercises: SentenceExercise[]; character: CastMember }) {
  const close = exercises.filter((exercise) => exercise.audio_available && exercise.missing_words.length === 1);
  return <section className="fidel-study sentence-session-done" aria-labelledby="sentence-waiting-title">
    <img src={character.image} alt="" width={116} height={140} />
    <div>
      <p className="sentence-session-kicker">Sentences · Your words</p>
      <h1 id="sentence-waiting-title">Your sentences are growing.</h1>
      <p>A sentence opens once you’ve learned every word in it. Keep going with your lessons and they’ll appear here.</p>
      {close.length > 0 && <p className="sentence-session-close">
        {close.length === 1 ? "One sentence is" : `${close.length} sentences are`} one word away:{" "}
        {[...new Set(close.flatMap((exercise) => exercise.missing_words))].slice(0, 4).map((word, position, list) =>
          <span key={word}><strong lang={exercises[0]?.language_code}>{word}</strong>{position < list.length - 1 ? ", " : "."}</span>)}
      </p>}
      <div className="sentence-session-actions"><Link to="/Learn" className="study-primary">Go to lessons<ArrowRight size={18} aria-hidden="true" /></Link><Link to="/review" search={{ start: false }} className="study-secondary">Back to Review</Link></div>
    </div>
  </section>;
}
