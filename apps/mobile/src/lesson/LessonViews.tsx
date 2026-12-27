import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Animated, Easing, PanResponder, Text, View, useAnimatedValue, useWindowDimensions } from "react-native";
import { characterFor, type CharacterRole } from "@/lib/character-cast";
import type { LearningLanguage } from "@/lib/languages";
import { Character } from "../shared/Character";
import { useReducedLessonMotion } from "../shared/lesson-motion";
import { Audio, Button, Card, grow, Heading, Icon, Label, Press, ProgressRing, row, Teacher, usePalette, WordText } from "../ui";
import { wordCount } from "../i18n/labels";
import { t, tn } from "../i18n/translate";

export type LessonCardWord = {
  id: string; word: string; meaning: string; amharic: string | null;
  transliteration?: string | null; example?: string | null; audioUrl?: string | null;
};

const cardEase = Easing.bezier(0.22, 1, 0.36, 1);
const forest = "#193f34";
export const cardTones = {
  light: { paper: "#ffffff", base: "#ffffff", ink: "#22302a", muted: "#6b7570", line: "#e3e7e4", stack: "#ffffff", deep: "#ffffff" },
  dark: { paper: "#2c2a26", base: "#252422", ink: "#fff5e5", muted: "#cdc3b4", line: "#47423a", stack: "#302d29", deep: "#2a2825" },
};
export const shadow = { shadowColor: "#2b1d0a", shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 } as const;
const actionStyle = { minHeight: 52, borderRadius: 15 } as const;
export const ethiopic = (text: string) => /[ሀ-፿]/.test(text);

export function DoneMark() {
  const color = usePalette();
  return <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: color.gold, alignItems: "center", justifyContent: "center" }}>
    <Icon name="check" size={28} tint={color.goldInk} />
  </View>;
}

export function StudyHeader({ title, detail, value, total }: { title: string; detail: string; value: number; total: number }) {
  const color = usePalette();
  return <View style={{ gap: 10 }}>
    <View style={row}>
      <Label strong muted size={13} style={grow}>{detail}</Label>
      <Label strong muted size={13} style={{ fontVariant: ["tabular-nums"] }}>{t("{value} of {total}", { value, total })}</Label>
    </View>
    <View accessibilityRole="progressbar" accessibilityLabel={t("{title} progress", { title })} accessibilityValue={{ min: 0, max: total, now: value }}
      style={[row, { gap: total > 15 ? 2 : 4 }]}>
      {Array.from({ length: total }, (_, index) => <View key={index} style={[grow, { height: 5, borderRadius: 3,
        backgroundColor: index < value ? color.gold : color.line }]} />)}
    </View>
    <Text accessibilityRole="header" style={{ fontFamily: "Merriweather", fontSize: 22, lineHeight: 31, letterSpacing: -0.5, marginTop: 5, color: color.ink }}>{title}</Text>
  </View>;
}

function WordFace({ word, children }: { word: LessonCardWord; children: ReactNode }) {
  const color = usePalette();
  const { width } = useWindowDimensions();
  const { ink, muted, base, line, stack } = color.dark ? cardTones.dark : cardTones.light;
  const long = word.word.length > 14 || width < 360;
  return <View style={[shadow, { flexGrow: 1, borderRadius: 28, borderWidth: 1, borderColor: line, backgroundColor: base,
    paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20 }]}>
    <View style={[row, { justifyContent: "space-between" }]}>
      <Text style={{ fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.4, color: muted }}>{t("NEW WORD")}</Text>
      <View accessible={false} style={[row, { gap: 5 }]}>
        {[0.35, 0.6, 1].map((opacity) => <View key={opacity} style={{ width: 6, height: 6, opacity, backgroundColor: color.gold, transform: [{ rotate: "45deg" }] }} />)}
      </View>
    </View>
    <View style={{ flexGrow: 1, minHeight: 190, alignItems: "center", justifyContent: "center", gap: 20, paddingVertical: 18 }}>
      <View style={{ gap: 6, alignSelf: "stretch" }}>
        <WordText size={long ? 34 : 46} selectable={false} style={{ color: ink, textAlign: "center", letterSpacing: -0.8,
          fontFamily: ethiopic(word.word) ? "Ethiopic" : "Merriweather", lineHeight: Math.round((long ? 34 : 46) * 1.3) }}>{word.word}</WordText>
        {!!word.transliteration && word.transliteration !== word.word && <Label size={16} style={{ textAlign: "center", color: muted }}>{word.transliteration}</Label>}
      </View>
      {word.audioUrl ? children : <View style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: stack }}>
        <Label size={12} style={{ color: muted }}>{t("No recording yet")}</Label>
      </View>}
    </View>
    <View accessible={false} style={[row, { gap: 10, marginBottom: 16 }]}>
      <View style={{ flex: 1, height: 1, backgroundColor: line }} />
      <View style={{ width: 7, height: 7, backgroundColor: color.gold, transform: [{ rotate: "45deg" }] }} />
      <View style={{ flex: 1, height: 1, backgroundColor: line }} />
    </View>
    <View style={{ gap: 12 }}>
      <Meanings {...word} order="flashcard" />
      {!!word.example && <Label size={14} style={{ textAlign: "center", color: muted, fontStyle: "italic" }}>“{word.example}”</Label>}
    </View>
  </View>;
}

