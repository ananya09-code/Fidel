import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useRef, useState, type ReactNode } from "react";
import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { ReviewOverview as ReviewData, SpacedReviewOverview } from "@/lib/api/reviews";
import { topicLabel } from "../../../web/src/components/homepage-ui/labels";
import { Rise } from "../home/HomeScreen";
import { quizAvailability, reviewAction } from "./review-overview-state";
import { Button, grow, Icon, Label, Press, Progress, row, usePalette, WordText } from "../ui";
import { topicText, wordCount } from "../i18n/labels";
import { dateLocale, t, tn } from "../i18n/translate";

type Mode = "manual" | "spaced";

function formatDate(value: string, history = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return t("Date unavailable");
  return new Intl.DateTimeFormat(dateLocale(), {
    month: "short", day: "numeric", ...(history && { year: "numeric", timeZone: "UTC" }),
  }).format(date);
}

export function ReviewHeader() {
  const color = usePalette();
  return <View style={{ gap: 2 }}>
    <Text accessibilityRole="header" style={[styles.pageTitle, { color: color.ink }]}>{t("Review")}</Text>
    <Label size={13} muted>{t("Bring familiar words back to mind.")}</Label>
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
    <Image accessible={false} source={step ? require("../../assets/ui/noel-1.png") : require("../../assets/ui/noel-0.png")}
      resizeMode="contain" style={{ width: 34, height: 36 }} />
    <View style={grow}><Label size={11} strong>{t("Noel")}</Label><Label size={12} muted>{children}</Label></View>
  </View>;
}

type QuizProps = {
  data?: SpacedReviewOverview; loading?: boolean; error?: string; starting?: Mode;
  onRetry: () => void; onStart: () => void; goLearn: () => void;
};

function QuizPanel({ data, loading, error, starting, onRetry, onStart, goLearn }: QuizProps) {
  const color = usePalette();
  const { width } = useWindowDimensions();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const active = data?.active_session;
  const due = data?.due_count ?? 0;
  const { enoughWords, canStart, count } = quizAvailability(data);
  const description = active ? t("{count} of {total_count} answered. Continue where you left off.", { count: active.answers.length, total_count: active.total_count })
    : !enoughWords ? t("Learn at least two words. Your first quiz opens 3 days after learning.")
    : due ? t("Test your memory with a mix of words you’ve learned.")
    : data?.next_review_at ? t("You’re all caught up. Your next quiz opens {date}.", { date: formatDate(data.next_review_at) })
    : t("Keep learning. A new quiz will appear when your words are ready.");
  return <View style={[styles.hero, { backgroundColor: color.dark ? "#302d28" : "#fff9ef", borderColor: color.dark ? "#514c43" : "#ebdfc9" }]}>
    <View style={[row, { alignItems: "flex-start", gap: 14 }]}>
      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <Kicker>{active ? t("Quiz in progress") : t("Spaced quiz")}</Kicker>
        <Text accessibilityRole="header" style={[styles.heroTitle, { color: color.ink }, width < 360 && { fontSize: 21, lineHeight: 29 }]}>{t("Quiz yourself")}</Text>
        {loading ? <Label size={13} muted>{t("Preparing your quiz")}</Label> : error
          ? <View accessibilityRole="alert"><Label size={13} style={{ color: color.error }}>{error}</Label></View>
          : <Label size={13} muted>{description}</Label>}
      </View>
      {!loading && !error && <View style={styles.stack} accessible accessibilityLabel={active ? tn(count, "{count} question left", "{count} questions left") : tn(count, "{count} question ready", "{count} questions ready")}>
        <View style={[styles.flashcard, styles.cardBack, { backgroundColor: color.dark ? "#5b482d" : "#f4d9a6", borderColor: color.dark ? "#846337" : "#e6c588", transform: [{ rotate: "-13deg" }] }]} />
        <View style={[styles.flashcard, styles.cardMiddle, { backgroundColor: color.dark ? "#433d32" : "#fff1d6", borderColor: color.dark ? "#73634b" : "#e9d2a9", transform: [{ rotate: "9deg" }] }]} />
        <View style={[styles.flashcard, { backgroundColor: color.panel, borderColor: count ? color.gold : color.line }]}>
          <Text style={[styles.countNumber, { color: color.ink }]}>{count}</Text>
          <Text style={[styles.countLabel, { color: color.muted }]}>{active ? t("left") : t("ready")}</Text>
        </View>
      </View>}
    </View>
    {!loading && !error && canStart && !active && <NoelAside step={0}>{t("Your place is saved after each answer.")}</NoelAside>}
    {active && <Progress value={active.answers.length} total={active.total_count} label={t("Saved quiz progress")} />}
    {!loading && (error ? <Button kind="gold" title={t("Try again")} onPress={onRetry} style={styles.heroButton} />
      : canStart ? <Button kind="gold" icon="arrow" title={active ? t("Continue quiz") : t("Start quiz")} busy={starting === "spaced"} disabled={starting === "manual"} onPress={onStart} style={styles.heroButton} />
      : <Button title={t("Learn more words")} icon="arrow" onPress={goLearn} style={styles.heroButton} />)}
    <Press label={t("When do I get a quiz?")} expanded={scheduleOpen} onPress={() => setScheduleOpen(!scheduleOpen)}
      style={[row, { justifyContent: "center", minHeight: 44, marginVertical: -9, gap: 6 }]}>
      <Label size={13} muted strong>{t("When do I get a quiz?")}</Label>
      <View style={{ transform: [{ rotate: scheduleOpen ? "180deg" : "0deg" }] }}><Icon name="chevron" size={14} tint={color.muted} /></View>
    </Press>
    {scheduleOpen && <Label size={13} muted>{t("Words return after 3 days, then 2 weeks, 1 month, 3 months, 6 months and 1 year as you remember them. Missed words return after 1 day.")}</Label>}
  </View>;
}

