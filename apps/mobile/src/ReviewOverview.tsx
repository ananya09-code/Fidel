import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useState, type ReactNode } from "react";
import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { ReviewOverview as ReviewData, SpacedReviewOverview } from "@/lib/api/reviews";
import { topicLabel } from "../../web/src/components/homepage-ui/labels";
import { Rise } from "./HomeScreen";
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
  const color = usePalette();
  return <View style={{ gap: 2 }}>
    <Text accessibilityRole="header" style={[styles.pageTitle, { color: color.ink }]}>Review</Text>
    <Label size={13} muted>Bring familiar words back to mind.</Label>
  </View>;
}

function Kicker({ children, tint }: { children: string; tint?: string }) {
  const color = usePalette();
  return <Text style={[styles.kicker, { color: tint ?? color.muted }]}>{children.toUpperCase()}</Text>;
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
  // Review's own look: a paper card with a little stack of flashcards holding the count, rather than Home's woven green banner.
  return <View style={[styles.hero, { backgroundColor: color.panel, borderColor: color.line }]}>
    <View style={[row, { alignItems: "flex-start", gap: 14 }]}>
      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <Kicker>{active ? "Quiz in progress" : "Spaced quiz"}</Kicker>
        <Text accessibilityRole="header" style={[styles.heroTitle, { color: color.ink }]}>Quiz yourself.</Text>
        {loading ? <Label size={13} muted>Preparing your quiz</Label> : error
          ? <View accessibilityRole="alert"><Label size={13} style={{ color: color.error }}>{error}</Label></View>
          : <Label size={13} muted>{description}</Label>}
      </View>
      {!loading && !error && <View style={styles.stack} accessible accessibilityLabel={`${count} ${count === 1 ? "question" : "questions"} ${active ? "left" : "ready"}`}>
        <View style={[styles.flashcard, styles.cardBack, { backgroundColor: color.tint, borderColor: color.line, transform: [{ rotate: "-9deg" }] }]} />
        <View style={[styles.flashcard, styles.cardMiddle, { backgroundColor: color.tint, borderColor: color.line, transform: [{ rotate: "6deg" }] }]} />
        <View style={[styles.flashcard, { backgroundColor: color.panel, borderColor: count ? color.gold : color.line }]}>
          <Text style={[styles.countNumber, { color: color.ink }]}>{count}</Text>
          <Text style={[styles.countLabel, { color: color.muted }]}>{active ? "left" : "ready"}</Text>
        </View>
      </View>}
    </View>
    {!loading && !error && canStart && <NoelAside step={0}>A few familiar words, one question at a time.</NoelAside>}
    {active && <Progress value={active.answers.length} total={active.total_count} label="Saved quiz progress" />}
    {!loading && (error ? <Button kind="gold" title="Try again" onPress={onRetry} style={styles.heroButton} />
      : canStart ? <Button kind="gold" title={active ? "Continue quiz" : "Start quiz"} busy={starting === "spaced"} disabled={starting === "manual"} onPress={onStart} style={styles.heroButton} />
      : <Button title="Learn more words" icon="arrow" onPress={goLearn} style={styles.heroButton} />)}
    <View style={[row, { justifyContent: "space-between", flexWrap: "wrap", gap: 4 }]}>
      <Label size={12} muted>Multiple choice · Saved as you go</Label>
      <Press label="When do I get a quiz?" expanded={scheduleOpen} onPress={() => setScheduleOpen(!scheduleOpen)} style={styles.shortAction}>
        <Label size={12} style={styles.underlined}>When do I get a quiz?</Label>
      </Press>
    </View>
    {scheduleOpen && <Label size={12} muted style={{ marginTop: -8 }}>Words return after 3 days, then 2 weeks, 1 month, 3 months, 6 months and 1 year as you remember them. Missed words return after 1 day.</Label>}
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

  const card = { backgroundColor: color.panel, borderColor: color.line };
  return <View style={styles.page}>
    <Rise order={0}><ReviewHeader /></Rise>
    <Rise order={1}><QuizPanel data={spaced} loading={spacedLoading} error={spacedError} starting={starting}
      onRetry={onRetryQuiz} onStart={() => onStart("spaced")} goLearn={goLearn} /></Rise>

    <Rise order={2}>
      <View style={[styles.card, card, { gap: 14 }]}>
        <View style={[row, { alignItems: "flex-start", gap: 12 }]}>
          <View style={[styles.badge, { backgroundColor: color.tint }]}>
            <Text style={[styles.badgeText, { color: color.ink }]}>{active ? active.total_count - answered : count}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Kicker>{active ? "Practice in progress" : "Your own practice"}</Kicker>
            <ReviewTitle size={18} strong>{active ? "Pick up your review" : count ? `${count} ${count === 1 ? "word" : "words"} to reconnect with` : "A little room for new words"}</ReviewTitle>
            <Label size={13} muted>{active ? `${answered} of ${active.total_count} answered. Your place is saved.` : count
              ? "A short practice with words that need another look."
              : "No words are waiting for review. Keep learning and come back when you need a refresher."}</Label>
          </View>
        </View>
        {active && <Progress value={answered} total={active.total_count} label="Saved review progress" />}
        <Button title={reviewAction(data)} kind={active || count ? "gold" : undefined} icon="arrow"
          busy={starting === "manual"} disabled={starting === "spaced"} style={styles.action}
          onPress={active || count ? () => onStart("manual") : goLearn} />
      </View>
    </Rise>
    {error && <View accessibilityRole="alert"><Label size={14} style={{ color: color.error }}>{error}</Label></View>}

    <Rise order={3}>
      <View style={width >= 850 ? [row, { alignItems: "flex-start", gap: 24 }] : { gap: 18 }}>
        <View style={[{ gap: 8 }, width >= 850 && { flex: 2, minWidth: 0 }]}>
          <View style={[row, { gap: 12, paddingHorizontal: 4 }]}>
            <View style={grow}><Kicker>Words to revisit</Kicker>
              <Label size={12} muted style={{ marginTop: 2 }}>{count ? `${count} in the next review · ${topics} ${topics === 1 ? "topic" : "topics"}` : "Your review queue is clear"}</Label></View>
            {count > 0 && <Press label={hideMeanings ? "Show meanings" : "Hide meanings"} selected={hideMeanings} onPress={() => setHideMeanings(!hideMeanings)}
              style={[styles.chip, { borderColor: hideMeanings ? color.gold : color.line, backgroundColor: hideMeanings ? color.tint : "transparent" }]}>
              <Label size={12} strong>{hideMeanings ? "Show meanings" : "Hide meanings"}</Label>
            </Press>}
          </View>
          {audioError && <View accessibilityRole="alert"><Label size={13} style={{ color: color.error }}>{audioError}</Label></View>}
          {words.length ? <View style={[styles.list, card]}>
            {words.map((word, index) => {
              const playing = playingId === word.id && status.playing;
              return <View key={word.id} style={[row, styles.word, index < words.length - 1 && { borderBottomWidth: 1, borderColor: color.line }]}>
                <View style={[grow, { gap: 4 }]}>
                  <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
                    <WordText size={19}>{word.text}</WordText>
                    <View style={[styles.topic, { backgroundColor: color.tint }]}><Label size={11} muted>{topicLabel(word.category)}</Label></View>
                  </View>
                  {hideMeanings ? <Label muted size={13}>Can you remember it?</Label> : <View style={{ gap: 2 }}>
                    <Label size={14}>{word.meaning}</Label>
                    <WordText regular size={13} style={{ color: color.muted }}>{word.amharic ?? "Amharic translation unavailable"}</WordText>
                  </View>}
                </View>
                <Press label={word.audio_url ? `${playing ? "Pause" : "Listen to"} ${word.text}` : `No recording yet for ${word.text}`}
                  onPress={() => listen(word)} disabled={!word.audio_url}
                  style={[styles.listen, { backgroundColor: playing ? color.gold : color.tint }]}>
                  <Icon name={playing ? "pause" : "volume"} size={18} tint={playing ? color.goldInk : color.ink} />
                </Press>
              </View>;
            })}
          </View> : <View style={[styles.card, card, { gap: 10 }]}>
            <ReviewTitle size={16} strong>Nothing to revisit right now.</ReviewTitle>
            <NoelAside step={1}>Words you mark for review in the Dictionary will appear here.</NoelAside>
            <Press label="Find a word" onPress={goDictionary} style={[row, styles.shortAction]}><Label size={14} strong>Find a word</Label><Icon name="arrow" size={16} /></Press>
          </View>}
          {count > 6 && <More title={showAllWords ? "Show fewer words" : `Show all ${count} words`} expanded={showAllWords} toggle={() => setShowAllWords(!showAllWords)} />}
        </View>

        <View style={[{ gap: 8 }, width >= 850 && { flex: 1, minWidth: 0 }]}>
          <View style={{ paddingHorizontal: 4 }}><Kicker>Recent practice</Kicker>
            <Label size={12} muted style={{ marginTop: 2 }}>Your latest completed sessions</Label></View>
          <View style={[styles.list, card]}>
            {history.length ? history.map((item, index) => {
              const score = item.total_count ? Math.round(item.correct_count / item.total_count * 100) : 0;
              return <View key={item.id} style={[row, styles.historyRow, index < history.length - 1 && { borderBottomWidth: 1, borderColor: color.line }]}>
                <View style={grow}><Label size={14} strong>{formatDate(item.completed_at, true)}</Label>
                  <Label muted size={12}>{item.total_count} {item.total_count === 1 ? "word" : "words"} practised · {item.correct_count}/{item.total_count}</Label></View>
                <View style={[styles.score, { backgroundColor: score === 100 ? color.gold : color.tint }]}>
                  <Label size={13} strong style={{ color: score === 100 ? color.goldInk : color.ink, fontVariant: ["tabular-nums"] }}>{score}%</Label>
                </View>
              </View>;
            }) : <View style={{ gap: 3, paddingVertical: 14 }}><Label size={14} strong>Your first review goes here.</Label><Label muted size={13}>Finish a session to see how it went.</Label></View>}
          </View>
          {data.history.length > 4 && <More title={showAllHistory ? "Show fewer sessions" : "Show all recent sessions"} expanded={showAllHistory} toggle={() => setShowAllHistory(!showAllHistory)} />}
        </View>
      </View>
    </Rise>
  </View>;
}

