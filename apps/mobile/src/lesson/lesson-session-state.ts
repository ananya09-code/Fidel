import type { LessonAttempt } from "@/lib/api/learning";
import { correctRun, type EncouragementEvent } from "../../../web/src/components/learn-ui/lesson/encouragement.ts";

export function availableLessonWords<T extends { id: string }>(words: T[], practiced: ReadonlySet<string>, attempt?: Pick<LessonAttempt, "answers"> | null) {
  // Repeating a finished lesson uses every word. Filtering by the new answers would drop the rest of the session.
  if (words.every((word) => practiced.has(word.id))) return words;
  const active = new Set(attempt?.answers.map((answer) => answer.question_id));
  return words.filter((word) => !practiced.has(word.id) || active.has(word.id));
}

export function firstUnansweredWord(words: { id: string }[], answers: LessonAttempt["answers"]) {
  const answered = new Set(answers.map((answer) => answer.question_id));
  return words.findIndex((word) => !answered.has(word.id));
}

export function mayFinishLesson(words: { id: string }[], attempt: Pick<LessonAttempt, "question_count" | "answers">) {
  return words.length === attempt.question_count && words.length > 0 && firstUnansweredWord(words, attempt.answers) === -1;
}

export function lessonAnswerFeedback(wordId: string, answers: LessonAttempt["answers"]): EncouragementEvent | undefined {
  const answer = answers.find((item) => item.question_id === wordId);
  if (!answer) return undefined;
  const results = Object.fromEntries(answers.map(({ question_id, is_correct }) => [question_id, is_correct ? question_id : ""]));
  return { id: wordId, outcome: answer.is_correct ? "correct" : "incorrect", turn: answers.length, streak: correctRun(results) };
}