type ReviewWord = ReviewData["queue"][number];
type Session = ReviewData["history"][number];

/** One word to revisit as a list row: word, English and Amharic, and a listen button. */
function WordRow({ word, hidden, revealed, reveal, playing, listen, first }: {
  word: ReviewWord; hidden: boolean; revealed: boolean; reveal: (open: boolean) => void; playing: boolean; listen: () => void; first: boolean;
}) {
  const color = usePalette();
  const visible = !hidden || revealed;
  const ethiopic = /[\u1200-\u137f]/.test(word.text);
  const body = <>
    <View style={[styles.monogram, { backgroundColor: visible ? color.tint : "transparent", borderColor: visible ? color.tint : color.gold }]}>
      <Text style={{ fontFamily: ethiopic ? "Ethiopic" : "Merriweather", fontSize: 15, color: visible ? color.ink : color.gold }}>{visible ? Array.from(word.text)[0]?.toUpperCase() : "?"}</Text>
    </View>
    <WordText size={word.text.length > 12 ? 15 : word.text.length > 8 ? 16.5 : 18} selectable={false} style={[styles.rowWord, { fontFamily: ethiopic ? "Ethiopic" : "Merriweather" }]}>{word.text}</WordText>
    {visible ? <View style={styles.rowMeaning}>
      <Label size={14} numberOfLines={1}>{word.meaning}</Label>
      <WordText size={12} regular selectable={false} style={{ color: color.muted }}>{word.amharic ?? t("Amharic unavailable")}</WordText>
    </View> : <View style={styles.rowMeaning}><View style={[styles.revealPill, { borderColor: color.line }]}><Label size={12} muted strong>{t("Tap to reveal")}</Label></View></View>}
  </>;
  return <View style={[row, styles.wordRow, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line }]}>
    {hidden ? <Press expanded={revealed} onPress={() => reveal(!revealed)} style={[row, grow, { gap: 12 }]}
      label={revealed ? `${word.text}, ${word.meaning}, ${word.amharic ?? t("Amharic unavailable")}. ${t("Hide meaning")}` : t("{text}. Reveal meaning", { text: word.text })}>{body}</Press>
      : <View style={[row, grow, { gap: 12 }]}>{body}</View>}
    {word.audio_url ? <Press label={playing ? t("Pause {text}", { text: word.text }) : t("Listen to {text}", { text: word.text })} onPress={listen}
      style={[styles.rowListen, { backgroundColor: playing ? color.gold : color.tint }]}>
      <Icon name={playing ? "pause" : "volume"} size={15} tint={playing ? color.goldInk : color.ink} />
    </Press> : null}
  </View>;
}
function sessionScore(item: Session) {
  return item.total_count ? Math.round(item.correct_count / item.total_count * 100) : 0;
}

