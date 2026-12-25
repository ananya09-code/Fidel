import { useEffect, useRef, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from "react-native";
import type { DashboardSummary } from "@/lib/api/dashboard";
import type { NextLesson } from "@/lib/lesson-path";
import type { QuestItem } from "@/lib/api/quests";
import type { DictionaryWord } from "@/lib/api/words";
import { learningLanguages, type LearningLanguage } from "@/lib/languages";
import { studyWeek } from "@/lib/weekly-streak";
import { Character } from "../shared/Character";
import { QuestCard } from "../quest/QuestCard";
import { Audio, Button, Icon, Label, Loading, Press, Problem, ProgressRing, row, usePalette, WordText } from "../ui";
import { courseName, dayStreak, studyDayLabel, topicText, wordCount } from "../i18n/labels";
import { currentLanguage, dateLocale, t, tn } from "../i18n/translate";

type Loadable<T> = { data?: T; pending?: boolean; error?: unknown; retry?: () => void };
type Props = {
  data: DashboardSummary;
  language: LearningLanguage;
  name?: string;
  /** Suggested between lessons, once the learner has started the path. */
  nextLesson?: NextLesson;
  word: Loadable<DictionaryWord | null>;
  quiz: Loadable<{ due_count: number; active_session?: unknown }>;
  /** Leaderboard card, shown when the leaderboard is switched on. */
  leaderboard?: ReactNode;
  /** The next unfinished Fidel Quest conversation, if any. */
  quest?: QuestItem;
  /** Opens the Fidel Quest village. Without it, the Quest card is hidden. */
  goQuest?: () => void;
  openLesson: (id: string) => void;
  goLearn: () => void;
  goReview: () => void;
  goProfile: () => void;
  onPreviewStreak?: () => void;
};

const topicName = (value: string) => value.replace(/[_-]/g, " ").replace(/^./, (letter) => letter.toUpperCase());

const gold = "#eda334";

/** Cards rise in one after another; reduced motion shows them at once. */
export function Rise({ order, children }: { order: number; children: ReactNode }) {
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let motion: Animated.CompositeAnimation | undefined;
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => true).then((reduced) => {
      if (!mounted) return;
      if (reduced) { enter.setValue(1); return; }
      motion = Animated.timing(enter, { toValue: 1, duration: 380, delay: 70 * order, easing: Easing.out(Easing.cubic), useNativeDriver: true });
      motion.start();
    });
    return () => { mounted = false; motion?.stop(); enter.setValue(1); };
  }, [enter, order]);
  return <Animated.View style={{ opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
    {children}
  </Animated.View>;
}

/** Woven trim for the lesson banner. */
export function DiamondBand() {
  return <View pointerEvents="none" accessible={false} style={styles.band}>
    {Array.from({ length: 44 }, (_, index) => <View key={index} style={[styles.bandDiamond, index % 2 ? styles.bandHollow : styles.bandSolid]} />)}
  </View>;
}

export function HomeScreen({ data, language, name, nextLesson, word, quiz, leaderboard, quest, goQuest, openLesson, goLearn, goReview, goProfile, onPreviewStreak }: Props) {
  const color = usePalette();
  const current = data.current_lesson;
  const upNext = nextLesson?.kind === "lesson" ? nextLesson : undefined;
  const isNew = !nextLesson && !data.lessons_completed && !data.learned_words && !data.needs_review_words;
  const lead = current ? {
    eyebrow: current.stage === "practice" ? t("PRACTICE") : t("NEW WORDS"), title: topicText(topicName(current.title)),
    detail: t("{question_index} of {question_count} completed", { question_index: current.question_index, question_count: current.question_count }),
    button: t("Continue lesson"), open: () => openLesson(current.lesson_key),
  } : upNext ? { eyebrow: t("UP NEXT"), title: topicText(upNext.title), detail: wordCount(upNext.word_count), button: t("Start lesson"), open: () => openLesson(upNext.id) }
    : nextLesson ? { eyebrow: t("PATH COMPLETE"), title: t("Look how far you’ve come."), detail: t("Keep familiar words fresh with a review."), button: t("Review words"), open: goReview }
    : isNew ? { eyebrow: t("START HERE"), title: t("Your first words"), detail: t("Choose a topic and start learning."), button: t("Start learning"), open: goLearn }
    : { eyebrow: t("UP NEXT"), title: t("Keep learning"), detail: undefined, button: t("Start learning"), open: goLearn };
  const goal = Math.max(1, data.daily_word_goal);
  const week = studyWeek(data.weekly_activity);
  const hello = language === "om" ? "Akkam" : "ሰላም";
  const firstName = name?.trim().split(/\s+/)[0];
  const hero = color.dark ? "#24483b" : "#1f4537";
  const heroInk = "#f5f2e9";
  const heroMuted = "#c5d4c7";
  const card = { backgroundColor: color.panel, borderColor: color.line };
  const sessionFraction = current?.question_count ? Math.min(1, current.question_index / current.question_count) : 0;
  const english = word.data?.translations.find((item) => item.language_code === "en")?.meaning ?? word.data?.meaning;
  const amharic = language === "am" ? undefined : word.data?.translations.find((item) => item.language_code === "am")?.meaning;
  const quizReady = !!quiz.data && (!!quiz.data.active_session || quiz.data.due_count > 0);

  return <View style={{ gap: 14, flexGrow: 1 }}>
    <Rise order={0}>
      <View style={{ gap: 2, paddingTop: 2, paddingBottom: 4 }}>
        <Text accessibilityRole="header" style={[styles.greeting, { color: color.ink }]}>
          {firstName ? `${hello}, ${firstName}` : `${hello}.`}
        </Text>
        <Label muted size={13}>{courseName(language)} · {tn(data.learned_words, "{count} word learned", "{count} words learned")}</Label>
      </View>
    </Rise>

    <Rise order={1}>
      <View style={[styles.hero, { backgroundColor: hero }]}>
        <DiamondBand />
        <View style={[row, { gap: 12 }]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.eyebrow}>{lead.eyebrow}</Text>
            <Text accessibilityRole="header" style={[styles.heroTitle, { color: heroInk }]}>{lead.title}</Text>
            {!!lead.detail && <Label size={13} style={{ color: heroMuted }}>{lead.detail}</Label>}
          </View>
          <View style={styles.heroPortrait}><Character language={language} topic={current?.title ?? upNext?.title ?? "greetings"} width={70} /></View>
        </View>
        {current && <View accessibilityRole="progressbar" accessibilityLabel={t("Lesson progress")}
          accessibilityValue={{ min: 0, max: Math.max(1, current.question_count), now: Math.min(current.question_index, current.question_count) }}
          style={styles.heroTrack}>
          <View style={[styles.heroFill, { width: `${sessionFraction * 100}%` }]} />
        </View>}
        <Button kind="gold" title={lead.button} icon="arrow" onPress={lead.open}
          style={styles.heroButton} />
      </View>
    </Rise>

    <Rise order={2}>
      <View style={[row, styles.card, card, { alignItems: "stretch", gap: 14 }]}>
        <View style={[styles.goalCard, { borderRightColor: color.line }]}>
          <ProgressRing value={data.words_learned_today} total={goal} label={t("Today’s word goal")} tint={gold}>
            <Label strong size={15} style={{ fontVariant: ["tabular-nums"] }}>{Math.min(data.words_learned_today, 999)}/{goal}</Label>
          </ProgressRing>
          <Label strong size={13} style={{ textAlign: "center" }}>{data.words_learned_today >= goal ? t("Goal met") : t("Today")}</Label>
        </View>
        <Press label={onPreviewStreak ? "Preview streak celebration" : `${dayStreak(data.streak_days)}. ${t("Open activity")}`}
          onPress={onPreviewStreak ?? goProfile} style={{ flex: 1, gap: 10, justifyContent: "center" }}>
          <View style={[row, { justifyContent: "space-between" }]}>
            <Label strong size={14}>{dayStreak(data.streak_days)}</Label>
            <View style={[styles.streakMark, { backgroundColor: gold }]} />
          </View>
          <View style={[row, { justifyContent: "space-between", gap: 0 }]}>
            {week.map((day) => <View key={day.date} accessible accessibilityLabel={studyDayLabel(day)}
              style={{ alignItems: "center", gap: 7, flex: 1 }}>
              <Label size={12} strong={day.isToday} muted={!day.isToday}>{t(day.label).slice(0, 1)}</Label>
              <View style={[styles.dayDiamond, {
                backgroundColor: day.state === "studied" ? gold : "transparent",
                borderColor: day.state === "studied" || day.isToday ? gold : color.line,
                borderWidth: day.isToday && day.state !== "studied" ? 2 : 1.5,
                opacity: day.state === "upcoming" ? 0.6 : 1,
              }]} />
            </View>)}
          </View>
        </Press>
      </View>
    </Rise>

    {quizReady && <Rise order={3}>
      <Press label={quiz.data?.active_session ? t("Continue your quiz") : tn(quiz.data?.due_count ?? 0, "Start your quiz. {count} word ready", "Start your quiz. {count} words ready")} onPress={goReview}
        style={[styles.quizCard, card]}>
        <View accessible={false} style={[styles.quizAccent, { backgroundColor: gold }]} />
        <View style={[styles.quizIcon, { backgroundColor: color.tint }]}>
          <Icon name="review" size={22} tint={color.ink} />
          {!!quiz.data?.due_count && <View style={[styles.quizCount, { backgroundColor: gold, borderColor: color.panel }]}>
            <Text style={[styles.quizCountText, { color: color.goldInk }]}>{Math.min(quiz.data.due_count, 99)}</Text>
          </View>}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={[styles.quizKicker, { color: color.success }]}>{quiz.data?.active_session ? t("QUIZ IN PROGRESS") : t("REVIEW TIME")}</Text>
          <Text style={[styles.quizTitle, { color: color.ink }]}>
            {quiz.data?.active_session ? t("Pick up your quiz") : tn(quiz.data?.due_count ?? 0, "{count} word to revisit", "{count} words to revisit")}
          </Text>
          <Label muted size={13}>{t("A quick quiz keeps them with you.")}</Label>
        </View>
        <View style={[styles.quizGo, { backgroundColor: gold }]}><Icon name="arrow" size={17} tint={color.goldInk} /></View>
      </Press>
    </Rise>}

    {(leaderboard || goQuest) && <Rise order={4}><View style={{ gap: 14 }}>
      {leaderboard}
      {goQuest && <QuestCard language={language} quest={quest} onPress={goQuest} />}
    </View></Rise>}

    <Rise order={5}>
      <View style={[styles.daily, color.dark ? styles.dailyDark : styles.dailyLight]}>
        <View pointerEvents="none" accessible={false} style={styles.weave}>
          {[0, 1, 2, 3, 4].map((index) => <View key={index} style={[styles.diamond, {
            width: 96 - index * 20, height: 96 - index * 20,
            borderColor: index % 2 ? color.success : gold,
          }]} />)}
        </View>
        <Text style={[styles.kicker, { color: color.dark ? "#efbc76" : "#85521a" }]}>{t("WORD OF THE DAY")}</Text>
        {word.pending ? <Loading label={t("Loading word of the day")} /> : word.error ? <Problem error={word.error} retry={word.retry} /> : word.data ? <>
          <View style={{ gap: 3 }}>
            <WordText size={27} style={language === "om" ? styles.dailyTitle : undefined}>{word.data.text}</WordText>
            {word.data.transliteration && <Label muted size={14}>{word.data.transliteration}</Label>}
          </View>
          <View style={[row, styles.meanings, { borderColor: color.dark ? "#594f3b" : "#e8d6b7" }]}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Label strong size={16}>{english ?? t("Translation unavailable")}</Label>
              {amharic && <WordText regular size={16} style={{ color: color.muted }}>{amharic}</WordText>}
            </View>
            {word.data.audio.url ? <View style={[styles.audio, { backgroundColor: color.panel }]}>
              <Audio compact url={word.data.audio.url} label={word.data.text} />
            </View> : <Label muted size={12} style={styles.noAudio}>{t("No audio yet")}</Label>}
          </View>
        </> : <Label muted>{t("No daily word available yet.")}</Label>}
      </View>
    </Rise>

    <Rise order={6}>
      <View style={[row, styles.recentHeader]}>
        <Text accessibilityRole="header" style={[styles.sectionTitle, { color: color.ink }]}>{t("Recent learning")}</Text>
        <Press label={t("View your activity")} onPress={goProfile} style={[row, { minHeight: 44, gap: 5 }]}>
          <Label strong size={13} style={{ color: color.success }}>{t("Activity")}</Label>
          <Icon name="arrow" size={15} tint={color.success} />
        </Press>
      </View>
      {data.recent_activity.length ? data.recent_activity.slice(0, 4).map((item, index, entries) => {
        const date = new Date(item.occurred_at);
        const firstOfDay = index === 0 || date.toDateString() !== new Date(entries[index - 1].occurred_at).toDateString();
        const lesson = item.kind === "lesson";
        const last = index === entries.length - 1;
        const accent = lesson ? color.gold : color.success;
        return <View key={`${item.occurred_at}-${index}`} style={[row, styles.recent]}>
          <View style={styles.date}>
            {firstOfDay && <View accessible accessibilityLabel={date.toLocaleDateString(currentLanguage() === "en" ? undefined : dateLocale(), { dateStyle: "long" })} style={{ alignItems: "center" }}>
              <Text style={[styles.month, { color: color.muted }]}>{date.toLocaleDateString(dateLocale(), { month: "short" }).toUpperCase()}</Text>
              <Text style={[styles.day, { color: color.ink }]}>{date.getDate()}</Text>
            </View>}
          </View>
          <View style={styles.timeline} accessible={false}>
            {index > 0 && <View style={[styles.connector, { top: 0, backgroundColor: color.line }]} />}
            {!last && <View style={[styles.connector, { bottom: 0, backgroundColor: color.line }]} />}
            <View style={[styles.node, { backgroundColor: color.paper }]}>
              <View style={[styles.marker, { borderColor: accent, backgroundColor: lesson ? accent : color.paper }]} />
            </View>
          </View>
          <View style={[row, styles.entry, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line }]}>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Label size={16} strong>{topicText(topicName(item.title))}</Label>
              <Label muted size={13}>{lesson ? t("Lesson") : t("Review")}</Label>
            </View>
            {item.total_count > 0 && <View accessible accessibilityLabel={t("{correct_count} of {total_count} correct", { correct_count: item.correct_count, total_count: item.total_count })} style={styles.score}>
              <Label strong size={16} style={{ fontVariant: ["tabular-nums"], color: color.success }}>{item.correct_count}/{item.total_count}</Label>
              <Label size={12} muted>{t("correct")}</Label>
            </View>}
          </View>
        </View>;
      }) : <View style={{ paddingVertical: 12, gap: 4 }}>
        <Label strong>{t("No activity yet")}</Label>
        <Label muted size={14}>{t("Your finished lessons and reviews will appear here.")}</Label>
      </View>}
    </Rise>
  </View>;
}

