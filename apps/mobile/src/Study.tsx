import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AccessibilityInfo, Animated, Easing, PanResponder, useWindowDimensions, View } from "react-native";
import {
  checkpointLesson, completeLesson, getLessonAttempt, getLessonWords, getPracticeChoices, getProgress,
  saveLessonAnswer, startLesson, type LessonAttempt,
} from "@/lib/api/learning";
import { completeReview, getReviews, getSpacedReviews, saveReviewAnswer, startReview, type ReviewSession } from "@/lib/api/reviews";
import { topicName, type Course } from "./LearnerScreens";
import { listeningIndices, matchingIndices, shuffleExercise } from "../../web/src/components/learn-ui/lesson/exercise-plan";
import { sentenceAfterWord } from "../../web/src/components/learn-ui/lesson/sentence-plan";
import { getSentenceExercises, type SentenceExercise } from "@/lib/api/sentences";
import { MatchingRound } from "./MatchingRound";
import { ReviewScreen } from "./ReviewScreen";
import { SentenceRound } from "./SentenceRound";
import { ListeningPrompt } from "./ListeningPrompt";
import { StudyFeedback } from "./StudyFeedback";
import { useFeedback } from "./feedback";
import { Audio, Button, Card, Copy, grow, Heading, Icon, Label, Loading, PageHeading, Press, Problem, Progress, row, Teacher, usePalette, WordText } from "./ui";

export type Choice = { id: string; meaning: string; amharic: string | null };
type Feedback = { correct: boolean; word: string; meaning: string; amharic: string | null; turn: number; listening?: boolean };

function choicesFor<T extends Choice & { text?: string }>(target: T, pool: T[]) {
  const used = new Set([target.meaning.trim().toLowerCase()]);
  const labels = new Set([target.text?.trim().toLowerCase()]);
  const choices = [target];
  for (const word of pool) {
    if (word.id === target.id) continue;
    const meaning = word.meaning.trim().toLowerCase();
    const label = word.text?.trim().toLowerCase();
    if (!meaning || used.has(meaning) || (label && labels.has(label))) continue;
    used.add(meaning);
    labels.add(label);
    choices.push(word);
    if (choices.length === 4) break;
  }
  return choices.sort((a, b) => a.id.localeCompare(b.id));
}

function Word({ text, audio, pronunciation, showAudio = true }: { text: string; audio?: string | null; pronunciation?: string | null; showAudio?: boolean }) {
  return <View style={{ gap: 2, alignItems: "center" }}>
    <WordText size={35} style={{ textAlign: "center" }}>{text}</WordText>
    {pronunciation && <Label muted size={14} style={{ textAlign: "center" }}>{pronunciation}</Label>}
    {showAudio && (audio ? <Audio key={audio} url={audio} compact label={text} /> : <Label muted size={12}>No approved recording yet.</Label>)}
  </View>;
}