function PracticeChart({ history }: { history: Session[] }) {
  const color = usePalette();
  const [selectedId, setSelectedId] = useState<string>();
  const sessions = history.slice(0, 5).reverse();
  const selected = sessions.find((item) => item.id === selectedId) ?? history[0];
  const correct = sessions.reduce((sum, item) => sum + item.correct_count, 0);
  const total = sessions.reduce((sum, item) => sum + item.total_count, 0);
  return <View style={{ gap: 17, paddingTop: 18 }}>
    <View style={[row, { alignItems: "baseline", flexWrap: "wrap" }]}>
      <Text style={[styles.average, { color: color.ink }]}>{total ? Math.round(correct / total * 100) : 0}%</Text>
      <Label size={13} muted style={{ flexShrink: 1 }}>{sessions.length === 1 ? t("Last session") : t("Accuracy over {count} sessions", { count: sessions.length })}</Label>
    </View>
    <View style={[row, { alignItems: "flex-end", justifyContent: "center", gap: 4 }]}>
      {sessions.map((item) => {
        const score = sessionScore(item);
        const active = selected.id === item.id;
        const date = new Date(item.completed_at);
        const day = Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(dateLocale(), { month: "short", day: "numeric", timeZone: "UTC" });
        return <Press key={item.id} selected={active} label={t("{date}, {correct_count} of {total_count} correct, {score}%", { date: formatDate(item.completed_at, true), correct_count: item.correct_count, total_count: item.total_count, score })}
          onPress={() => setSelectedId(item.id)} style={[grow, { alignItems: "center", gap: 7, maxWidth: 84 }]}>
          <Label size={12} strong muted={!active}>{score}%</Label>
          <View style={[styles.column, { backgroundColor: color.tint }]}>
            <View style={{ height: `${score}%`, backgroundColor: active ? color.gold : color.success, borderRadius: 7 }} />
          </View>
          <Label size={12} strong={active} muted={!active} style={{ textAlign: "center" }}>{day}</Label>
        </Press>;
      })}
    </View>
    <View accessibilityLiveRegion="polite" style={[row, styles.selectedSession, { backgroundColor: color.tint }]}>
      <Label size={13} muted>{formatDate(selected.completed_at, true)}</Label>
      <Label size={14} strong>{t("{correct_count} of {total_count} correct", { correct_count: selected.correct_count, total_count: selected.total_count })}</Label>
    </View>
  </View>;
}

type Props = {
  data: ReviewData; spaced?: SpacedReviewOverview; spacedLoading?: boolean; spacedError?: string;
  starting?: Mode; error?: string; onStart: (mode: Mode) => void; onRetryQuiz: () => void;
  goLearn: () => void; goDictionary: () => void; goFlashcards: () => void;
};

