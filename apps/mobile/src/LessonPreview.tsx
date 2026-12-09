import { useState } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { View } from "react-native";
import { getLessonWords, type LessonAttempt } from "@/lib/api/learning";
import type { SentenceExercise } from "@/lib/api/sentences";
import { listeningIndices, matchingIndices } from "../../web/src/components/learn-ui/lesson/exercise-plan";
import { topicLabel } from "../../web/src/components/homepage-ui/labels";
import { LessonSession, toLessonCard } from "./Study";
import { sampleReviewWords } from "./review-preview-data";
import { Button, Label, Loading, row } from "./ui";

const client = new QueryClient();
const fallbackWords = sampleReviewWords.map((word) => ({ ...word, word: word.text, audioUrl: null }));

export function LessonPreview(props: { lessonId: string; back: () => void; onStepChange: () => void }) {
  return <QueryClientProvider client={client}><PreviewSession {...props} /></QueryClientProvider>;
}

function PreviewSession({ lessonId, back, onStepChange }: { lessonId: string; back: () => void; onStepChange: () => void }) {
  const [attempt, setAttempt] = useState<LessonAttempt>();
  const [version, setVersion] = useState(0);
  const [practiced, setPracticed] = useState<ReadonlySet<string>>(() => new Set());
  const catalog = useQuery({
    queryKey: ["preview-lesson", lessonId],
    queryFn: ({ signal }) => getLessonWords(lessonId.startsWith("om-") ? lessonId : `om-beginner-${lessonId}`, "om", signal),
    staleTime: 300_000, retry: false,
  });

  if (catalog.isPending) return <Loading label="Getting vocabulary and pronunciation" />;
  const words = catalog.data?.words.length ? catalog.data.words.slice(0, 10).map(toLessonCard) : fallbackWords;
  const category = catalog.data?.lesson.category ?? "greetings";
  const title = topicLabel(category);
  const listening = listeningIndices(words, "practice")[0];
  const matching = matchingIndices(words, "practice")[0];
  const greeting = words.find(({ word }) => word.toLowerCase() === "akkam jirta") ?? words.find(({ word }) => word.toLowerCase() === "akkam");
  const sampleSentence: SentenceExercise | undefined = greeting && category === "greetings" ? {
    id: "sample-greeting-sentence", language_code: "om", meaning: "How are you?", meaning_amharic: "እንዴት ነህ?",
    tiles: [{ id: "jirta", text: "jirta", word_id: greeting.id }, { id: "akkam", text: "Akkam", word_id: greeting.id }],
    missing_words: [], audio_available: false, audio_url: null, locked: false, completed: false,
  } : undefined;

  function freshAttempt(count: number, stage: LessonAttempt["stage"] = "vocabulary", index = 0): LessonAttempt {
    const date = new Date().toISOString();
    return {
      id: `sample-${lessonId}-${version}`, lesson_key: lessonId, category_key: category, difficulty: "beginner", category_label: title,
      difficulty_label: null, stage, question_count: count, question_index: index,
      correct_count: stage === "practice" ? index : 0,
      answers: stage === "practice" ? words.slice(0, index).map(({ id }) => ({ question_id: id, is_correct: true })) : [],
      status: "in_progress", started_at: date, updated_at: date, completed_at: null,
    };
  }

  function jump(stage: LessonAttempt["stage"], index = 0) {
    setPracticed(new Set());
    setAttempt(freshAttempt(words.length, stage, index));
    setVersion((value) => value + 1);
    onStepChange();
  }

  function requireAttempt(id: string) {
    if (!attempt || attempt.id !== id) throw new Error("Start the preview lesson first.");
    return attempt;
  }

  return <View style={{ gap: 14 }}>
    {!attempt && <View style={[row, { flexWrap: "wrap", gap: 8 }]}>
      <Button title="Flashcards" onPress={() => jump("vocabulary")} />
      {listening !== undefined && <Button title="Voice-only" onPress={() => jump("practice", listening)} />}
      <Button title="Practice" onPress={() => jump("practice")} />
      {matching !== undefined && <Button title="Matching" onPress={() => jump("practice", matching)} />}
    </View>}
    {!attempt && listening === undefined && <Label size={12} muted>Voice-only practice needs an approved recording. The other exercises are ready.</Label>}
    <LessonSession key={version} language="om" category={category} title={title} words={words}
      practiced={practiced} attempt={attempt} preview back={back} onStepChange={onStepChange}
      onStart={async (size) => freshAttempt(size)}
      onCheckpoint={async (id, stage, index) => ({ ...requireAttempt(id), stage, question_index: index })}
      onAnswer={async (id, answer) => {
        const current = requireAttempt(id);
        const correct = answer.remembered ?? (answer.word_id === answer.selected_word_id);
        const answers = [...current.answers.filter((item) => item.question_id !== answer.question_id), { question_id: answer.question_id, is_correct: correct }];
        return { ...current, question_index: Math.max(current.question_index, answer.question_index + 1),
          correct_count: answers.filter((item) => item.is_correct).length, answers };
      }}
      onFinish={async (id) => ({ ...requireAttempt(id), status: "completed", completed_at: new Date().toISOString() })}
      onContinueLesson={async () => {}}
      getSentences={async () => sampleSentence ? [sampleSentence] : []}
      submitSentence={async (_id, order) => {
        const correct = order.join("|") === "akkam|jirta";
        return { is_correct: correct, attempt_id: "sample-sentence-attempt", sentence: correct ? "Akkam jirta?" : null,
          meaning: sampleSentence?.meaning ?? null, meaning_amharic: sampleSentence?.meaning_amharic ?? null, audio_url: null,
          hint: correct ? null : "Try starting with Akkam." };
      }}
      onUpdate={(value) => {
        if (value.status === "in_progress") setAttempt(value);
        else {
          setPracticed((previous) => new Set([...previous, ...value.answers.map((answer) => answer.question_id)]));
          setAttempt(undefined);
        }
      }} />
  </View>;
}