export function StudyCard({ children, transitionKey, direction, previous, next }: {
  children: React.ReactNode; transitionKey: string; direction: number; previous?: () => void; next?: () => void;
}) {
  const { height } = useWindowDimensions();
  const position = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const leaving = useRef(new Animated.Value(0)).current;
  const leavingOpacity = useRef(new Animated.Value(1)).current;
  const previousKey = useRef(transitionKey);
  const previousContent = useRef(children);
  const [ghost, setGhost] = useState<React.ReactNode>();
  const [width, setWidth] = useState(360);
  const reduced = useRef(true);
  useEffect(() => {
    let mounted = true;
    const update = (value: boolean) => { reduced.current = value; if (value) {
      position.setValue(0); opacity.setValue(1); leaving.setValue(0); leavingOpacity.setValue(0); setGhost(undefined);
    } };
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", update);
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (!mounted) return;
      update(value);
    });
    return () => { mounted = false; sub.remove(); position.stopAnimation(); opacity.stopAnimation();
      leaving.stopAnimation(); leavingOpacity.stopAnimation(); };
  }, [position, opacity, leaving, leavingOpacity]);
  useEffect(() => {
    if (previousKey.current === transitionKey) { previousContent.current = children; return; }
    previousKey.current = transitionKey;
    const old = previousContent.current;
    previousContent.current = children;
    if (reduced.current) { position.setValue(0); opacity.setValue(1); setGhost(undefined); return; }
    const distance = Math.min(width * 0.8, 440);
    setGhost(old);
    position.setValue(direction * distance);
    opacity.setValue(0);
    leaving.setValue(0);
    leavingOpacity.setValue(1);
    Animated.parallel([
      Animated.timing(position, { toValue: 0, duration: 440, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 440, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(leaving, { toValue: -direction * distance, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(leavingOpacity, { toValue: 0, duration: 320, useNativeDriver: true }),
    ]).start(() => setGhost(undefined));
  }, [transitionKey, direction, children, width, position, opacity, leaving, leavingOpacity]);
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => !!(previous || next) && Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4,
    onPanResponderMove: (_, gesture) => { if (!reduced.current) position.setValue(Math.max(-150, Math.min(150, gesture.dx * 0.8))); },
    onPanResponderRelease: (_, gesture) => {
      if (!reduced.current) Animated.timing(position, { toValue: 0, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      const velocity = Math.abs(gesture.vx);
      if (gesture.dx < -64 || (gesture.dx < -22 && velocity > 0.55)) next?.();
      if (gesture.dx > 64 || (gesture.dx > 22 && velocity > 0.55)) previous?.();
    },
    onPanResponderTerminate: () => position.setValue(0),
  });
  const cardStyle = { minHeight: Math.max(290, Math.min(360, height * 0.38)), justifyContent: "center", paddingHorizontal: 20, gap: 20, borderRadius: 16 } as const;
  return <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ marginVertical: 4 }}>
    {ghost && <Animated.View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, left: 0,
      opacity: leavingOpacity, transform: [{ translateX: leaving },
        { rotate: leaving.interpolate({ inputRange: [-440, 0, 440], outputRange: ["-3deg", "0deg", "3deg"] }) }] }}>
      <Card style={cardStyle}>{ghost}</Card>
    </Animated.View>}
    <Animated.View {...pan.panHandlers} style={{ opacity, transform: [{ translateX: position },
      { rotate: position.interpolate({ inputRange: [-440, 0, 440], outputRange: ["-2deg", "0deg", "2deg"] }) }] }}>
      <Card style={cardStyle}>{children}</Card>
    </Animated.View>
  </View>;
}

export function Meanings({ meaning, amharic }: Pick<Choice, "meaning" | "amharic">) {
  const color = usePalette();
  return <View style={{ flexDirection: "row", gap: 16, alignItems: "flex-start", marginTop: 10 }}>
    <View style={grow}><Label muted size={12}>Amharic</Label><WordText size={18}>{amharic ?? "Translation unavailable"}</WordText></View>
    <View style={[grow, { borderLeftWidth: 1, borderColor: color.line, paddingLeft: 16 }]}>
      <Label muted size={12}>English</Label><Label strong size={18}>{meaning}</Label>
    </View>
  </View>;
}

function Status({ feedback, language }: { feedback: Feedback; language: Course["language"] }) {
  return <StudyFeedback language={language} listening={feedback.listening}
    event={{ id: `${feedback.word}-${feedback.turn}`, outcome: feedback.correct ? "correct" : "incorrect", turn: feedback.turn }}>
    <Label size={13}>{feedback.meaning} — {feedback.word}</Label>
    <WordText size={13}>{feedback.amharic ?? "Translation unavailable"}</WordText>
  </StudyFeedback>;
}

export function Choices({ options, pending, choose, mode = "word", answered = false, correctId, selectedId }: {
  options: (Choice & { text?: string })[]; pending: boolean; choose: (option: Choice) => void;
  mode?: "word" | "meaning"; answered?: boolean; correctId?: string; selectedId?: string;
}) {
  const color = usePalette();
  return <View style={{ gap: 10 }}>
    {options.map((option, index) => <Press key={option.id} onPress={() => choose(option)} disabled={pending} dimDisabled={!answered}
      label={mode === "meaning" ? `${option.meaning}, ${option.amharic ?? "Amharic translation unavailable"}` : option.text ?? option.id}
      style={[row, { minHeight: 58, borderWidth: 1, borderColor: answered && option.id === correctId ? color.success : answered && option.id === selectedId ? color.error : color.line,
        borderRadius: 8, backgroundColor: answered && option.id === correctId ? color.tint : answered && option.id === selectedId ? color.errorBg : color.panel, padding: 12 }]}>
      <Label muted size={12}>{String.fromCharCode(65 + index)}</Label>
      <View style={grow}>{mode === "meaning" ? <><Label strong size={15}>{option.meaning}</Label><WordText size={12}>{option.amharic ?? "Translation unavailable"}</WordText></> : <WordText size={16}>{option.text ?? option.id}</WordText>}</View>
      {answered && option.id === correctId && <Icon name="check" size={17} tint={color.success} />}
      {answered && option.id === selectedId && selectedId !== correctId && <Icon name="close" size={17} tint={color.error} />}
    </Press>)}
  </View>;
}