export function ReviewOverview({ data, spaced, spacedLoading, spacedError, starting, error, onStart, onRetryQuiz, goLearn, goDictionary, goFlashcards }: Props) {
  const color = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const sideBySide = width >= 850 && fontScale <= 1.2;
  const [hideMeanings, setHideMeanings] = useState(false);
  const [revealedId, setRevealedId] = useState<string>();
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
  const words = data.queue;
  const topicCounts = new Map<string, number>();
  for (const word of words) topicCounts.set(word.category, (topicCounts.get(word.category) ?? 0) + 1);
  const history = data.history;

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
      setAudioError(t("Couldn’t play {text}. Try listening again.", { text: word.text }));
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
            <Icon name="review" size={23} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Kicker>{active ? t("Practice in progress") : t("Personal practice")}</Kicker>
            <ReviewTitle size={18} strong>{active ? t("Your saved review") : count ? tn(count, "{count} word to review", "{count} words to review") : t("You’re caught up")}</ReviewTitle>
            <Label size={13} muted>{active ? t("{answered} of {total_count} answered. Your place is saved.", { answered, total_count: active.total_count }) : count
              ? tn(topics, "From {count} topic in your dictionary.", "From {count} topics in your dictionary.")
              : t("Explore a lesson to find new words.")}</Label>
          </View>
        </View>
        {active && <Progress value={answered} total={active.total_count} label={t("Saved review progress")} />}
        <Button title={reviewAction(data)} primary={Boolean(active || count)} icon="arrow"
          busy={starting === "manual"} disabled={starting === "spaced"} style={styles.action}
          onPress={active || count ? () => onStart("manual") : goLearn} />
      </View>
    </Rise>
    <Rise order={3}>
      <Press label={t("Flashcards")} onPress={goFlashcards} style={[row, styles.card, card, { gap: 12 }]}>
        <View style={[styles.badge, { backgroundColor: color.tint }]}><Icon name="cards" size={22} /></View>
        <View style={[grow, { gap: 2 }]}>
          <ReviewTitle size={18} strong>{t("Flashcards")}</ReviewTitle>
          <Label size={13} muted>{t("Flip through the words you’ve learned.")}</Label>
        </View>
        <Icon name="arrow" size={18} tint={color.muted} />
      </Press>
    </Rise>
    {error && <View accessibilityRole="alert"><Label size={14} style={{ color: color.error }}>{error}</Label></View>}

    <Rise order={4}>
      <View style={sideBySide ? [row, { alignItems: "flex-start", gap: 24 }] : { gap: 18 }}>
        <View style={[{ gap: 8 }, sideBySide && { flex: 1.4, minWidth: 0 }]}>
          <View style={[row, { justifyContent: "space-between", flexWrap: "wrap", gap: 6, paddingHorizontal: 2 }]}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: color.ink }]}>{t("Words to revisit")}</Text>
            {count > 0 && <Press label={hideMeanings ? t("Show meanings") : t("Hide meanings")} selected={hideMeanings} onPress={() => { setRevealedId(undefined); setHideMeanings(!hideMeanings); }}
              style={styles.shortAction}>
              <Label size={13} strong style={{ color: color.success }}>{hideMeanings ? t("Show meanings") : t("Hide meanings")}</Label>
            </Press>}
          </View>
          {audioError && <View accessibilityRole="alert"><Label size={13} style={{ color: color.error }}>{audioError}</Label></View>}
          {words.length ? <>
            <View style={[styles.card, card, { paddingVertical: 6, gap: 0 }]}>
              {(showAllWords ? words : words.slice(0, 5)).map((word, index, shown) => {
                const topic = index === 0 || shown[index - 1].category !== word.category;
                return <View key={word.id}>
                  {topic && <View style={[row, styles.listTopic, index > 0 && { paddingTop: 16 }]}>
                    <View style={[styles.diamond, { backgroundColor: color.gold }]} />
                    <Text style={[styles.listTopicText, { color: color.ink }]}>{topicText(topicLabel(word.category)).toUpperCase()}</Text>
                    <View style={[grow, { height: StyleSheet.hairlineWidth, backgroundColor: color.line }]} />
                    <Label size={11} muted>{wordCount(topicCounts.get(word.category) ?? 0)}</Label>
                  </View>}
                  <WordRow word={word} first={topic} hidden={hideMeanings} revealed={revealedId === word.id}
                    reveal={(open) => setRevealedId(open ? word.id : undefined)}
                    playing={playingId === word.id && status.playing} listen={() => listen(word)} />
                </View>;
              })}
              {count > 5 && <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line }}>
                <More title={showAllWords ? t("Show fewer words") : t("Show all {count} words", { count })} expanded={showAllWords}
                  toggle={() => { setRevealedId(undefined); setShowAllWords(!showAllWords); }} />
              </View>}
            </View>            {words.some((word) => !word.audio_url) && <Label size={12} muted style={{ paddingHorizontal: 2 }}>
              {words.some((word) => word.audio_url) ? t("Words without a speaker button have no recording yet.") : t("No recordings yet for these words.")}
            </Label>}
          </> : <View style={[styles.card, card, { gap: 10 }]}>
            <ReviewTitle size={16} strong>{t("Nothing to revisit right now.")}</ReviewTitle>
            <NoelAside step={1}>{t("Words you mark for review in the Dictionary will appear here.")}</NoelAside>
            <Press label={t("Find a word")} onPress={goDictionary} style={[row, styles.shortAction]}><Label size={14} strong>{t("Find a word")}</Label><Icon name="arrow" size={16} /></Press>
          </View>}
        </View>

        <View style={[{ gap: 8 }, sideBySide && { flex: 1, minWidth: 0 }]}>
          <View style={{ paddingHorizontal: 2, minHeight: sideBySide && count ? 44 : 30, justifyContent: "center" }}><Text accessibilityRole="header" style={[styles.sectionTitle, { color: color.ink }]}>{t("Recent practice")}</Text></View>
          <View style={[styles.list, card]}>
            {history.length ? <>
              <PracticeChart history={history} />
              {showAllHistory && history.map((item) => <View key={item.id} style={[row, styles.historyRow, { borderColor: color.line }]}>
                <Label size={13} muted>{formatDate(item.completed_at, true)}</Label>
                <Label size={14} strong>{item.correct_count}/{item.total_count} · {sessionScore(item)}%</Label>
              </View>)}
              <More title={showAllHistory ? t("Hide session history") : t("Show all recent sessions")} expanded={showAllHistory} toggle={() => setShowAllHistory(!showAllHistory)} />
            </> : <View style={{ gap: 3, paddingVertical: 14 }}><Label size={14} strong>{t("Your first review goes here.")}</Label><Label muted size={13}>{t("Finish a session to see how it went.")}</Label></View>}
          </View>
        </View>
      </View>
    </Rise>
  </View>;
}

