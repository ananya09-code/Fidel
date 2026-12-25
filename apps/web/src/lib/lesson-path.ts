import type { LearningPathResponse, ProgressSummary } from "@/lib/api/learning";

export type LessonState = "done" | "active" | "open" | "locked";

/**
 * Which lesson comes next and which ones can be opened, shared by web and mobile.
 *
 * A started lesson is offered before a new one. Every lesson up to the furthest
 * one the learner has started or finished stays open, so changing the lesson
 * order never locks something they could already open.
 */
export function lessonPathState(
  path: Pick<LearningPathResponse, "levels">,
  progress: Pick<ProgressSummary, "completed_lesson_keys" | "practiced_word_ids_by_lesson" | "in_progress">,
) {
  const lessons = path.levels.flatMap((level) => level.lessons);
  const completed = new Set(progress.completed_lesson_keys);
  const position = new Map(lessons.map((lesson, index) => [lesson.id, index]));
  const practised = (id: string) => (progress.practiced_word_ids_by_lesson[id]?.length ?? 0) > 0;
  const attempt = progress.in_progress.find((item) => position.has(item.lesson_key) && !completed.has(item.lesson_key));
  const unfinished = lessons.filter((lesson) => !completed.has(lesson.id));
  const next = unfinished.find((lesson) => lesson.id === attempt?.lesson_key)
    ?? unfinished.find((lesson) => practised(lesson.id))
    ?? unfinished[0];

  const started = new Set(progress.in_progress.map((item) => item.lesson_key));
  const furthest = lessons.reduce((last, lesson, index) =>
    completed.has(lesson.id) || started.has(lesson.id) || practised(lesson.id) ? index : last, -1);
  const stateOf = (id: string): LessonState => completed.has(id) ? "done"
    : id === next?.id ? "active"
    : (position.get(id) ?? Infinity) <= furthest ? "open" : "locked";

  return { lessons, completed, attempt, next, stateOf, started: furthest >= 0 };
}

export type NextLesson = { kind: "lesson"; id: string; title: string; word_count: number } | { kind: "complete" };

/** What Home suggests between lessons. Undefined for a new learner, or while a course has no lessons. */
export function homeNextLesson(...input: Parameters<typeof lessonPathState>): NextLesson | undefined {
  const { lessons, next, started } = lessonPathState(...input);
  if (!started || !lessons.length) return undefined;
  return next ? { kind: "lesson", id: next.id, title: next.title, word_count: next.word_count } : { kind: "complete" };
}