export function FlashcardAudio({ url, paused }: { url: string; paused?: boolean }) {
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState(false);
  useEffect(() => { if (paused) player.pause(); }, [paused, player]);
  const title = status.playing ? t("Pause") : status.currentTime > 0 && !status.didJustFinish && status.currentTime < status.duration ? t("Resume") : t("Listen");
  async function toggle() {
    setError(false);
    try {
      if (status.playing) { player.pause(); return; }
      if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration)) await player.seekTo(0);
      player.play();
    } catch { setError(true); }
  }
  return <View style={{ alignItems: "center", gap: 6 }}>
    <ListenButton title={title} playing={status.playing} disabled={paused} onPress={() => void toggle()} />
    {(error || /failed|error/i.test(status.playbackState)) && <View accessibilityRole="alert"><Label muted size={13}>{t("Audio couldn’t play. Try again.")}</Label></View>}
  </View>;
}

export function ListenButton({ title, playing, disabled, onPress }: { title: string; playing?: boolean; disabled?: boolean; onPress: () => void }) {
  const color = usePalette();
  const ink = playing || !color.dark ? "#493719" : "#ffe7b7";
  return <Press label={title} disabled={disabled} onPress={onPress} style={[row, { minHeight: 50, gap: 9, borderRadius: 25,
    paddingLeft: 8, paddingRight: 20, borderWidth: 1, borderColor: playing ? color.gold : color.dark ? "#5d5140" : "#e3e7e4",
    backgroundColor: playing ? color.gold : color.dark ? "#3a3229" : "#ffffff" }]}>
    <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center",
      backgroundColor: playing ? "#f6d79d" : color.gold }}>
      <Icon name={playing ? "pause" : "volume"} size={17} tint="#3b2c12" />
    </View>
    <Label strong size={14} style={{ color: ink }}>{title}</Label>
  </Press>;
}

export function Meanings({ meaning, amharic, order = "practice" }: { meaning: string; amharic: string | null; order?: "flashcard" | "prompt" | "practice" }) {
  const color = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const flashcard = order !== "practice";
  const tones = color.dark ? cardTones.dark : cardTones.light;
  const { ink, muted, line } = flashcard ? tones : color;
  const stacked = width < 350 || fontScale > 1.25 || Math.max(meaning.length, amharic?.length ?? 0) > 25;
  const values = [[t("English"), meaning], [t("Amharic"), amharic ?? t("Translation unavailable")]] as const;
  return <View style={{ flexDirection: stacked ? "column" : "row", gap: flashcard ? 10 : 14, alignItems: "stretch" }}>
    {(order === "flashcard" ? [...values].reverse() : values).map(([label, value], index) =>
      <View key={label} style={[!stacked && grow, { gap: 5, justifyContent: "center", borderColor: line },
        flashcard ? { flexBasis: stacked ? "auto" : 0, minHeight: 78, paddingHorizontal: 10, paddingVertical: 12, borderRadius: 18, backgroundColor: tones.stack, borderWidth: 1, borderColor: line }
          : index === 1 && (stacked ? { borderTopWidth: 1, paddingTop: 12 } : { borderLeftWidth: 1, paddingLeft: 14 })]}>
        <Label muted strong size={11} style={{ letterSpacing: 0.9, textAlign: "center", color: muted }}>{label.toUpperCase()}</Label>
        <WordText size={value.length > 16 ? 16 : flashcard ? 22 : 20} style={{ textAlign: "center", color: ink }}>{value}</WordText>
      </View>)}
  </View>;
}