function More({ title, expanded, toggle }: { title: string; expanded: boolean; toggle: () => void }) {
  const color = usePalette();
  return <Press label={title} expanded={expanded} onPress={toggle} style={[row, styles.more]}>
    <Label strong size={13} style={{ color: color.success }}>{title}</Label>
    <View style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}><Icon name="chevron" size={15} tint={color.success} /></View>
  </Press>;
}

const styles = StyleSheet.create({
  wordRow: { minHeight: 60, paddingVertical: 10, gap: 10 },
  rowWord: { flex: 1, minWidth: 0 },
  rowMeaning: { flex: 1.2, minWidth: 0, gap: 1 },
  rowListen: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  listTopic: { gap: 8, paddingTop: 10, paddingBottom: 2 },
  listTopicText: { fontFamily: "ManropeBold", fontSize: 10.5, letterSpacing: 1.3 },
  monogram: { width: 36, height: 36, borderRadius: 11, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  revealPill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderStyle: "dashed" },
  page: { gap: 16 },
  pageTitle: { fontFamily: "Merriweather", fontSize: 28, lineHeight: 38, letterSpacing: -0.7 },
  kicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  hero: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 14 },
  heroTitle: { fontFamily: "Merriweather", fontSize: 25, lineHeight: 34, letterSpacing: -0.6 },
  heroButton: { width: "100%", minHeight: 52, borderRadius: 14 },
  stack: { width: 78, height: 92, alignItems: "center", justifyContent: "center", marginRight: 4, marginTop: 4 },
  flashcard: { position: "absolute", width: 64, height: 80, borderRadius: 12, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  cardBack: { left: 2, top: 8 },
  cardMiddle: { right: 0, top: 4 },
  countNumber: { fontFamily: "ManropeBold", fontSize: 28, lineHeight: 34, fontVariant: ["tabular-nums"] },
  countLabel: { fontFamily: "Manrope", fontSize: 11 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16 },
  badge: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  action: { minHeight: 50, borderRadius: 14 },
  shortAction: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  sectionTitle: { fontFamily: "Merriweather", fontSize: 20, lineHeight: 29, letterSpacing: -0.5 },
  more: { minHeight: 48, justifyContent: "center", gap: 6 },
  list: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 16 },
  word: { minHeight: 72, gap: 12 },
  reveal: { paddingVertical: 11, gap: 2, justifyContent: "center" },
  topic: { paddingTop: 16, paddingBottom: 4, gap: 9 },
  diamond: { width: 7, height: 7, marginLeft: 2, transform: [{ rotate: "45deg" }] },
  listen: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  translation: { ...row, flexWrap: "wrap", justifyContent: "center", gap: 10 },
  play: { minHeight: 44, paddingHorizontal: 16, borderWidth: 1, borderRadius: 23, gap: 7 },
  average: { fontFamily: "Merriweather", fontSize: 28, lineHeight: 36, letterSpacing: -0.7 },
  column: { height: 80, width: "66%", maxWidth: 38, justifyContent: "flex-end", borderRadius: 7 },
  selectedSession: { flexWrap: "wrap", justifyContent: "space-between", padding: 12, borderRadius: 12 },
  historyRow: { flexWrap: "wrap", justifyContent: "space-between", paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
});
