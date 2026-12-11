import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Animated, Easing, PanResponder, Text, View, useAnimatedValue, useWindowDimensions } from "react-native";
import { characterFor } from "@/lib/character-cast";
import type { LearningLanguage } from "@/lib/languages";
import { Character } from "./Character";
import { useReducedLessonMotion } from "./lesson-motion";
import { Button, Card, grow, Heading, Icon, Label, Press, Progress, row, usePalette, WordText } from "./ui";

export type LessonCardWord = {
  id: string; word: string; meaning: string; amharic: string | null;
  transliteration?: string | null; example?: string | null; audioUrl?: string | null;
};

const cardEase = Easing.bezier(0.22, 1, 0.36, 1);
const faceStyle = { minHeight: 380, justifyContent: "center", paddingHorizontal: 20, paddingVertical: 28, gap: 22, borderRadius: 24 } as const;
const ethiopic = (text: string) => /[ሀ-፿]/.test(text);

/** A quiet gold check used when a session or lesson is saved, in place of the brand logo. */
export function DoneMark() {
  const color = usePalette();
  return <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: color.gold, alignItems: "center", justifyContent: "center" }}>
    <Icon name="check" size={28} tint={color.goldInk} />
  </View>;
}

function WordFace({ word }: { word: LessonCardWord }) {
  return <>
    <View style={{ gap: 6, alignItems: "center" }}>
      <WordText size={36} selectable={false} style={{ textAlign: "center", letterSpacing: -0.6, fontFamily: ethiopic(word.word) ? "Ethiopic" : "Merriweather" }}>{word.word}</WordText>
      {!!word.transliteration && <Label muted size={16} style={{ textAlign: "center" }}>{word.transliteration}</Label>}
    </View>
    <Meanings {...word} order="flashcard" />
    {!!word.example && <Label muted size={14} style={{ textAlign: "center" }}>{word.example}</Label>}
  </>;
}

function FlashcardAudio({ url, paused }: { url: string; paused?: boolean }) {
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState(false);
  useEffect(() => { if (paused) player.pause(); }, [paused, player]);
  const title = status.playing ? "Pause" : status.currentTime > 0 && !status.didJustFinish && status.currentTime < status.duration ? "Resume" : "Listen";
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
    {(error || /failed|error/i.test(status.playbackState)) && <View accessibilityRole="alert"><Label size={13}>Audio couldn’t play. Try again.</Label></View>}
  </View>;
}

function ListenButton({ title, playing, disabled, onPress }: { title: string; playing?: boolean; disabled?: boolean; onPress: () => void }) {
  const color = usePalette();
  return <Press label={title} disabled={disabled} onPress={onPress} style={{ alignItems: "center", gap: 5 }}>
    <View style={{ width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center",
      backgroundColor: playing ? color.gold : color.tint, borderWidth: 1, borderColor: playing ? color.gold : color.line }}>
      <Icon name={playing ? "pause" : "volume"} size={24} tint={playing ? color.goldInk : disabled ? color.muted : color.ink} />
    </View>
    <Label size={12} muted>{title}</Label>
  </Press>;
}

export function Meanings({ meaning, amharic, order = "practice" }: { meaning: string; amharic: string | null; order?: "flashcard" | "practice" }) {
  const color = usePalette();
  const values = [["English", meaning], ["Amharic", amharic ?? "Translation unavailable"]] as const;
  return <View style={{ flexDirection: "row", gap: 16, alignItems: "flex-start" }}>
    {(order === "flashcard" ? [...values].reverse() : values).map(([label, value], index) =>
      <View key={label} style={[grow, index === 1 && { borderLeftWidth: 1, borderColor: color.line, paddingLeft: 16 }]}>
        <Label muted size={12} style={{ marginBottom: 6 }}>{label}</Label><WordText size={order === "flashcard" ? 18 : 20} regular>{value}</WordText>
      </View>)}
  </View>;
}