export function MeaningPrompt({ meaning, amharic }: { meaning: string; amharic: string | null }) {
  const color = usePalette();
  const tones = color.dark ? cardTones.dark : cardTones.light;
  return <View style={[shadow, { borderRadius: 22, minHeight: 124, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 18, gap: 12,
    justifyContent: "center", borderWidth: 1, borderColor: tones.line, backgroundColor: tones.base }]}>
    <Text style={{ fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.3, color: tones.muted, textAlign: "center" }}>{t("WHICH WORD MEANS")}</Text>
    <Meanings meaning={meaning} amharic={amharic} order="prompt" />
  </View>;
}

/** Flashcards, Practice, Results: shows where the learner is in a lesson. */
function LessonSteps({ current }: { current: 0 | 1 | 2 }) {
  const color = usePalette();
  const tones = color.dark ? cardTones.dark : cardTones.light;
  const steps = [t("Flashcards"), t("Practice"), t("Results")] as const;
  return <View accessible accessibilityLabel={t("Step {step} of 3: {name}", { step: current + 1, name: steps[current] })} style={[row, { gap: 0, alignItems: "flex-start" }]}>
    {steps.map((step, index) => {
      const done = index < current;
      const now = index === current;
      return <View key={step} style={[grow, { flexBasis: 0, alignItems: "center", gap: 6 }]}>
        <View style={[row, { alignSelf: "stretch", gap: 0 }]}>
          <View style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: index === 0 ? "transparent" : index <= current ? color.gold : tones.line }} />
          <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center",
            backgroundColor: done ? color.gold : tones.base, borderWidth: done ? 0 : 2, borderColor: now ? color.gold : tones.line }}>
            {done ? <Icon name="check" size={11} tint={color.goldInk} /> : now ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color.gold }} /> : null}
          </View>
          <View style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: index === steps.length - 1 ? "transparent" : index < current ? color.gold : tones.line }} />
        </View>
        <Label size={11} strong={now} style={{ color: now ? tones.ink : tones.muted, letterSpacing: 0.2 }}>{step}</Label>
      </View>;
    })}
  </View>;
}