function More({ title, expanded, toggle }: { title: string; expanded: boolean; toggle: () => void }) {
  return <Press label={title} expanded={expanded} onPress={toggle} style={styles.shortAction}><Label size={13} style={styles.underlined}>{title}</Label></Press>;
}

const styles = StyleSheet.create({
  page: { gap: 16 },
  pageTitle: { fontFamily: "Merriweather", fontSize: 28, lineHeight: 38, letterSpacing: -0.7 },
  kicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  hero: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 14 },
  heroTitle: { fontFamily: "Merriweather", fontSize: 27, lineHeight: 36, letterSpacing: -0.6 },
  heroButton: { width: "100%", minHeight: 52, borderRadius: 14 },
  stack: { width: 78, height: 92, alignItems: "center", justifyContent: "center", marginRight: 4, marginTop: 4 },
  flashcard: { position: "absolute", width: 64, height: 80, borderRadius: 12, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  cardBack: { left: 2, top: 8 },
  cardMiddle: { right: 0, top: 4 },
  countNumber: { fontFamily: "ManropeBold", fontSize: 28, lineHeight: 34, fontVariant: ["tabular-nums"] },
  countLabel: { fontFamily: "Manrope", fontSize: 11 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16 },
  badge: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  badgeText: { fontFamily: "ManropeBold", fontSize: 18, fontVariant: ["tabular-nums"] },
  action: { minHeight: 48, borderRadius: 12 },
  shortAction: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  underlined: { textDecorationLine: "underline" },
  chip: { minHeight: 36, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, justifyContent: "center" },
  list: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 16 },
  word: { minHeight: 84, paddingVertical: 12, gap: 12 },
  topic: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 1 },
  listen: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  historyRow: { minHeight: 62, paddingVertical: 10, gap: 12 },
  score: { minWidth: 56, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, alignItems: "center" },
});