export function LessonExit({ label, title, back, disabled }: { label: string; title: string; back: () => void; disabled?: boolean }) {
  return <View style={[row, { justifyContent: "space-between", gap: 16 }]}>
    <Button title={label} icon="back" kind="quiet" disabled={disabled} style={{ paddingHorizontal: 0 }} onPress={back} />
    <Label size={13} muted style={{ textAlign: "right", flexShrink: 1 }}>{title}</Label>
  </View>;
}

export function LessonSetup({ title, available, size, onSize, onStart, pending }: {
  title: string; available: number; size: number; onSize: (size: number) => void; onStart: () => void; pending?: boolean;
}) {
  const color = usePalette();
  const limits = [...new Set([5, 10, 15, 20, Math.min(available, 20)])].filter((limit) => limit <= available).sort((a, b) => a - b);
  return <Card style={{ backgroundColor: color.tint, borderColor: color.tint, borderRadius: 22, padding: 20, gap: 18 }}>
    <View style={{ gap: 4 }}>
      <Label size={11} strong muted style={{ letterSpacing: 1.3 }}>NEW WORDS</Label>
      <Text accessibilityRole="header" style={{ fontFamily: "Merriweather", fontSize: 26, lineHeight: 35, letterSpacing: -0.6, color: color.ink }}>{title}</Text>
      <Label muted size={14}>Meet the words, hear how they sound, then put your memory to work.</Label>
    </View>
    <View style={{ gap: 8 }}><Heading>Words in this session</Heading>
      <Label muted size={13}>{available} {available === 1 ? "word" : "words"} available</Label>
      <View style={[row, { flexWrap: "wrap", gap: 8 }]}>
        {limits.map((limit) => <Press key={limit} label={`${limit} ${limit === 1 ? "word" : "words"}`} selected={size === limit} disabled={pending}
          onPress={() => onSize(limit)} style={{ flexGrow: 1, minWidth: 60, minHeight: 64, backgroundColor: color.panel, borderRadius: 16,
            borderWidth: size === limit ? 2 : 1, borderColor: size === limit ? color.gold : color.line, alignItems: "center", justifyContent: "center" }}>
          <Label size={22} strong={size === limit}>{limit}</Label><Label muted size={11}>{limit === 1 ? "word" : "words"}</Label>
        </Press>)}
      </View>
    </View>
    <Button title="Start learning" kind="gold" busy={pending} onPress={onStart} style={{ minHeight: 52, borderRadius: 14 }} />
  </Card>;
}

