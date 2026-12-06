import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useState, type ReactNode } from "react";
import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { ReviewOverview as ReviewData, SpacedReviewOverview } from "@/lib/api/reviews";
import { topicLabel } from "../../web/src/components/homepage-ui/labels";
import { quizAvailability, reviewAction } from "./review-overview-state";
import { Button, grow, Icon, Label, Press, Progress, row, usePalette, WordText } from "./ui";

type Mode = "manual" | "spaced";

function formatDate(value: string, history = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", {
    month: "short", day: "numeric", ...(history && { year: "numeric", timeZone: "UTC" }),
  }).format(date);
}

export function ReviewHeader() {
  return <View style={{ gap: 6 }}>
    <ReviewTitle size={24}>Review</ReviewTitle>
    <Label size={14} muted>Bring familiar words back to mind.</Label>
  </View>;
}

function ReviewTitle({ children, size, strong = false }: { children: ReactNode; size: number; strong?: boolean }) {
  const color = usePalette();
  return <Text accessibilityRole="header" style={{ color: color.ink, fontFamily: strong ? "ManropeBold" : "Manrope", fontSize: size, lineHeight: Math.round(size * 1.27), letterSpacing: size >= 21 ? -0.75 : 0 }}>{children}</Text>;
}

function NoelAside({ children, step }: { children: ReactNode; step: 0 | 1 }) {
  return <View style={[row, { gap: 8 }]}>
    <Image accessible={false} source={step ? require("../assets/ui/noel-1.png") : require("../assets/ui/noel-0.png")}
      resizeMode="contain" style={{ width: 28, height: 30 }} />
    <View style={grow}><Label size={10} strong>Noel</Label><Label size={12} muted>{children}</Label></View>
  </View>;
}

type QuizProps = {
  data?: SpacedReviewOverview; loading?: boolean; error?: string; starting?: Mode;
  onRetry: () => void; onStart: () => void; goLearn: () => void;
};

function QuizPanel({ data, loading, error, starting, onRetry, onStart, goLearn }: QuizProps) {
  const color = usePalette();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const active = data?.active_session;
  const due = data?.due_count ?? 0;
  const { enoughWords, canStart, count } = quizAvailability(data);
  const description = active ? `${active.answers.length} of ${active.total_count} answered. Pick up your saved quiz.`
    : !enoughWords ? "Learn at least two words. Your first quiz opens 3 days after learning."
    : due ? "How much do you remember? Test yourself with a random mix of words you’ve learned."
    : data?.next_review_at ? `You’re all caught up. Your next quiz opens ${formatDate(data.next_review_at)}.`
    : "Keep learning. A new quiz will appear when your words are ready.";
  return <View style={[styles.panel, { backgroundColor: color.tint, borderColor: color.line, borderWidth: 1, gap: 20 }]}>
    <View style={{ gap: 9 }}>
      <ReviewTitle size={26} strong>Quiz yourself.</ReviewTitle>
      {loading ? <Label muted size={14}>Preparing your quiz</Label> : error
        ? <View accessibilityRole="alert"><Label size={14} style={{ color: color.error }}>{error}</Label></View>
        : <Label muted size={14}>{description}</Label>}
      {!loading && !error && canStart && <NoelAside step={0}>A few familiar words, one question at a time.</NoelAside>}
      <Label size={12} style={{ marginTop: 5 }}>Multiple choice · Saved as you go</Label>
      <Press label="When do I get a quiz?" expanded={scheduleOpen} onPress={() => setScheduleOpen(!scheduleOpen)} style={[row, styles.shortAction]}>
        <View style={{ transform: [{ rotate: scheduleOpen ? "90deg" : "0deg" }] }}><Icon name="chevron" size={12} tint={color.muted} /></View>
        <Label muted size={12}>When do I get a quiz?</Label>
      </Press>
      {scheduleOpen && <Label size={12} muted>Words return after 3 days, then 2 weeks, 1 month, 3 months, 6 months and 1 year as you remember them. Missed words return after 1 day.</Label>}
    </View>
    {!loading && <View style={[row, { justifyContent: "space-between", flexWrap: "wrap", gap: 12 }]}>
      {!error && <View style={row}>
        <Label size={36} strong style={{ lineHeight: 42, fontVariant: ["tabular-nums"] }}>{count}</Label>
        <Label size={13} style={{ maxWidth: 64 }}>{count === 1 ? "question" : "questions"} {active ? "left" : "ready"}</Label>
      </View>}
      {error ? <Button kind="gold" title="Try again" onPress={onRetry} style={styles.action} />
        : canStart ? <Button kind="gold" title={active ? "Continue quiz" : "Start quiz"} icon="arrow" busy={starting === "spaced"} disabled={starting === "manual"} onPress={onStart} style={styles.action} />
        : <Button title="Learn more words" icon="arrow" onPress={goLearn} style={[styles.action, { backgroundColor: "transparent" }]} />}
    </View>}
    {active && <Progress value={active.answers.length} total={active.total_count} label="Saved quiz progress" />}
  </View>;
}

