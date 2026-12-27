import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReviewSession } from "@/lib/api/reviews";
import { sampleQuiz, sampleReview, sampleReviewWords as words } from "./review-preview-data";
import { ReviewOverview } from "../review/ReviewOverview";
import { ReviewPractice } from "../lesson/Study";

const client = new QueryClient();
type Mode = "manual" | "spaced";

function sampleSession(mode: Mode, practiceWords: ReviewSession["words"]): ReviewSession {
  return { id: `sample-${mode}`, status: "in_progress", total_count: practiceWords.length,
    correct_count: 0, started_at: new Date().toISOString(), completed_at: null,
    words: practiceWords, answers: [], choice_words: words };
}

export function ReviewPreview({ goLearn, goDictionary, goFlashcards, scrollTop, practiceWordId }: {
  goLearn: () => void; goDictionary: () => void; goFlashcards: () => void; scrollTop: () => void; practiceWordId?: string;
}) {
  const [sessions, setSessions] = useState<Partial<Record<Mode, ReviewSession>>>(() => {
    const word = words.find(({ id }) => id === practiceWordId);
    return word ? { manual: sampleSession("manual", [word]) } : {};
  });
  const [mode, setMode] = useState<Mode | undefined>(() => sessions.manual ? "manual" : undefined);
  const current = mode && sessions[mode];

  function start(selectedMode: Mode) {
    const previous = sessions[selectedMode];
    if (previous?.status !== "in_progress") {
      const practiceWords = selectedMode === "spaced" ? words.slice(0, sampleQuiz.due_count) : words;
      setSessions((saved) => ({ ...saved, [selectedMode]: sampleSession(selectedMode, practiceWords) }));
    }
    setMode(selectedMode);
    scrollTop();
  }

  if (mode && current) return <QueryClientProvider client={client}>
    <ReviewPractice language="om" active={current} isQuiz={mode === "spaced"} preview onStepChange={scrollTop}
      onBack={() => { setMode(undefined); scrollTop(); }}
      onAnswer={async (wordId, selectedWordId) => {
        const answers = [...current.answers.filter((answer) => answer.word_id !== wordId), { word_id: wordId, is_correct: wordId === selectedWordId }];
        return { ...current, answers, correct_count: answers.filter((answer) => answer.is_correct).length };
      }}
      onFinish={async () => ({ ...current, status: "completed", completed_at: new Date().toISOString() })}
      onUpdate={(value) => setSessions((saved) => ({ ...saved, [mode]: value }))} />
  </QueryClientProvider>;

  const manual = sessions.manual;
  const quiz = sessions.spaced;
  const completed = [manual, quiz].flatMap((session) => session?.status === "completed" && session.completed_at ? [{
    id: session.id, total_count: session.total_count, correct_count: session.correct_count, completed_at: session.completed_at,
  }] : []).sort((a, b) => b.completed_at.localeCompare(a.completed_at));
  return <ReviewOverview data={{
    queue: manual?.status === "completed" ? [] : sampleReview.queue,
    active_session: manual?.status === "in_progress" ? manual : null,
    history: [...completed, ...sampleReview.history],
  }}
    spaced={{ ...sampleQuiz, due_count: quiz?.status === "completed" ? 0 : sampleQuiz.due_count,
      next_review_at: quiz?.status === "completed" ? new Date(Date.now() + 86_400_000).toISOString() : null,
      active_session: quiz?.status === "in_progress" ? quiz : null }}
    onStart={start} onRetryQuiz={() => {}} goLearn={goLearn} goDictionary={goDictionary} goFlashcards={goFlashcards} />;
}