export function LessonFlashcard({ word, title, index, total, direction, pending, previous, next, back }: {
  word: LessonCardWord; title: string; index: number; total: number; direction: number; pending?: boolean;
  previous?: () => void; next?: () => void; back: () => void;
}) {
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
  return <View style={{ gap: 16 }}>
    <LessonExit label="Exit session" title={title} back={back} disabled={pending} />
    <View style={[row, { justifyContent: "space-between" }]}>
      <Label muted size={11} strong style={{ letterSpacing: 1.3 }}>NEW WORD</Label>
      <Label strong size={12} style={{ fontVariant: ["tabular-nums"] }}>{index + 1} of {total}</Label>
    </View>
    <Progress label="Flashcard progress" value={index + 1} total={total} />
    <View style={{ overflow: "hidden", paddingVertical: 12 }}>
      <Animated.View {...pan.panHandlers} style={{ opacity: motion, transform: [
        { translateX: ghost ? Animated.add(drag, slide) : drag },
        { rotate: ghost ? entering.interpolate({ inputRange: [0, 1], outputRange: [`${sign * 2}deg`, "0deg"] }) : drag.interpolate({ inputRange: [-260, 0, 260], outputRange: ["-2.6deg", "0deg", "2.6deg"] }) },
        { scale: ghost ? entering.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) : 1 },
      ] }}>
        <Card style={faceStyle}>
          <WordFace word={word} />
          <View style={{ alignSelf: "center" }}>{word.audioUrl ? <FlashcardAudio key={word.id} url={word.audioUrl} paused={pending} /> :
            <ListenButton title="No recording yet" disabled onPress={() => {}} />}</View>
        </Card>
      </Animated.View>
      {ghost && <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{ position: "absolute", top: 12, left: 0, right: 0, opacity: leaving.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [
          { translateX: leaving.interpolate({ inputRange: [0, 1], outputRange: [ghost.offset, -ghost.sign * ghost.distance] }) },
          { rotate: leaving.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${-ghost.sign * 3}deg`] }) },
        ] }}>
        <Card style={faceStyle}><WordFace word={ghost.word} /><View style={{ alignSelf: "center" }}>
          <ListenButton title={ghost.word.audioUrl ? "Listen" : "No recording yet"} onPress={() => {}} />
        </View></Card>
      </Animated.View>}
    </View>
    <View style={row}>
      <Button title="Previous" icon="back" style={[grow, { minHeight: 52, borderRadius: 14 }]} disabled={!previous || !canMove} onPress={() => previous?.()} />
      <Button title={index === total - 1 ? "Finish cards" : "Next word"} kind="gold" icon="arrow"
        style={{ flex: 1.35, minHeight: 52, borderRadius: 14 }} busy={pending} disabled={!next || !canMove} onPress={() => next?.()} />
    </View>
    <Label size={12} muted style={{ textAlign: "center" }}>Swipe a card, or use Previous and Next.</Label>
  </View>;
}

export function LessonMilestone({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  const color = usePalette();
  return <Card style={{ backgroundColor: color.tint, borderColor: color.tint, borderRadius: 22, padding: 20, gap: 16 }}>
    <DoneMark />
    <View style={{ gap: 4 }}>
      <Text accessibilityRole="header" style={{ fontFamily: "Merriweather", fontSize: 25, lineHeight: 34, letterSpacing: -0.5, color: color.ink }}>{title}</Text>
      <Label muted size={14}>{detail}</Label>
    </View>
    {children}
  </Card>;
}

export function ListeningCard({ audioUrl, language, onRead, saving }: {
  audioUrl: string; language: LearningLanguage; onRead: () => void; saving?: boolean;
}) {
  const color = usePalette();
  const character = characterFor(language, "student");
  const player = useAudioPlayer(audioUrl);
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState(false);
  useEffect(() => { if (saving) player.pause(); }, [saving, player]);

  async function play(rate: number) {
    setError(false);
    try {
      player.pause();
      player.setPlaybackRate(rate, "medium");
      await player.seekTo(0);
      player.play();
    } catch { setError(true); }
  }

  const failed = error || /error|failed/i.test(status.playbackState);
  return <Card style={{ backgroundColor: color.tint, borderColor: color.tint, padding: 14, borderRadius: 20 }}>
    <View style={[row, { alignItems: "stretch", gap: 14 }]}>
      <View style={{ width: 80, alignItems: "center", justifyContent: "center", borderRightWidth: 1, borderColor: color.line, paddingRight: 10, gap: 6 }}>
        <Character language={language} width={62} /><Label muted size={11}>{character.name}</Label>
      </View>
      <View style={[grow, { gap: 7 }]}>
        <Label size={12} muted>Listen with {character.name}</Label>
        <Heading>What did you hear?</Heading>
        <Label size={13} muted>Listen, then choose its meaning.</Label>
        <View style={[row, { flexWrap: "wrap", marginTop: 7, gap: 8 }]}>
          <Button title="Play audio" primary icon="volume" iconBefore disabled={saving} onPress={() => void play(1)} style={{ minHeight: 42, paddingHorizontal: 10, borderRadius: 7 }} />
          <Button title="Slower" icon="volume" iconBefore disabled={saving} onPress={() => void play(0.8)} style={{ minHeight: 42, paddingHorizontal: 10, borderRadius: 7 }} />
        </View>
        {failed && <View accessibilityRole="alert"><Label size={13} style={{ color: color.error }}>Audio couldn’t play. You can try again or read the question instead.</Label></View>}
        <Press label="Can’t listen right now? Read the question" onPress={onRead} disabled={saving} style={{ minHeight: 44, justifyContent: "center" }}>
          <Label muted size={12} style={{ textDecorationLine: "underline" }}>Can’t listen right now? Read the question</Label>
        </Press>
      </View>
    </View>
  </Card>;
}