const styles = StyleSheet.create({
  greeting: { fontFamily: "Merriweather", fontSize: 30, lineHeight: 40, letterSpacing: -0.8 },
  hero: { borderRadius: 22, padding: 18, paddingTop: 26, gap: 14, overflow: "hidden" },
  band: { position: "absolute", top: 7, left: 8, right: 0, flexDirection: "row", gap: 5, overflow: "hidden" },
  bandDiamond: { width: 8, height: 8, transform: [{ rotate: "45deg" }], borderWidth: 1.2, borderColor: gold },
  bandSolid: { backgroundColor: gold },
  bandHollow: { backgroundColor: "transparent" },
  eyebrow: { color: gold, fontFamily: "ManropeBold", fontSize: 12, letterSpacing: 1.3 },
  heroTitle: { fontFamily: "Merriweather", fontSize: 27, lineHeight: 36, letterSpacing: -0.6 },
  heroPortrait: { width: 76, minHeight: 94, alignItems: "center", justifyContent: "center" },
  heroTrack: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.16)", overflow: "hidden" },
  heroFill: { height: 6, borderRadius: 3, backgroundColor: gold },
  heroButton: { width: "100%", minHeight: 52, borderRadius: 14 },
  card: { borderWidth: 1, borderRadius: 18, padding: 14 },
  goalCard: { width: "30%", paddingRight: 8, borderRightWidth: 1, alignItems: "center", justifyContent: "center", gap: 5 },
  streakMark: { width: 10, height: 10, transform: [{ rotate: "45deg" }], borderRadius: 1.5 },
  dayDiamond: { width: 13, height: 13, borderRadius: 2, transform: [{ rotate: "45deg" }] },
  quizCard: { flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1, borderRadius: 18, paddingVertical: 16, paddingLeft: 18, paddingRight: 14, overflow: "hidden" },
  quizAccent: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4 },
  quizIcon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  quizCount: { position: "absolute", top: -4, right: -6, minWidth: 22, height: 22, paddingHorizontal: 5, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  quizCountText: { fontFamily: "ManropeBold", fontSize: 11, fontVariant: ["tabular-nums"] },
  quizKicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  quizTitle: { fontFamily: "Merriweather", fontSize: 17, lineHeight: 24 },
  quizGo: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  daily: { padding: 18, gap: 10, borderWidth: 1, borderRadius: 20, overflow: "hidden" },
  dailyLight: { backgroundColor: "#fff6e6", borderColor: "#eeddbd" },
  dailyDark: { backgroundColor: "#312d23", borderColor: "#514734" },
  weave: { position: "absolute", width: 100, height: 100, top: -72, right: -32, alignItems: "center", justifyContent: "center", opacity: 0.65 },
  diamond: { position: "absolute", borderWidth: 4, transform: [{ rotate: "45deg" }] },
  kicker: { fontFamily: "ManropeBold", fontSize: 12, letterSpacing: 1.5, paddingRight: 62 },
  dailyTitle: { fontFamily: "Merriweather", letterSpacing: -0.6 },
  meanings: { borderTopWidth: 1, paddingTop: 12, gap: 12 },
  audio: { minWidth: 46, minHeight: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  noAudio: { maxWidth: 84, textAlign: "right" },
  recentHeader: { justifyContent: "space-between", flexWrap: "wrap", marginBottom: 6, rowGap: 0 },
  sectionTitle: { fontFamily: "Merriweather", fontSize: 21, lineHeight: 30, letterSpacing: -0.5 },
  recent: { gap: 12 },
  date: { minWidth: 38, alignItems: "center", paddingVertical: 8 },
  month: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.1, lineHeight: 16 },
  day: { fontFamily: "Merriweather", fontSize: 20, lineHeight: 28, fontVariant: ["tabular-nums"] },
  timeline: { alignSelf: "stretch", width: 18, alignItems: "center", justifyContent: "center" },
  connector: { position: "absolute", width: 2, height: "50%" },
  node: { width: 18, height: 24, alignItems: "center", justifyContent: "center" },
  marker: { width: 11, height: 11, borderRadius: 2, borderWidth: 2, transform: [{ rotate: "45deg" }] },
  entry: { flex: 1, alignSelf: "stretch", minHeight: 74, paddingVertical: 13, paddingRight: 4 },
  score: { alignItems: "flex-end", gap: 3 },
});