type Props = {
  data: ReviewData; spaced?: SpacedReviewOverview; spacedLoading?: boolean; spacedError?: string;
  starting?: Mode; error?: string; onStart: (mode: Mode) => void; onRetryQuiz: () => void;
  goLearn: () => void; goDictionary: () => void;
};

export function ReviewOverview({ data, spaced, spacedLoading, spacedError, starting, error, onStart, onRetryQuiz, goLearn, goDictionary }: Props) {
  const color = usePalette();
  const { width } = useWindowDimensions();
  const [hideMeanings, setHideMeanings] = useState(false);
  const [showAllWords, setShowAllWords] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [playingId, setPlayingId] = useState<string>();
  const [audioError, setAudioError] = useState<string>();
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const active = data.active_session;
  const count = data.queue.length;
  const answered = active?.answers.length ?? 0;
  const topics = new Set(data.queue.map((word) => word.category)).size;
  const words = showAllWords ? data.queue : data.queue.slice(0, 6);
  const history = showAllHistory ? data.history : data.history.slice(0, 4);

  function listen(word: ReviewData["queue"][number]) {
    if (!word.audio_url) return;
    setAudioError(undefined);
    try {
      player.pause();
      if (playingId === word.id && status.playing) return;
      player.replace(word.audio_url);
      player.play();
      setPlayingId(word.id);
    } catch {
      setPlayingId(undefined);
      setAudioError(`Couldn’t play ${word.text}. Try listening again.`);
    }
  }

  return <View style={styles.page}>
    <ReviewHeader />
    <QuizPanel data={spaced} loading={spacedLoading} error={spacedError} starting={starting}
      onRetry={onRetryQuiz} onStart={() => onStart("spaced")} goLearn={goLearn} />
    <View style={[styles.panel, { backgroundColor: color.tint }]}>
      <View style={{ gap: 6 }}>
        <ReviewTitle size={21}>{active ? "Pick up your review" : count ? `${count} ${count === 1 ? "word" : "words"} to reconnect with` : "A little room for new words"}</ReviewTitle>
        <Label size={13} muted>{active ? `${answered} of ${active.total_count} answered. Your place is saved.` : count
          ? "A short practice with words that need another look."
          : "No words are waiting for review. Keep learning and come back when you need a refresher."}</Label>
      </View>
      {active && <Progress value={answered} total={active.total_count} label="Saved review progress" />}
      <Button title={reviewAction(data)} kind="gold" icon="arrow"
        busy={starting === "manual"} disabled={starting === "spaced"} style={styles.action}
        onPress={active || count ? () => onStart("manual") : goLearn} />
    </View>
    {error && <View accessibilityRole="alert"><Label size={14} style={{ color: color.error }}>{error}</Label></View>}
    <View style={width >= 850 ? [row, { alignItems: "flex-start", gap: 24 }] : { gap: 24 }}>
      <View style={width >= 850 ? { flex: 2, minWidth: 0 } : undefined}>
        <View style={[row, { marginBottom: 12, gap: 12 }]}>
          <View style={grow}><ReviewTitle size={15} strong>Words to revisit</ReviewTitle>
            <Label size={12} muted style={{ marginTop: 4 }}>{count ? `${count} in the next review · ${topics} ${topics === 1 ? "topic" : "topics"}` : "Your review queue is clear"}</Label></View>
          {count > 0 && <Press label={hideMeanings ? "Show meanings" : "Hide meanings"} selected={hideMeanings} onPress={() => setHideMeanings(!hideMeanings)} style={styles.shortAction}>
            <Label size={13} style={[styles.underlined, { textDecorationColor: color.gold }]}>{hideMeanings ? "Show meanings" : "Hide meanings"}</Label>
          </Press>}
        </View>
        {audioError && <View accessibilityRole="alert"><Label size={13} style={{ color: color.error }}>{audioError}</Label></View>}
        {words.length ? <View style={{ borderTopWidth: 1, borderColor: color.line }}>
          {words.map((word) => {
            const playing = playingId === word.id && status.playing;
            return <View key={word.id} style={[row, styles.word, { borderColor: color.line }]}>
              <View style={[grow, { gap: 6 }]}>
                <View><WordText size={18}>{word.text}</WordText><Label size={12} muted>{topicLabel(word.category)}</Label></View>
                {hideMeanings ? <Label muted size={13}>Can you remember it?</Label> : <View style={{ gap: 4 }}>
                  <View style={styles.meaningRow}><Label size={11} muted style={styles.meaningLabel}>English</Label><Label size={13} style={grow}>{word.meaning}</Label></View>
                  <View style={styles.meaningRow}><Label size={11} muted style={styles.meaningLabel}>Amharic</Label><WordText size={13} style={grow}>{word.amharic ?? "Translation unavailable"}</WordText></View>
                </View>}
              </View>
              <Press label={word.audio_url ? `${playing ? "Pause" : "Listen to"} ${word.text}` : `Audio unavailable for ${word.text}`}
                onPress={() => listen(word)} disabled={!word.audio_url} style={[styles.listen, { borderColor: color.line }]}>
                <Icon name={playing ? "pause" : "volume"} size={18} />
              </Press>
            </View>;
          })}
        </View> : <View style={[styles.panel, { borderColor: color.line, borderWidth: 1, gap: 10 }]}>
          <ReviewTitle size={16}>Nothing to revisit right now.</ReviewTitle>
          <NoelAside step={1}>Words you mark for review in the Dictionary will appear here.</NoelAside>
          <Press label="Find a word" onPress={goDictionary} style={[row, styles.shortAction]}><Label size={14} style={styles.underlined}>Find a word</Label><Icon name="arrow" size={16} /></Press>
        </View>}
        {count > 6 && <More title={showAllWords ? "Show fewer words" : `Show all ${count} words`} expanded={showAllWords} toggle={() => setShowAllWords(!showAllWords)} />}
      </View>
      <View style={[styles.panel, { backgroundColor: color.tint, gap: 12 }, width >= 850 && { flex: 1, minWidth: 0 }]}>
        <View><ReviewTitle size={15} strong>Recent practice</ReviewTitle><Label size={12} muted style={{ marginTop: 4 }}>Your latest completed sessions</Label></View>
        {history.length ? <View style={{ borderTopWidth: 1, borderColor: color.line }}>
          {history.map((item) => <View key={item.id} style={[row, styles.historyRow, { borderColor: color.line }]}>
            <View style={grow}><Label size={14}>{formatDate(item.completed_at, true)}</Label><Label muted size={12}>{item.total_count} {item.total_count === 1 ? "word" : "words"} practised</Label></View>
            <View style={{ alignItems: "flex-end" }}><Label size={18}>{item.correct_count}/{item.total_count}</Label><Label muted size={12}>{Math.round(item.correct_count / item.total_count * 100)}% correct</Label></View>
          </View>)}
        </View> : <View style={{ gap: 3 }}><Label size={14}>Your first review goes here.</Label><Label muted size={13}>Finish a session to see how it went.</Label></View>}
        {data.history.length > 4 && <More title={showAllHistory ? "Show fewer sessions" : "Show all recent sessions"} expanded={showAllHistory} toggle={() => setShowAllHistory(!showAllHistory)} />}
      </View>
    </View>
  </View>;
}

function More({ title, expanded, toggle }: { title: string; expanded: boolean; toggle: () => void }) {
  return <Press label={title} expanded={expanded} onPress={toggle} style={styles.shortAction}><Label size={13} style={styles.underlined}>{title}</Label></Press>;
}

const styles = StyleSheet.create({
  page: { gap: 24 },
  panel: { padding: 20, borderRadius: 8, gap: 16 },
  action: { minHeight: 44, borderRadius: 6 },
  shortAction: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  underlined: { textDecorationLine: "underline" },
  word: { minHeight: 108, paddingVertical: 13, gap: 12, borderBottomWidth: 1 },
  meaningRow: { flexDirection: "row", alignItems: "baseline", gap: 7 },
  meaningLabel: { width: 50 },
  listen: { width: 44, height: 44, borderRadius: 6, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  historyRow: { minHeight: 60, paddingVertical: 10, borderBottomWidth: 1 },
});