export function LessonSetup({ title, language, available, size, onSize, onStart, pending }: {
  title: string; language: LearningLanguage; available: number; size: number; onSize: (size: number) => void; onStart: () => void; pending?: boolean;
}) {
  const color = usePalette();
  const tones = color.dark ? cardTones.dark : cardTones.light;
  const guide = characterFor(language, "student");
  const limits = [...new Set([5, 10, 15, 20, Math.min(available, 20)])].filter((limit) => limit <= available).sort((a, b) => a - b);
  const kicker = { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.4 } as const;
  return <View style={{ gap: 20 }}>
    <View style={[shadow, { minHeight: 230, borderRadius: 28, borderWidth: 1, borderColor: tones.line, backgroundColor: tones.base, overflow: "hidden" }]}>
      <View accessible={false} style={{ position: "absolute", right: -40, bottom: -50, width: 210, height: 210, borderRadius: 105,
        backgroundColor: color.dark ? "#2f2b24" : "#fdf3df" }} />
      <View accessible={false} style={{ position: "absolute", right: 18, bottom: 0 }}><Character language={language} width={112} /></View>
      <View style={{ padding: 22, gap: 8, paddingRight: 120 }}>
        <Text style={[kicker, { color: color.gold }]}>{t("NEW LESSON")}</Text>
        <Text accessibilityRole="header" style={{ fontFamily: "Merriweather", fontSize: 32, lineHeight: 42, letterSpacing: -0.9, color: tones.ink }}>{title}</Text>
        <Label size={14} style={{ color: tones.muted, lineHeight: 21 }}>{t("Meet each word on a flashcard, then see what you remember.")}</Label>
      </View>
      <View style={{ marginTop: "auto", paddingHorizontal: 22, paddingTop: 8, paddingBottom: 22, paddingRight: 140 }}>
        <View style={[row, { alignSelf: "flex-start", gap: 8, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: color.paper, borderWidth: 1, borderColor: tones.line }]}>
          <View style={{ width: 7, height: 7, backgroundColor: color.gold, transform: [{ rotate: "45deg" }] }} />
          <Label size={12} strong style={{ color: tones.ink }}>{t("Learning with {name}", { name: guide.name })}</Label>
        </View>
      </View>
    </View>

    <LessonSteps current={0} />

    <View style={[shadow, { borderRadius: 24, borderWidth: 1, borderColor: tones.line, backgroundColor: tones.base, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20, gap: 16 }]}>
      <View style={[row, { justifyContent: "space-between" }]}>
        <Text style={[kicker, { color: tones.muted }]}>{t("HOW MANY WORDS?")}</Text>
        <Label size={12} style={{ color: tones.muted }}>{t("{available} in this lesson", { available })}</Label>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("How many words")} style={[row, { gap: 6, padding: 5, borderRadius: 16, backgroundColor: color.paper, borderWidth: 1, borderColor: tones.line }]}>
        {limits.map((limit) => {
          const chosen = size === limit;
          return <Press key={limit} label={wordCount(limit)} selected={chosen} disabled={pending} onPress={() => onSize(limit)}
            style={[grow, { flexBasis: 0, minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: chosen ? color.gold : "transparent" }]}>
            <Text style={{ fontFamily: "ManropeBold", fontSize: 18, color: chosen ? color.goldInk : tones.muted, fontVariant: ["tabular-nums"] }}>{limit}</Text>
          </Press>;
        })}
      </View>
    </View>
    <Button title={tn(size, "Start with {count} word", "Start with {count} words")} icon="arrow" kind="gold" busy={pending} onPress={onStart} style={{ minHeight: 54, borderRadius: 16 }} />
  </View>;
}
export function LessonFlashcard({ word, title, index, total, direction, pending, previous, next }: {
  word: LessonCardWord; title: string; index: number; total: number; direction: number; pending?: boolean;
  previous?: () => void; next?: () => void;
}) {
  const color = usePalette();
  const tones = color.dark ? cardTones.dark : cardTones.light;
  const reduced = useReducedLessonMotion();
  const { width } = useWindowDimensions();
  const distance = Math.min(Math.max(width - 36, 300) * 0.8, 440);
  const drag = useAnimatedValue(0);
  const entering = useAnimatedValue(1);
  const leaving = useAnimatedValue(1);
  const lastWord = useRef(word);
  const offset = useRef(0);
  const [ghost, setGhost] = useState<{ word: LessonCardWord; offset: number; sign: number; distance: number }>();
  const [moving, setMoving] = useState(false);
  const running = useRef<Animated.CompositeAnimation | null>(null);

  useLayoutEffect(() => {
    if (lastWord.current.id === word.id) return;
    const old = lastWord.current;
    lastWord.current = word;
    const from = offset.current;
    offset.current = 0;
    drag.setValue(0);
    if (reduced) return;
    const sign = direction < 0 ? -1 : 1;
    setGhost({ word: old, offset: from, sign, distance });
    setMoving(true);
    entering.setValue(0); leaving.setValue(0);
    const animation = Animated.parallel([
      Animated.timing(entering, { toValue: 1, duration: 440, easing: cardEase, useNativeDriver: true }),
      Animated.timing(leaving, { toValue: 1, duration: 320, easing: cardEase, useNativeDriver: true }),
    ]);
    running.current?.stop();
    running.current = animation;
    animation.start(({ finished }) => { if (finished) { setGhost(undefined); setMoving(false); running.current = null; } });
  }, [word, direction, distance, reduced, drag, entering, leaving]);
  useEffect(() => () => running.current?.stop(), []);
  useLayoutEffect(() => {
    if (reduced) { running.current?.stop(); drag.setValue(0); entering.setValue(1); leaving.setValue(1); setMoving(false); setGhost(undefined); }
  }, [reduced, drag, entering, leaving]);

  const resetDrag = () => {
    offset.current = 0;
    if (!reduced) Animated.timing(drag, { toValue: 0, duration: 160, easing: cardEase, useNativeDriver: true }).start();
  };
  const canMove = !pending && !moving;
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => canMove && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4,
    onPanResponderMove: (_, { dx }) => {
      if (reduced) return;
      offset.current = Math.max(-260, Math.min(260, dx * (dx > 0 && !previous ? 0.15 : 0.85)));
      drag.setValue(offset.current);
    },
    onPanResponderRelease: (_, { dx, vx }) => {
      const action = dx < 0 ? next : previous;
      if (action && (Math.abs(dx) > 64 || (Math.abs(dx) > 22 && Math.abs(vx) > 0.55))) {
        action();
        if (!reduced) Animated.timing(drag, { toValue: 0, duration: 160, easing: cardEase, useNativeDriver: true }).start(({ finished }) => {
          if (finished) offset.current = 0;
        });
      } else resetDrag();
    },
    onPanResponderTerminate: resetDrag,
  });
  const sign = ghost?.sign ?? 1;
  const motion = ghost ? entering : 1;
  const slide = entering.interpolate({ inputRange: [0, 1], outputRange: [sign * distance, 0] });
  return <View style={{ flexGrow: 1, gap: 16 }}>
    <StudyHeader title={t("Your vocabulary")} detail={title} value={index + 1} total={total} />
    <View style={{ flexGrow: 1, overflow: "hidden", paddingBottom: 12 }}>
      {index + 2 < total && <View style={{ position: "absolute", left: 26, right: 26, bottom: 0, height: 40, borderRadius: 22,
        borderWidth: 1, borderColor: tones.line, backgroundColor: tones.deep }} />}
      {index + 1 < total && <View style={{ position: "absolute", left: 13, right: 13, bottom: 6, height: 40, borderRadius: 25,
        borderWidth: 1, borderColor: tones.line, backgroundColor: tones.stack }} />}
      <Animated.View {...pan.panHandlers} style={{ flexGrow: 1, opacity: motion, transform: [
        { translateX: ghost ? Animated.add(drag, slide) : drag },
        { rotate: ghost ? entering.interpolate({ inputRange: [0, 1], outputRange: [`${sign * 2}deg`, "0deg"] }) : drag.interpolate({ inputRange: [-260, 0, 260], outputRange: ["-2.6deg", "0deg", "2.6deg"] }) },
        { scale: ghost ? entering.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) : 1 },
      ] }}>
        <WordFace word={word}>
          {word.audioUrl && <FlashcardAudio key={word.id} url={word.audioUrl} paused={pending} />}
        </WordFace>
      </Animated.View>
      {ghost && <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 12, opacity: leaving.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [
          { translateX: leaving.interpolate({ inputRange: [0, 1], outputRange: [ghost.offset, -ghost.sign * ghost.distance] }) },
          { rotate: leaving.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${-ghost.sign * 3}deg`] }) },
        ] }}>
        <WordFace word={ghost.word}>
          <ListenButton disabled title={t("Listen")} onPress={() => {}} />
        </WordFace>
      </Animated.View>}
    </View>
    <View style={row}>
      <Button title={t("Previous")} icon="back" style={[grow, { minHeight: 52, borderRadius: 14 }]} disabled={!previous || !canMove} onPress={() => previous?.()} />
      <Button title={index === total - 1 ? t("Finish cards") : t("Next word")} kind="gold" icon="arrow"
        style={{ flex: 1.35, minHeight: 52, borderRadius: 14 }} busy={pending} disabled={!next || !canMove} onPress={() => next?.()} />
    </View>
    {total > 1 && <Label size={12} muted style={{ textAlign: "center" }}>{t("Swipe to change cards")}</Label>}
  </View>;
}

export function LessonMilestone({ title, detail, children, complete = false, words }: {
  complete?: boolean; title: string; detail: string; children: ReactNode; words?: LessonCardWord[];
}) {
  const color = usePalette();
  if (words?.length) return <PracticeReady title={title} detail={detail} words={words}>{children}</PracticeReady>;
  return <Card style={{ backgroundColor: color.tint, borderColor: color.tint, borderRadius: 22, padding: 20, gap: 16 }}>
    {complete ? <DoneMark /> : <Teacher size={64} />}
    <View style={{ gap: 5 }}>
      <Text accessibilityRole="header" style={{ fontFamily: "Merriweather", fontSize: 24, lineHeight: 33, letterSpacing: -0.5, color: color.ink }}>{title}</Text>
      <Label muted size={14}>{detail}</Label>
    </View>
    {children}
  </Card>;
}

/** Between flashcards and practice: where you are, the words you just met, and one clear next step. */
function PracticeReady({ title, detail, words, children }: { title: string; detail: string; words: LessonCardWord[]; children: ReactNode }) {
  const color = usePalette();
  const tones = color.dark ? cardTones.dark : cardTones.light;
  const limit = words.length > 7 ? 6 : words.length;
  return <View style={{ flexGrow: 1, gap: 22 }}>
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={{ fontFamily: "Merriweather", fontSize: 30, lineHeight: 40, letterSpacing: -0.8, color: color.ink }}>{title}</Text>
      <Label size={15} style={{ color: color.muted, lineHeight: 22 }}>{detail}</Label>
    </View>
    <LessonSteps current={1} />

    <View style={[shadow, { borderRadius: 24, borderWidth: 1, borderColor: tones.line, backgroundColor: tones.base, paddingHorizontal: 18, paddingVertical: 6 }]}>
      <View style={[row, { justifyContent: "space-between", paddingTop: 12, paddingBottom: 8 }]}>
        <Text style={{ fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.4, color: tones.muted }}>{t("YOUR WORDS")}</Text>
        <Label strong size={12} style={{ color: tones.muted }}>{words.length}</Label>
      </View>
      {words.slice(0, limit).map((word) => <View key={word.id} style={[row, { minHeight: 50, gap: 12, borderTopWidth: 1, borderColor: tones.line }]}>
        <WordText size={17} selectable={false} style={[grow, { color: tones.ink, fontFamily: ethiopic(word.word) ? "Ethiopic" : "Merriweather" }]}>{word.word}</WordText>
        <View style={{ alignItems: "flex-end", maxWidth: "55%" }}>
          <Label size={14} numberOfLines={1} style={{ color: tones.ink }}>{word.meaning}</Label>
          {!!word.amharic && <WordText size={12} regular selectable={false} style={{ color: tones.muted }}>{word.amharic}</WordText>}
        </View>
      </View>)}
      {words.length > limit && <View style={{ minHeight: 44, justifyContent: "center", borderTopWidth: 1, borderColor: tones.line }}>
        <Label size={13} style={{ color: tones.muted }}>{t("and {count} more", { count: words.length - limit })}</Label>
      </View>}
    </View>

    <View style={{ marginTop: "auto", gap: 4 }}>{children}</View>
  </View>;
}
export function StudyResults({ title, topic, coverage, correct, total, missed, children, detail, missedTitle, missedNote, showMissed = true }: {
  title: string; topic?: string; correct: number; total: number; missed: LessonCardWord[]; children: ReactNode;
  coverage?: { total: number; covered: number; pending: boolean };
  /** null hides the line. */
  detail?: string | null; missedTitle?: string; missedNote?: string | null; showMissed?: boolean;
}) {
  const color = usePalette();
  const tones = color.dark ? cardTones.dark : cardTones.light;
  const { width, fontScale } = useWindowDimensions();
  const accuracy = Math.round(correct / Math.max(total, 1) * 100);
  const ringSize = Math.min(width - 120, 150 * Math.min(fontScale, 1.4));
  const cheer = detail !== undefined ? detail : (accuracy >= 90 ? t("Excellent. These words are sticking.")
    : accuracy >= 70 ? t("Nicely done. A quick review will lock these in.")
    : accuracy >= 40 ? t("Good effort. Revisit a few words and they’ll come back.")
    : t("Every try teaches you something. Let’s revisit these together."));
  const kicker = { fontFamily: "ManropeBold", fontSize: 11, letterSpacing: 1.4, color: tones.muted } as const;
  const stats = [[t("Correct"), correct, color.success], [showMissed ? t("To revisit") : t("Fixed"), missed.length, missed.length ? color.gold : color.ink], [t("Questions"), total, color.ink]] as const;

  return <View style={{ flexGrow: 1, gap: 14 }}>
    <View style={[shadow, { borderRadius: 28, borderWidth: 1, borderColor: tones.line, backgroundColor: tones.base, overflow: "hidden" }]}>
      <View style={{ alignItems: "center", gap: 14, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 20, backgroundColor: tones.paper }}>
        <Text style={kicker}>{(topic ?? t("Your results")).toUpperCase()}</Text>
        <ProgressRing label={coverage ? t("First score") : t("Accuracy")} value={correct} total={total} size={ringSize} stroke={11} tint={color.gold}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: tones.ink, fontFamily: "Merriweather", fontSize: 38,
            maxWidth: "76%", letterSpacing: -1.2 }}>{accuracy}%</Text>
          <Label size={12} style={{ color: tones.muted }}>{coverage ? t("first score") : t("accuracy")}</Label>
        </ProgressRing>
        <View style={{ gap: 6, alignItems: "center" }}>
          <Text accessibilityRole="header" style={{ color: tones.ink, fontFamily: "Merriweather", fontSize: 26, lineHeight: 35,
            letterSpacing: -0.6, textAlign: "center" }}>{title}</Text>
          {cheer !== null && <Label size={14} style={{ textAlign: "center", color: tones.muted, maxWidth: 300 }}>{cheer}</Label>}
        </View>
      </View>
      <View style={[row, { borderTopWidth: 1, borderColor: tones.line }]}>
        {stats.map(([label, value, tint], index) => <View key={label} accessible accessibilityLabel={`${label}: ${value}`}
          style={[grow, { flexBasis: 0, alignItems: "center", paddingVertical: 14, gap: 1, borderColor: tones.line, borderLeftWidth: index ? 1 : 0 }]}>
          <Text style={{ fontFamily: "ManropeBold", fontSize: 22, lineHeight: 28, color: tint, fontVariant: ["tabular-nums"] }}>{value}</Text>
          <Label size={12} style={{ color: tones.muted }}>{label}</Label>
        </View>)}
      </View>
    </View>

    {coverage && <View style={{ gap: 8, paddingHorizontal: 6 }}>
      <View style={[row, { justifyContent: "space-between", flexWrap: "wrap" }]}>
        <Label strong size={14}>{t("Lesson progress")}</Label>
        <Label muted size={13}>{t("{covered} of {total} words", { covered: coverage.covered, total: coverage.total })}</Label>
      </View>
      <View accessibilityRole="progressbar" accessibilityLabel={t("Lesson progress")}
        accessibilityValue={{ min: 0, max: coverage.total, now: coverage.covered }}
        style={{ height: 7, borderRadius: 5, backgroundColor: tones.line }}>
        <View style={{ height: 7, borderRadius: 5, backgroundColor: color.success, width: `${100 * coverage.covered / Math.max(1, coverage.total)}%` }} />
      </View>
      {coverage.pending && <Label muted size={13}>{t("This session counts after you finish the retry.")}</Label>}
    </View>}

    {!showMissed ? null : missed.length ? <View style={{ gap: 10 }}>
      <View style={[row, { justifyContent: "space-between", paddingHorizontal: 4 }]}>
        <Text style={kicker}>{missedTitle ?? t("WORDS TO REVISIT")}</Text>
        {missedNote !== null && <Label size={12} style={{ color: tones.muted }}>{missedNote ?? t("They’ll come back in your reviews")}</Label>}
      </View>
      {missed.map((item) => <View key={item.id} style={[row, { gap: 12, padding: 14, borderRadius: 20, borderWidth: 1,
        borderColor: tones.line, backgroundColor: tones.base }]}>
        <View style={{ width: 4, alignSelf: "stretch", borderRadius: 2, backgroundColor: color.gold }} />
        <View style={[grow, { gap: 2 }]}>
          <WordText size={20} style={{ color: tones.ink, fontFamily: ethiopic(item.word) ? "Ethiopic" : "Merriweather" }}>{item.word}</WordText>
          <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
            <Label size={14} style={{ color: tones.ink }}>{item.meaning}</Label>
            <Label size={14} style={{ color: tones.muted }}>·</Label>
            <WordText size={15} regular style={{ color: tones.muted }}>{item.amharic ?? t("Translation unavailable")}</WordText>
          </View>
        </View>
        {item.audioUrl ? <View style={{ backgroundColor: tones.stack, borderRadius: 22 }}><Audio compact url={item.audioUrl} label={item.word} /></View> :
          <Label size={11} style={{ textAlign: "right", color: tones.muted }}>{t("No audio yet")}</Label>}
      </View>)}
    </View> : <View style={[row, { gap: 12, padding: 16, borderRadius: 20, backgroundColor: tones.stack }]}>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: color.gold }}>
        <Icon name="check" size={18} tint={color.goldInk} />
      </View>
      <View style={[grow, { gap: 2 }]}>
        <Label strong size={14} style={{ color: tones.ink }}>{t("Nothing to revisit")}</Label>
        <Label size={13} style={{ color: tones.muted }}>{t("You answered every question correctly.")}</Label>
      </View>
    </View>}

    <View style={{ marginTop: "auto", paddingTop: 6, gap: 10 }}>{children}</View>
  </View>;
}

export function ListeningCard({ audioUrl, language, role = "student", onRead, saving }: {
  audioUrl: string; language: LearningLanguage; role?: CharacterRole; onRead: () => void; saving?: boolean;
}) {
  const color = usePalette();
  const character = characterFor(language, role);
  const player = useAudioPlayer(audioUrl);
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState(false);
  useEffect(() => { if (saving) player.pause(); }, [saving, player]);

  const [speed, setSpeed] = useState(1);
  async function play(rate: number) {
    setError(false);
    try {
      player.pause();
      if (status.playing && speed === rate) return;
      setSpeed(rate);
      player.setPlaybackRate(rate, "medium");
      await player.seekTo(0);
      player.play();
    } catch { setError(true); }
  }

  const failed = error || /error|failed/i.test(status.playbackState);
  return <View style={[shadow, { flexDirection: "row", gap: 16, padding: 16, borderRadius: 22, borderWidth: 1,
    borderColor: color.dark ? cardTones.dark.line : cardTones.light.line, backgroundColor: color.dark ? cardTones.dark.base : cardTones.light.base }]}>
    <View style={{ width: 82, alignItems: "center", justifyContent: "center", gap: 6, paddingRight: 14, borderRightWidth: 1,
      borderColor: color.dark ? cardTones.dark.line : cardTones.light.line }}>
      <Character language={language} role={role} width={70} />
      <Label muted size={12}>{character.name}</Label>
    </View>
    <View style={[grow, { gap: 4, justifyContent: "center" }]}>
      <Label muted size={12}>{t("Listen with {name}", { name: character.name })}</Label>
      <Text accessibilityRole="header" style={{ fontFamily: "Merriweather", fontSize: 21, lineHeight: 29, letterSpacing: -0.4, color: color.ink }}>{t("What did you hear?")}</Text>
      <Label muted size={13}>{t("Listen, then choose its meaning.")}</Label>
      <View style={[row, { gap: 8, marginTop: 12, flexWrap: "wrap" }]}>
        {[1, 0.8].map((rate) => {
          const playing = status.playing && speed === rate;
          const main = rate === 1;
          const ink = main ? color.paper : color.ink;
          return <Press key={rate} label={playing ? t("Pause") : main ? t("Play word audio") : t("Play word audio slowly")} disabled={saving} onPress={() => void play(rate)}
            style={[row, { minHeight: 44, gap: 7, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1,
              borderColor: main ? color.ink : color.line, backgroundColor: main ? color.ink : color.panel }]}>
            <Icon name={playing ? "pause" : main ? "volume" : "play"} size={16} tint={ink} />
            <Label strong size={13} style={{ color: ink }}>{playing ? t("Pause") : main ? t("Play audio") : t("Slower")}</Label>
          </Press>;
        })}
      </View>
      {failed && <View accessibilityRole="alert"><Label size={12} style={{ color: color.error, marginTop: 6 }}>{t("Audio couldn’t play. Try again or read the question instead.")}</Label></View>}
      <Press label={t("Can’t listen right now? Read the question")} disabled={saving} onPress={onRead} style={{ alignSelf: "flex-start", minHeight: 36, justifyContent: "center", marginTop: 4 }}>
        <Label muted size={12} style={{ textDecorationLine: "underline" }}>{t("Can’t listen right now? Read the question")}</Label>
      </Press>
    </View>
  </View>;
}