export function StudyHeader({ title, detail, value, total }: { title: string; detail?: string; value: number; total: number }) {
  return <View style={{ gap: 8 }}>
    <View style={[row, { justifyContent: "space-between" }]}>
      <Label size={16}>{title}</Label><Label muted size={12}>{value} of {total}</Label>
    </View>
    {detail && <Label muted size={11}>{detail}</Label>}
    <Progress label={title + " progress"} value={value} total={total} />
  </View>;
}

export function Lesson({ token, language, lessonId, back, onStepChange }: Course & { lessonId: string; back: () => void; onStepChange: () => void }) {
  const color = usePalette();
  const playFeedback = useFeedback();
  const client = useQueryClient();
  const key = ["attempt", lessonId];
  const lesson = useQuery({ queryKey: ["lesson", language, lessonId], queryFn: ({ signal }) => getLessonWords(lessonId, language, signal) });
  const progress = useQuery({ queryKey: ["progress", language], queryFn: ({ signal }) => getProgress(token, language, signal) });
  const attemptQuery = useQuery({ queryKey: key, queryFn: ({ signal }) => getLessonAttempt(token, lessonId, signal) });
  // Approved words from outside the lesson, so a short lesson still gets four choices.
  const extraChoices = useQuery({
    queryKey: ["practice-choices", language, lesson.data?.lesson.category],
    queryFn: ({ signal }) => getPracticeChoices(token, language, lesson.data!.lesson.category, signal),
    enabled: attemptQuery.data?.stage === "practice" && !!lesson.data,
    staleTime: 5 * 60 * 1000,
  });
  const [finished, setFinished] = useState<LessonAttempt>();
  const [feedback, setFeedback] = useState<Feedback>();
  const [wordLimit, setWordLimit] = useState(10);
  const [cardIndex, setCardIndex] = useState<number>();
  const [cardsComplete, setCardsComplete] = useState(false);
  const [motion, setMotion] = useState(0);
  const [heldIndex, setHeldIndex] = useState<number>();
  const [selectedId, setSelectedId] = useState<string>();
  const [matchingStarted, setMatchingStarted] = useState(false);
  const [matchingDismissed, setMatchingDismissed] = useState(false);
  const [readInstead, setReadInstead] = useState<string>();
  const [nextSentence, setNextSentence] = useState<SentenceExercise>();
  const [showSentence, setShowSentence] = useState(false);
  const [sentenceLoading, setSentenceLoading] = useState(false);
  const shownSentences = useRef(new Set<string>());
  const save = useMutation({
    mutationFn: (action: () => Promise<LessonAttempt>) => action(),
    onSuccess: (result) => {
      client.setQueryData(key, result.status === "completed" ? null : result);
      if (result.status === "completed") {
        void playFeedback("complete");
        setFinished(result);
        void client.invalidateQueries({ queryKey: ["progress"] });
        void client.invalidateQueries({ queryKey: ["dashboard"] });
        void client.invalidateQueries({ queryKey: ["reviews"] });
        void client.invalidateQueries({ queryKey: ["spaced"] });
        void client.invalidateQueries({ queryKey: ["vocabulary", language] });
        void client.invalidateQueries({ queryKey: ["alarm-today"] });
      }
    },
  });
  if (finished) {
    const total = finished.answers.length;
    const missed = finished.answers.filter((answer) => !answer.is_correct).map((answer) => {
      const entry = lesson.data?.words.find((word) => word.id === answer.question_id);
      return entry && { id: entry.id, text: entry.text,
        meaning: entry.translations.find((translation) => translation.language_code === "en")?.meaning ?? entry.meaning ?? "",
        amharic: entry.translations.find((translation) => translation.language_code === "am")?.meaning ?? null };
    }).filter((entry) => !!entry);
    const remaining = lesson.data?.words.filter((word) =>
      !(progress.data?.practiced_word_ids_by_lesson[lessonId] ?? []).includes(word.id)).length ?? 0;
    return <View style={{ padding: 20, gap: 18, borderRadius: 8, backgroundColor: color.tint }}>
      <View style={[row, { borderBottomWidth: 1, borderColor: color.line, paddingBottom: 14 }]}>
        <Teacher size={32} /><Label muted size={12}>This practice is saved. Keep going when you’re ready.</Label>
      </View>
      <Heading>{finished.correct_count === total ? "Every word remembered." : "A little more familiar."}</Heading>
      <Label muted size={13}>{finished.correct_count === total ? "You recalled every word in this practice." :
        "Keep coming back. Familiarity grows with practice."}</Label>
      <View style={[row, { borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingVertical: 14 }]}>
        {([["Correct", `${finished.correct_count}/${total}`],
          ["Accuracy", `${total ? Math.round(finished.correct_count / total * 100) : 0}%`],
          ["To revisit", String(missed.length)]] as const).map(([label, value]) =>
          <View key={label} style={grow}><Label muted size={11}>{label}</Label><Label size={21}>{value}</Label></View>)}
      </View>
      {!!missed.length && <View style={{ gap: 7 }}><Label strong size={13}>Words to revisit</Label>
        {missed.map((entry) => <View key={entry.id} style={[row, { justifyContent: "space-between", borderBottomWidth: 1,
          borderColor: color.line, paddingVertical: 8 }]}><WordText size={13}>{entry.text}</WordText>
          <View style={{ alignItems: "flex-end" }}><Label muted size={12}>{entry.meaning}</Label>
            <WordText size={11}>{entry.amharic ?? "Translation unavailable"}</WordText></View></View>)}
      </View>}
      {remaining > 0 && <Button title={`Continue lesson (${remaining} left)`} kind="gold" icon="arrow"
        onPress={() => { setFinished(undefined); setCardIndex(undefined); setCardsComplete(false); }} />}
      <Button title="Back to learning" onPress={back} />
    </View>;
  }
  if (lesson.isPending || progress.isPending || attemptQuery.isPending) return <Loading label="Loading lesson" />;
  const error = lesson.error ?? progress.error ?? attemptQuery.error;
  if (error) return <Problem error={error} retry={() => { void lesson.refetch(); void progress.refetch(); void attemptQuery.refetch(); }} />;
  const data = lesson.data;
  if (!data?.words.length || !progress.data) return <Card><Heading>No words yet</Heading><Copy>This lesson has no words ready yet.</Copy><Button title="Back to Learn" onPress={back} /></Card>;
  const attempt = attemptQuery.data;
  const practiced = new Set(progress.data.practiced_word_ids_by_lesson[lessonId] ?? []);
  const answered = new Set(attempt?.answers.map((answer) => answer.question_id));
  const outstanding = data.words.filter((word) => !practiced.has(word.id) || answered.has(word.id));
  const words = outstanding.length ? outstanding : data.words;
  const size = Math.min(wordLimit, words.length);
  const session = words.slice(0, attempt?.question_count ?? size);
  const title = topicName(data.lesson.category);
  const move = (stage: "vocabulary" | "practice", index: number) => {
    if (!attempt || save.isPending) return;
    save.mutate(() => checkpointLesson(token, attempt.id, stage, index), { onSuccess: () => {
      setMotion(index < (cardIndex ?? attempt.question_index) && stage === "vocabulary" ? -1 : 1);
      if (stage === "vocabulary") { setCardIndex(index); if (index >= session.length) setCardsComplete(true); }
      if (stage === "practice") onStepChange();
    } });
  };
  if (!attempt) return <View style={{ padding: 20, gap: 24, borderRadius: 8, backgroundColor: color.tint }}>
    <View style={{ gap: 12 }}><Teacher size={72} /><Heading>{title}</Heading>
      <Label muted size={13}>Meet the words, hear how they sound, then put your memory to work.</Label></View>
    <View style={{ gap: 12 }}>
      <View><Label strong size={13}>Words in this session</Label>
        <Label muted size={12}>{words.length} {words.length === 1 ? "word" : "words"} available</Label></View>
      <View style={[row, { flexWrap: "wrap", gap: 8 }]}>
        {Array.from(new Set([5, 10, 15, 20, Math.min(words.length, 20)]))
          .filter((limit) => limit > 0 && limit <= words.length).sort((a,b) => a-b).map((limit) =>
            <Press key={limit} label={`${limit} words`} selected={size === limit} onPress={() => setWordLimit(limit)}
              style={{ width: "48%", minHeight: 52, borderWidth: size === limit ? 2 : 1,
                borderColor: size === limit ? color.gold : color.line, borderRadius: 6,
                backgroundColor: color.paper, alignItems: "center", justifyContent: "center" }}>
              <View style={row}><Label size={20}>{limit}</Label><Label size={12}>{limit === 1 ? "word" : "words"}</Label></View>
            </Press>)}
      </View>
    </View>
    <View style={{ gap: 10 }}>
      {save.error && <Problem error={save.error} />}
      <Button title="Start learning" kind="gold" icon="arrow" busy={save.isPending}
        onPress={() => save.mutate(() => startLesson(token, lessonId, {
          difficulty: data.lesson.difficulty ?? "beginner", category_key: data.lesson.category,
          category_label: title, question_count: size,
        }), { onSuccess: onStepChange })} />
    </View>
  </View>;

  const choice = (word: typeof words[number]): Choice & { text: string } => ({
    id: word.id,
    text: word.text,
    meaning: word.translations.find((entry) => entry.language_code === "en")?.meaning ?? word.meaning ?? word.text,
    amharic: word.translations.find((entry) => entry.language_code === "am")?.meaning ?? null,
  });
  const practice = attempt.stage === "practice";
  if (practice && extraChoices.isPending) return <Loading label="Preparing practice" />;
  const choicePool = [...data.words.map(choice), ...(extraChoices.data?.words ?? []).map((entry) => ({
    id: entry.id, text: entry.word, meaning: entry.meaning, amharic: entry.amharic,
  }))];
  if (!practice && (cardsComplete || (cardIndex === undefined && attempt.question_index >= session.length))) {
    return <View style={{ padding: 20, gap: 24, borderRadius: 8, backgroundColor: color.tint }}>
      <View style={{ gap: 14 }}><Teacher size={72} />
        <Heading>Words met. Time to practise.</Heading>
        <Label muted size={13}>You explored {session.length} {session.length === 1 ? "word" : "words"} in {title}. Now see what you remember.</Label></View>
      <View style={{ gap: 10 }}>
        <Button title="Continue to practice" kind="gold" icon="arrow" busy={save.isPending}
          onPress={() => move("practice", 0)} />
        <Button title="Look through the cards again" onPress={() => { setCardsComplete(false); setCardIndex(0); }} />
        <Press label="Back to lessons" onPress={back} style={{ minHeight: 44, justifyContent: "center", alignItems: "center" }}>
          <Label muted size={12}>Back to lessons</Label>
        </Press>
        {save.error && <Problem error={save.error} />}
      </View>
    </View>;
  }
  const nextUnanswered = session.findIndex((word) => !answered.has(word.id));
  const index = practice ? heldIndex ?? nextUnanswered : Math.min(cardIndex ?? attempt.question_index, session.length - 1);
  const round = matchingIndices(session.map((item) => ({ id: item.id, word: item.text, meaning: choice(item).meaning })), "practice");
  const inRound = practice && (round.includes(index) || matchingStarted) && !matchingDismissed;
  const listening = practice && index >= 0 && listeningIndices(session.map((item) => ({ id: item.id, word: item.text, meaning: choice(item).meaning, audioUrl: item.audio?.available ? item.audio.url : null })), "practice").includes(index)
    && readInstead !== session[index]?.id;
  const word = session[index];
  if (showSentence && nextSentence) return <SentenceRound key={nextSentence.id} token={token} language={language} exercise={nextSentence}
    onContinue={() => {
      setShowSentence(false); setNextSentence(undefined);
      if (index === session.length - 1) save.mutate(() => completeLesson(token, attempt.id), { onSuccess: onStepChange });
      else { setHeldIndex(undefined); setSelectedId(undefined); setFeedback(undefined); onStepChange(); }
    }} />;
  if (inRound) {
    const roundWords = round.map((position) => session[position]);
    const initialAnswers = Object.fromEntries(attempt.answers.filter((answer) => roundWords.some((item) => item.id === answer.question_id)).map((answer) => [answer.question_id, answer.is_correct]));
    return <>
      <StudyHeader title="Match the pairs" detail={title} value={attempt.answers.length} total={session.length} />
      <MatchingRound key={attempt.id + round.map((position) => session[position].id).join("|")} words={roundWords.map((item) => ({ ...choice(item), text: item.text }))}
        initialAnswers={initialAnswers} language={language} completing={save.isPending}
        continueLabel={round[round.length - 1] === session.length - 1 ? "See my results" : "Continue practice"}
        onAnswer={async (wordId, selectedWordId) => {
          setMatchingStarted(true);
          await save.mutateAsync(() => saveLessonAnswer(token, attempt.id, {
            question_id: wordId, word_id: wordId, selected_word_id: selectedWordId,
            question_index: session.findIndex((item) => item.id === wordId), question_type: "matching",
          }));
          onStepChange();
        }} onComplete={() => {
          if (round[round.length - 1] === session.length - 1) {
            save.mutate(() => completeLesson(token, attempt.id), { onSuccess: onStepChange });
          } else { setMatchingDismissed(true); setMatchingStarted(false); onStepChange(); }
        }} />
      {save.error && <Problem error={save.error} />}
    </>;
  }
  if (!word) return <>
    <StudyHeader title="Practise" detail={title} value={session.length} total={session.length} />
    {feedback && <Status feedback={feedback} language={language} />}
    <Card>
      <Heading>Finish this session</Heading>
      {save.error && <Problem error={save.error} />}
      <Button title="Save session" onPress={() => save.mutate(() => completeLesson(token, attempt.id), { onSuccess: onStepChange })} kind="gold" icon="check" busy={save.isPending} />
    </Card>
  </>;
  const target = choice(word);
  const previous = index > 0 && !save.isPending ? () => move("vocabulary", index - 1) : undefined;
  const next = !save.isPending ? () => index < session.length - 1 ? move("vocabulary", index + 1) : move("vocabulary", session.length) : undefined;
  return <View style={{ gap: 16 }}>
    <StudyHeader title={practice ? listening ? "Listening challenge" : "Find the matching word" : "Your vocabulary"}
      detail={practice ? undefined : title} value={index + 1} total={session.length} />
    {practice ? <>
      {feedback && <Status feedback={feedback} language={language} />}
      {listening && !answered.has(word.id) && word.audio?.url
        ? <ListeningPrompt key={word.id} audioUrl={word.audio.url} language={language} onRead={() => setReadInstead(word.id)} />
        : !listening ? <View style={{ padding: 20, backgroundColor: color.tint, borderRadius: 8, marginVertical: 8 }}>
          <Meanings {...target} />
        </View> : null}
    </> : <StudyCard transitionKey={word.id} direction={motion} previous={previous} next={index < session.length - 1 ? next : undefined}>
      <Word text={word.text} pronunciation={word.transliteration} showAudio={false} />
      <Meanings {...target} />
      {word.translations.find((entry) => entry.language_code === "en")?.context_note &&
        <Label muted size={13} style={{ textAlign: "center" }}>{word.translations.find((entry) => entry.language_code === "en")?.context_note}</Label>}
      <View style={{ alignItems: "center" }}>{word.audio?.available && word.audio.url ?
        <Audio key={word.id} url={word.audio.url} label={word.text} /> : <Label muted size={12}>No approved recording yet.</Label>}</View>
    </StudyCard>}
    {save.error && <Problem error={save.error} />}
    {practice ? <>
      <Choices options={shuffleExercise(choicesFor(target, choicePool), word.id + "-options")} mode={listening ? "meaning" : "word"}
        pending={save.isPending || answered.has(word.id)} answered={answered.has(word.id)} correctId={word.id} selectedId={selectedId}
        choose={(option) => save.mutate(() => saveLessonAnswer(token, attempt.id, {
          question_id: word.id, word_id: word.id, selected_word_id: option.id, question_index: index,
        }), { onSuccess: () => {
          setHeldIndex(index); setSelectedId(option.id); setFeedback({ correct: option.id === word.id, word: word.text, ...target,
            turn: attempt.answers.length + 1, listening });
          void playFeedback(option.id === word.id ? "correct" : "retry"); onStepChange();
          if (option.id === word.id) {
            setSentenceLoading(true);
            void getSentenceExercises(token, language).then((catalogue) => {
              const eligible = sentenceAfterWord(catalogue.exercises, word.id, shownSentences.current);
              if (eligible) { shownSentences.current.add(eligible.id); setNextSentence(eligible); }
            }).catch(() => undefined).finally(() => setSentenceLoading(false));
          }
        } })} />
      <Button title={sentenceLoading ? "Checking sentence practice" : answered.has(word.id) && index === session.length - 1 ? "See my results" : "Continue"}
        kind="gold" icon="arrow" busy={save.isPending}
        disabled={sentenceLoading || !answered.has(word.id)} onPress={() => {
          if (nextSentence) { setShowSentence(true); setReadInstead(undefined); onStepChange(); return; }
          if (index === session.length - 1) save.mutate(() => completeLesson(token, attempt.id), { onSuccess: onStepChange });
          else { setHeldIndex(undefined); setSelectedId(undefined); setFeedback(undefined); setReadInstead(undefined); onStepChange(); }
        }} />
    </> :
      <View style={row}>
        <Button title="Previous" icon="back" style={grow} disabled={!previous} onPress={() => previous?.()} />
        <Button title={index < session.length - 1 ? "Next word" : "Finish cards"} kind="gold" icon="arrow"
          style={{ flex: 1.35 }} busy={save.isPending} disabled={!next} onPress={() => next?.()} />
      </View>}
  </View>;
}

