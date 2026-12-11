import { useEffect, useRef, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import type { DashboardSummary } from "@/lib/api/dashboard";
import type { DictionaryWord } from "@/lib/api/words";
import { learningLanguages, type LearningLanguage } from "@/lib/languages";
import { studyWeek } from "@/lib/weekly-streak";
import { Character } from "./Character";
import { Audio, Button, Icon, Label, Loading, Press, Problem, row, usePalette, WordText } from "./ui";

type Loadable<T> = { data?: T; pending?: boolean; error?: unknown; retry?: () => void };
type Props = {
  data: DashboardSummary;
  language: LearningLanguage;
  name?: string;
  word: Loadable<DictionaryWord | null>;
  quiz: Loadable<{ due_count: number; active_session?: unknown }>;
  quest?: { id: string; title: string; locked: boolean; missingWords: number; name: string };
  openLesson: (id: string) => void;
  goLearn: () => void;
  goReview: () => void;
  goProfile: () => void;
  goQuest: () => void;
};

const topicName = (value: string) => value.replace(/[_-]/g, " ").replace(/^./, (letter) => letter.toUpperCase());
const village = { light: require("../assets/quest/village.png"), dark: require("../assets/quest/village-dark.png") };
const gold = "#eda334";

/** Cards rise in one after another; reduced motion shows them at once. */
export function Rise({ order, children, fill }: { order: number; children: ReactNode; fill?: boolean }) {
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
  return <Animated.View style={{ flexGrow: fill ? 1 : 0, opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
    {children}
  </Animated.View>;
}

/** A thin row of woven diamonds: the one place on Home that carries the Fidel pattern. */
export function DiamondBand() {
  return <View pointerEvents="none" accessible={false} style={styles.band}>
    {Array.from({ length: 34 }, (_, index) => <View key={index} style={[styles.bandDiamond, index % 2 ? styles.bandHollow : styles.bandSolid]} />)}
  </View>;
}

/** A progress ring drawn with two clipped half-circles, so no SVG library is needed. */
function GoalRing({ learned, goal, size = 66, stroke = 6 }: { learned: number; goal: number; size?: number; stroke?: number }) {
  const color = usePalette();
  const fraction = Math.min(1, Math.max(0, learned / Math.max(1, goal)));
  const turn = fraction * 360;
  const arc = (rotation: number) => ({
    position: "absolute" as const, top: 0, width: size, height: size, borderRadius: size / 2, borderWidth: stroke,
    borderColor: "transparent", borderTopColor: gold, borderRightColor: gold, transform: [{ rotate: `${45 + rotation}deg` }],
  });
  const half = { position: "absolute" as const, top: 0, width: size / 2, height: size, overflow: "hidden" as const };
  return <View accessibilityRole="progressbar" accessibilityLabel="Today’s word goal"
    accessibilityValue={{ min: 0, max: goal, now: Math.min(learned, goal) }} style={{ width: size, height: size }}>
    <View style={{ position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: stroke, borderColor: color.line }} />
    {fraction > 0 && <View style={[half, { left: size / 2 }]}><View style={[arc(Math.min(turn, 180) - 180), { left: -size / 2 }]} /></View>}
    {fraction > 0.5 && <View style={[half, { left: 0 }]}><View style={[arc(turn - 180), { left: 0 }]} /></View>}
    <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
      <Label strong size={15} style={{ fontVariant: ["tabular-nums"] }}>{Math.min(learned, 999)}/{goal}</Label>
    </View>
  </View>;
}

export function HomeScreen({ data, language, name, word, quiz, quest, openLesson, goLearn, goReview, goProfile, goQuest }: Props) {
  const color = usePalette();
  const current = data.current_lesson;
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
        <Label muted size={13}>{learningLanguages[language].name} · {data.learned_words} {data.learned_words === 1 ? "word" : "words"} learned</Label>
      </View>
    </Rise>

    <Rise order={1}>
      <View style={[styles.hero, { backgroundColor: hero }]}>
        <DiamondBand />
        <View style={[row, { alignItems: "flex-start", gap: 12 }]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.eyebrow}>{current ? current.stage === "practice" ? "CONTINUE · PRACTICE" : "CONTINUE · NEW WORDS" : "START HERE"}</Text>
            <Text accessibilityRole="header" style={[styles.heroTitle, { color: heroInk }]}>{current ? topicName(current.title) : "Your first words"}</Text>
            <Label size={13} style={{ color: heroMuted }}>
              {current ? `${current.question_index} of ${current.question_count} done · ${current.stage === "practice" ? "put them to use" : "ready when you are"}` : "Choose a topic and start learning."}
            </Label>
          </View>
          <View style={styles.heroPortrait}><Character language={language} topic={current?.title ?? "greetings"} width={50} /></View>
        </View>
        {current && <View accessibilityRole="progressbar" accessibilityLabel="Lesson progress"
          accessibilityValue={{ min: 0, max: Math.max(1, current.question_count), now: Math.min(current.question_index, current.question_count) }}
          style={styles.heroTrack}>
          <View style={[styles.heroFill, { width: `${Math.max(4, sessionFraction * 100)}%` }]} />
        </View>}
        <Button kind="gold" title={current ? "Continue lesson" : "Start learning"} onPress={() => current ? openLesson(current.lesson_key) : goLearn()}
          style={styles.heroButton} />
      </View>
    </Rise>

    <Rise order={2}>
      <View style={[row, { alignItems: "stretch", gap: 12 }]}>
        <View style={[styles.card, styles.goalCard, card]}>
          <GoalRing learned={data.words_learned_today} goal={goal} />
          <Label strong size={13} style={{ textAlign: "center" }}>{data.words_learned_today >= goal ? "Goal met" : "Today’s words"}</Label>
        </View>
        <Press label={`${data.streak_days}-day streak. Open activity`} onPress={goProfile} style={[styles.card, card, { flex: 1, gap: 10, justifyContent: "center" }]}>
          <View style={[row, { justifyContent: "space-between" }]}>
            <Label strong size={14}>{data.streak_days}-day streak</Label>
            <View style={[styles.streakMark, { backgroundColor: gold }]} />
          </View>
          <View style={[row, { justifyContent: "space-between", gap: 0 }]}>
            {week.map((day) => <View key={day.date} accessible accessibilityLabel={`${day.fullLabel}: ${day.state === "studied" ? "studied" : day.state === "upcoming" ? "upcoming" : "no study recorded"}`}
              style={{ alignItems: "center", gap: 7, flex: 1 }}>
              <Label size={11} strong={day.isToday} muted={!day.isToday}>{day.label.slice(0, 1)}</Label>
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
      <Press label="Start your quiz" onPress={goReview} style={[styles.card, row, card, { borderColor: gold }]}>
        <View style={[styles.quizBadge, { backgroundColor: color.tint }]}><Label strong size={16} style={{ color: color.ink }}>{quiz.data?.due_count || "•"}</Label></View>
        <View style={{ flex: 1 }}>
          <Label strong size={14}>{quiz.data?.active_session ? "Your quiz is waiting" : `${quiz.data?.due_count} ${quiz.data?.due_count === 1 ? "word is" : "words are"} ready to review`}</Label>
          <Label muted size={12}>A quick quiz keeps them with you.</Label>
        </View>
        <Icon name="arrow" size={17} />
      </Press>
    </Rise>}

    <Rise order={4}>
      <View style={[styles.card, card, { gap: 4 }]}>
        <Text style={[styles.kicker, { color: color.muted }]}>WORD OF THE DAY</Text>
        {word.pending ? <Loading label="Loading word of the day" /> : word.error ? <Problem error={word.error} retry={word.retry} /> : word.data ?
          <View style={[row, { alignItems: "center" }]}>
            <View style={{ flex: 1, gap: 1 }}>
              <WordText size={24}>{word.data.text}</WordText>
              {word.data.transliteration && <Label muted size={12}>{word.data.transliteration}</Label>}
              <Label size={14}>{english ?? "Translation unavailable"}</Label>
              {amharic && <WordText regular size={13} style={{ color: color.muted }}>{amharic}</WordText>}
            </View>
            {word.data.audio.url ? <View style={[styles.audio, { backgroundColor: color.tint }]}><Audio compact url={word.data.audio.url} label={word.data.text} /></View>
              : <Label muted size={11} style={{ maxWidth: 82, textAlign: "right" }}>No recording yet</Label>}
          </View> : <Label muted>No daily word available yet.</Label>}
      </View>
    </Rise>

    {quest && <Rise order={5}>
      <Press label={quest.locked ? `Fidel Quest. Collect ${quest.missingWords} more words to visit ${quest.name}` : `Fidel Quest. ${quest.name} is waiting`}
        onPress={goQuest} style={[styles.card, row, { backgroundColor: color.tint, borderColor: color.tint, paddingVertical: 10 }]}>
        <Image accessible={false} source={color.dark ? village.dark : village.light} style={styles.village} />
        <View style={{ flex: 1 }}>
          <Label strong size={14}>Fidel Quest · {quest.locked ? `${quest.name} is nearby` : `${quest.name} is waiting`}</Label>
          <Label muted size={12}>{quest.locked ? `Collect ${quest.missingWords} more ${quest.missingWords === 1 ? "word" : "words"} to visit.` : "Use your words in a real conversation."}</Label>
        </View>
        <Icon name="arrow" size={17} />
      </Press>
    </Rise>}

    {/* The last card stretches to the bottom of the screen, so Home never ends in empty space. */}
    <Rise order={6} fill>
      <View style={[styles.card, card, { flexGrow: 1, gap: 4 }]}>
        <View style={[row, { justifyContent: "space-between" }]}>
          <Text style={[styles.kicker, { color: color.muted }]}>RECENT LEARNING</Text>
          <Press label="Your activity" onPress={goProfile} style={[row, { minHeight: 40, gap: 6 }]}>
            <Label size={13}>Your activity</Label><Icon name="arrow" size={14} />
          </Press>
        </View>
        {data.recent_activity.length ? data.recent_activity.slice(0, 4).map((item, index, list) => {
          const perfect = item.total_count > 0 && item.correct_count === item.total_count;
          return <View key={`${item.occurred_at}-${index}`} style={[row, styles.recent, index < list.length - 1 && { borderBottomWidth: 1, borderColor: color.line }]}>
            <View style={[styles.recentMark, { backgroundColor: item.kind === "lesson" ? gold : "transparent", borderColor: gold }]} />
            <View style={{ flex: 1 }}>
              <Label size={14} strong>{topicName(item.title)}</Label>
              <Label muted size={12}>{item.kind === "lesson" ? "Lesson" : "Review"} · {new Date(item.occurred_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</Label>
            </View>
            <Label size={13} strong={perfect} style={{ fontVariant: ["tabular-nums"] }}>{item.correct_count}/{item.total_count} correct</Label>
          </View>;
        }) : <View style={{ flexGrow: 1, justifyContent: "center", paddingVertical: 14, gap: 4 }}>
          <Label size={14} strong>Nothing here yet</Label>
          <Label muted size={13}>Finish a lesson or review and it will show up here.</Label>
        </View>}
      </View>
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
  eyebrow: { color: gold, fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  heroTitle: { fontFamily: "Merriweather", fontSize: 27, lineHeight: 36, letterSpacing: -0.6 },
  heroPortrait: { width: 66, height: 70, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.09)", alignItems: "center", justifyContent: "center" },
  heroTrack: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.16)", overflow: "hidden" },
  heroFill: { height: 6, borderRadius: 3, backgroundColor: gold },
  heroButton: { width: "100%", minHeight: 52, borderRadius: 14 },
  card: { borderWidth: 1, borderRadius: 18, padding: 14 },
  goalCard: { width: 112, alignItems: "center", justifyContent: "center", gap: 8 },
  streakMark: { width: 10, height: 10, transform: [{ rotate: "45deg" }], borderRadius: 1.5 },
  dayDiamond: { width: 17, height: 17, borderRadius: 2.5, transform: [{ rotate: "45deg" }] },
  quizBadge: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  kicker: { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3 },
  audio: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  village: { width: 58, height: 58, borderRadius: 12 },
  recent: { minHeight: 56, paddingVertical: 8, gap: 12 },
  recentMark: { width: 9, height: 9, borderWidth: 1.5, borderRadius: 1.5, transform: [{ rotate: "45deg" }] },
});