export function Review({ token, language, goLearn, goDictionary, onStepChange, startImmediately = false, onAutoStartHandled }: Course & {
  goLearn: () => void; goDictionary: () => void; onStepChange: () => void;
  startImmediately?: boolean; onAutoStartHandled: () => void;
}) {
  const color = usePalette();
  const playFeedback = useFeedback();
  const client = useQueryClient();
  const overview = useQuery({ queryKey: ["reviews", language], queryFn: ({ signal }) => getReviews(token, language, signal) });
  const spaced = useQuery({ queryKey: ["spaced", language], queryFn: ({ signal }) => getSpacedReviews(token, language, signal) });
  const [session, setSession] = useState<ReviewSession>();
  const [dismissed, setDismissed] = useState<string>();
  const [feedback, setFeedback] = useState<Feedback>();
  const [heldWordId, setHeldWordId] = useState<string>();
  const [selectedId, setSelectedId] = useState<string>();
  const [matchingStarted, setMatchingStarted] = useState(false);
  const [matchingDismissed, setMatchingDismissed] = useState(false);
  const [readInstead, setReadInstead] = useState<string>();
  const [reviewMode, setReviewMode] = useState<"manual" | "spaced">();
  const save = useMutation({
    mutationFn: (action: () => Promise<ReviewSession>) => action(),
    onSuccess: (result) => {
      setSession(result);
      onStepChange();
      if (result.status === "completed") {
        void playFeedback("complete");
        void client.invalidateQueries({ queryKey: ["reviews", language] });
        void client.invalidateQueries({ queryKey: ["spaced", language] });
        void client.invalidateQueries({ queryKey: ["dashboard", language] });
        void client.invalidateQueries({ queryKey: ["vocabulary", language] });
        void client.invalidateQueries({ queryKey: ["alarm-today"] });
      }
    },
  });
  const active = session ?? [overview.data?.active_session, spaced.data?.active_session].find((item) => item && item.id !== dismissed);
  const isQuiz = reviewMode === "spaced" || (!!active && spaced.data?.active_session?.id === active.id);
  const nextWord = active?.words.find((candidate) => !active.answers.some((answer) => answer.word_id === candidate.id));
  const word = active?.words.find((candidate) => candidate.id === heldWordId) ?? nextWord;
  const wordIndex = word && active ? active.words.findIndex((candidate) => candidate.id === word.id) : -1;
  const round = active ? matchingIndices(active.words.map((item) => ({ id: item.id, word: item.text, meaning: item.meaning })), "quiz") : [];
  const inRound = !!active && !matchingDismissed && (round.includes(wordIndex) || matchingStarted);
  const listening = !!active && wordIndex >= 0 && listeningIndices(active.words.map((item) => ({ id: item.id, word: item.text, meaning: item.meaning, audioUrl: item.audio_url })), "quiz").includes(wordIndex)
    && readInstead !== word?.id;
  const queue = overview.data?.queue ?? [];
  useEffect(() => {
    if (active && spaced.data?.active_session?.id === active.id) setReviewMode("spaced");
  }, [active?.id, spaced.data?.active_session?.id]);
  useEffect(() => {
    if (!startImmediately || overview.isPending || spaced.isPending) return;
    onAutoStartHandled();
    if (!active && queue.length) { setReviewMode("manual"); save.mutate(() => startReview(token, "manual", language)); }
  }, [startImmediately, overview.isPending, spaced.isPending, active?.id, queue.length]);
  if (active?.status === "completed") {
    const missed = active.words.filter((item) => active.answers.some((answer) => answer.word_id === item.id && !answer.is_correct));
    return <View style={{ padding: 20, gap: 15, borderRadius: 8, backgroundColor: color.tint }}>
      <View style={[row, { borderBottomWidth: 1, borderColor: color.line, paddingBottom: 14 }]}>
        <Teacher size={32} /><Label muted size={12}>Your {isQuiz ? "quiz" : "review"} is saved.</Label>
      </View>
      <Heading>{isQuiz ? "Quiz complete." : active.correct_count === active.total_count ? "Every word remembered." : "A little more familiar."}</Heading>
      <Label muted size={13}>{missed.length ? "Words you missed will return for another look." : "You remembered every word."}</Label>
      <View style={[row, { borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingVertical: 14 }]}>
        {([["Correct", `${active.correct_count}/${active.total_count}`],
          ["Accuracy", `${Math.round(active.correct_count / active.total_count * 100)}%`],
          ["To revisit", String(missed.length)]] as const).map(([label, value]) =>
          <View key={label} style={grow}><Label muted size={11}>{label}</Label><Label size={21}>{value}</Label></View>)}
      </View>
      {!!missed.length && <View style={{ gap: 7 }}><Label strong size={13}>Words to revisit</Label>
        {missed.map((item) => <View key={item.id} style={[row, { justifyContent: "space-between", borderBottomWidth: 1,
          borderColor: color.line, paddingVertical: 8 }]}><WordText size={13}>{item.text}</WordText>
          <View style={{ alignItems: "flex-end" }}><Label muted size={12}>{item.meaning}</Label>
            <WordText size={11}>{item.amharic ?? "Translation unavailable"}</WordText></View></View>)}
      </View>}
      <Button title="Back to review" onPress={() => { setDismissed(active.id); setFeedback(undefined);
        setSession(undefined); setReviewMode(undefined); onStepChange(); }} />
    </View>;
  }
  if (active && inRound) {
    const roundWords = round.map((position) => active.words[position]);
    const initialAnswers = Object.fromEntries(active.answers.filter((answer) => roundWords.some((item) => item.id === answer.word_id)).map((answer) => [answer.word_id, answer.is_correct]));
    return <>
      <StudyHeader title="Match the pairs" value={active.answers.length} total={active.total_count} />
      <MatchingRound key={active.id + round.map((position) => active.words[position].id).join("|")}
        words={roundWords.map((item) => ({ id: item.id, text: item.text, meaning: item.meaning, amharic: item.amharic }))}
        initialAnswers={initialAnswers} language={language} completing={save.isPending}
        continueLabel={round[round.length - 1] === active.words.length - 1 ? isQuiz ? "Finish quiz" : "Finish review" : "Continue practice"}
        onAnswer={async (wordId, selectedWordId) => {
          setMatchingStarted(true);
          await save.mutateAsync(() => saveReviewAnswer(token, active.id, wordId, selectedWordId));
        }} onComplete={() => {
          if (round[round.length - 1] === active.words.length - 1) save.mutate(() => completeReview(token, active.id));
          else { setMatchingDismissed(true); setMatchingStarted(false); onStepChange(); }
        }} />
      {save.error && <Problem error={save.error} />}
    </>;
  }
  if (active) return <>
    <StudyHeader title={listening ? "Listening challenge" : "Choose the right word"}
      value={Math.min(active.answers.length + 1, active.total_count)} total={active.total_count} />
    {feedback && <Status feedback={feedback} language={language} />}
    {save.error && <Problem error={save.error} />}
    {word ? <>
      {listening && !active.answers.some((answer) => answer.word_id === word.id) && word.audio_url
        ? <ListeningPrompt key={word.id} audioUrl={word.audio_url} language={language} onRead={() => setReadInstead(word.id)} />
        : !listening ? <View style={{ padding: 20, backgroundColor: color.tint, borderRadius: 8, marginVertical: 8 }}>
          <Meanings meaning={word.meaning} amharic={word.amharic} />
        </View> : null}
      <Choices options={shuffleExercise(choicesFor(word, active.choice_words.length ? active.choice_words : active.words), word.id + "-options")}
        mode={listening ? "meaning" : "word"} pending={save.isPending || active.answers.some((answer) => answer.word_id === word.id)}
        answered={active.answers.some((answer) => answer.word_id === word.id)} correctId={word.id} selectedId={selectedId}
        choose={(option) => save.mutate(() => saveReviewAnswer(token, active.id, word.id, option.id), {
          onSuccess: () => { setHeldWordId(word.id); setSelectedId(option.id); setFeedback({ correct: option.id === word.id,
            word: word.text, meaning: word.meaning, amharic: word.amharic, turn: active.answers.length + 1, listening });
            void playFeedback(option.id === word.id ? "correct" : "retry"); },
        })} />
      {active.answers.some((answer) => answer.word_id === word.id) && <Button
        title={active.answers.length === active.total_count ? isQuiz ? "Finish quiz" : "Finish review" : "Continue"}
        kind="gold" icon="arrow" busy={save.isPending}
        onPress={() => {
          if (active.answers.length === active.total_count) save.mutate(() => completeReview(token, active.id));
          else { setHeldWordId(undefined); setSelectedId(undefined); setFeedback(undefined); setReadInstead(undefined); onStepChange(); }
        }} />}
    </> : <Button title={isQuiz ? "Finish quiz" : "Finish review"} kind="gold" icon="check" busy={save.isPending} onPress={() => save.mutate(() => completeReview(token, active.id))} />}
  </>;
  if (overview.isPending || spaced.isPending) return <><PageHeading title="Review" detail="Bring familiar words back to mind." /><Loading label="Loading reviews and quizzes" /></>;
  if (overview.error || spaced.error || !overview.data || !spaced.data) return <>
    <PageHeading title="Review" detail="Bring familiar words back to mind." />
    <Problem error={overview.error ?? spaced.error} retry={() => { void overview.refetch(); void spaced.refetch(); }} />
  </>;
  return <>
    {save.error && <Problem error={save.error} />}
    <ReviewScreen overview={overview.data} spaced={spaced.data} starting={save.isPending}
      onStartReview={() => { setReviewMode("manual"); save.mutate(() => startReview(token, "manual", language)); }}
      onStartQuiz={() => { setReviewMode("spaced"); save.mutate(() => startReview(token, "spaced", language)); }}
      goLearn={goLearn} goDictionary={goDictionary} />
  </>;
}
