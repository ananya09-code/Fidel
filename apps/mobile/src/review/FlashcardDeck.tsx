import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import * as SecureStore from "expo-secure-store";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, useAnimatedValue, useWindowDimensions, View } from "react-native";
import type { DeckWord } from "@/lib/api/reviews";
import { deckReducer, initialDeckState, readHideMeaning, writeHideMeaning } from "@/lib/deck-state";
import { cardTones, ethiopic, shadow } from "../lesson/LessonViews";
import { useReducedLessonMotion } from "../shared/lesson-motion";
import { Button, Icon, IconButton, Label, Loading, Press, Problem, row, usePalette, WordText } from "../ui";
import { t } from "../i18n/translate";

const ease = Easing.bezier(0.22, 1, 0.36, 1);
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

type Props = {
  words: DeckWord[];
  /** Every card in the deck, including ones still on their way. */
  total: number;
  loadingMore?: boolean;
  loadError?: unknown;
  retryLoad?: () => void;
  goLearn: () => void;
};

/** The learner's words as a stack of cards: swipe to move, tap to turn one over when meanings are hidden. */
export function FlashcardDeck({ words, total, loadingMore, loadError, retryLoad, goLearn }: Props) {
  const color = usePalette();
  const reduced = useReducedLessonMotion();
  const { fontScale } = useWindowDimensions();
  const [state, dispatch] = useReducer(deckReducer, words, (first) => deckReducer(initialDeckState, { type: "sync", ids: first.map(({ id }) => id) }));
  const [hideMeaning, setHideMeaning] = useState(() => readHideMeaning(SecureStore));
  const [shuffling, setShuffling] = useState(false);
  const [playingId, setPlayingId] = useState<string>();
  const [audioFailed, setAudioFailed] = useState(false);
  const riffle = useAnimatedValue(0);
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);

  const byId = useMemo(() => new Map(words.map((word) => [word.id, word])), [words]);
  useEffect(() => { dispatch({ type: "sync", ids: words.map(({ id }) => id) }); }, [words]);
  useEffect(() => () => riffle.stopAnimation(), [riffle]);

  const count = state.order.length;
  const finished = state.index >= count;
  const current = finished ? undefined : byId.get(state.order[state.index]);
  const playing = !!current && playingId === current.id && status.playing;
  const audioError = audioFailed || (!!playingId && /failed|error/i.test(status.playbackState));

  function stopAudio() {
    setAudioFailed(false);
    if (!playingId) return;
    setPlayingId(undefined);
    try { player.pause(); } catch { /* The next word can still be played. */ }
  }

  function listen() {
    if (!current?.audio_url) return;
    if (playing) { stopAudio(); return; }
    setAudioFailed(false);
    try {
      player.replace(current.audio_url);
      player.play();
      setPlayingId(current.id);
    } catch {
      setPlayingId(undefined);
      setAudioFailed(true);
    }
  }

  function move(type: "next" | "previous") {
    if (shuffling) return;
    stopAudio();
    dispatch({ type });
  }

  function shuffle() {
    if (count < 2 || shuffling) return;
    stopAudio();
    if (reduced || finished) { dispatch({ type: "shuffle", seed: newSeed() }); return; }
    // The cards part and meet twice. The new order is dealt while they are together.
    setShuffling(true);
    riffle.setValue(0);
    const pass = (toValue: number) => Animated.timing(riffle, { toValue, duration: 340, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    pass(0.5).start(({ finished: met }) => {
      if (!met) return;
      dispatch({ type: "shuffle", seed: newSeed() });
      pass(1).start(() => setShuffling(false));
    });
  }

  function toggleMeaning() {
    const next = !hideMeaning;
    setHideMeaning(next);
    writeHideMeaning(SecureStore, next);
    if (state.revealed) dispatch({ type: "flip" });
  }

  if (!count) return <View style={styles.message}>
    <Text accessibilityRole="header" style={[styles.title, { color: color.ink }]}>{t("No flashcards yet")}</Text>
    <Label muted style={styles.centered}>{t("Every word you get right becomes a card here.")}</Label>
    <Button title={t("Start a lesson")} kind="gold" icon="arrow" onPress={goLearn} style={styles.action} />
  </View>;

  // The card just left, the one on top, and the two showing underneath, drawn from the back.
  const shown = [2, 1, 0, -1].flatMap((position) => {
    const word = byId.get(state.order[state.index + position]);
    return word ? [{ word, position }] : [];
  });
  const missing = finished && (loadingMore || !!loadError);

  return <View style={styles.deck}>
    <View style={[row, styles.toolbar]}>
      <View accessibilityLiveRegion="polite" style={{ flex: 1 }}>
        <Label strong muted size={14} style={styles.numeric}>{finished ? "" : t("{value} of {total}", { value: state.index + 1, total: Math.max(total, count) })}</Label>
      </View>
      {!finished && <Press checked={hideMeaning} label={t("Hide meaning")} onPress={toggleMeaning} style={[row, styles.switch]}>
        <Label size={14} strong muted={!hideMeaning}>{t("Hide meaning")}</Label>
        <View style={[styles.track, { backgroundColor: hideMeaning ? (color.dark ? "#3f8f62" : "#275f43") : color.line }]}>
          <View style={[styles.thumb, hideMeaning && { transform: [{ translateX: 16 }] }]} />
        </View>
      </Press>}
    </View>

    <View style={[styles.stack, { minHeight: 300 * Math.min(Math.max(fontScale, 1), 1.6) }]}>
      {finished && <View style={[StyleSheet.absoluteFill, styles.message]}>
        {missing ? loadError ? <View style={{ alignSelf: "stretch" }}><Problem error={loadError} retry={retryLoad} /></View> : <Loading label={t("Loading more cards")} /> : <>
          <Text accessibilityRole="header" style={[styles.title, { color: color.ink }]}>{t("That’s every card")}</Text>
          {count > 1 && <Button title={t("Shuffle and go again")} kind="gold" onPress={shuffle} style={styles.action} />}
          <Button title={t("Start over")} kind="quiet" onPress={() => dispatch({ type: "restart" })} />
        </>}
      </View>}
      {shown.map(({ word, position }) => <DeckCard key={`${state.shuffleCount}-${word.id}`} word={word} position={position}
        hidden={hideMeaning} revealed={position === 0 && state.revealed} reduced={reduced} riffle={riffle}
        flip={() => { if (!shuffling) dispatch({ type: "flip" }); }} next={() => move("next")} previous={state.index > 0 ? () => move("previous") : undefined} />)}
    </View>

    {!finished && <>
      {audioError && <View accessibilityRole="alert"><Label muted size={13} style={styles.centered}>{t("Audio couldn’t play. Try again.")}</Label></View>}
      <View style={styles.controls}>
        <IconButton name="shuffle" label={t("Shuffle")} tint={color.muted} disabled={count < 2 || shuffling} onPress={shuffle} />
        <View style={[row, { gap: 14 }]}>
          <Press label={t("Previous")} disabled={state.index === 0} onPress={() => move("previous")} style={[styles.round, { borderColor: color.line, backgroundColor: color.panel }]}>
            <Icon name="back" size={20} />
          </Press>
          <Press label={playing ? t("Pause {text}", { text: current?.text ?? "" }) : current?.audio_url ? t("Listen to {text}", { text: current.text }) : t("No recording yet")}
            disabled={!current?.audio_url} onPress={listen} style={[styles.round, styles.listen, { backgroundColor: color.gold }]}>
            <Icon name={playing ? "pause" : "volume"} size={24} tint={color.goldInk} />
          </Press>
          <Press label={t("Next word")} onPress={() => move("next")} style={[styles.round, { borderColor: color.line, backgroundColor: color.panel }]}>
            <Icon name="arrow" size={20} />
          </Press>
        </View>
        <View style={{ width: 44 }} />
      </View>
    </>}
  </View>;
}

/**
 * One card. Its place in the stack is a single animated number: -1 has been thrown to the left, 0 is on top,
 * 1 and 2 wait underneath. Moving through the deck only changes that number, so quick taps and swipes never wait.
 */
function DeckCard({ word, position, hidden, revealed, reduced, riffle, flip, next, previous }: {
  word: DeckWord; position: number; hidden: boolean; revealed: boolean; reduced: boolean; riffle: Animated.Value;
  flip: () => void; next: () => void; previous?: () => void;
}) {
  const color = usePalette();
  const tones = color.dark ? cardTones.dark : cardTones.light;
  const { width } = useWindowDimensions();
  const away = Math.min(width, 560) * 1.2;
  const spread = Math.min(width, 560) * (position === 0 ? -0.3 : position === 1 ? 0.3 : 0);
  // A card joining the stack starts one step further back; one coming back from the left starts there.
  const place = useAnimatedValue(position < 0 || reduced ? position : position + 1);
  const turn = useAnimatedValue(0);
  const drag = useAnimatedValue(0);
  const top = position === 0;

  useEffect(() => {
    if (reduced) { place.setValue(position); drag.setValue(0); return; }
    const settle = { duration: 420, easing: ease, useNativeDriver: true };
    const motion = Animated.parallel([Animated.timing(place, { toValue: position, ...settle }), Animated.timing(drag, { toValue: 0, ...settle })]);
    motion.start();
    return () => motion.stop();
  }, [position, reduced, place, drag]);

  useEffect(() => {
    if (reduced) { turn.setValue(revealed ? 1 : 0); return; }
    // A card that was moved on while showing its meaning turns back once it is out of sight.
    const motion = top ? Animated.timing(turn, { toValue: revealed ? 1 : 0, duration: 380, easing: Easing.inOut(Easing.cubic), useNativeDriver: true })
      : Animated.timing(turn, { toValue: 0, duration: 0, delay: 420, useNativeDriver: true });
    motion.start();
    return () => motion.stop();
  }, [revealed, top, reduced, turn]);

  // The responder lives as long as the card, so it reads the current moves from here.
  const live = useRef({ top, reduced, next, previous });
  live.current = { top, reduced, next, previous };
  // Letting go after a swipe must not also count as a tap.
  const swiped = useRef(false);
  const pan = useMemo(() => {
    const back = () => { Animated.spring(drag, { toValue: 0, damping: 20, stiffness: 220, mass: 0.8, useNativeDriver: true }).start(); };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => { swiped.current = false; return false; },
      onPanResponderGrant: () => { swiped.current = true; },
      onMoveShouldSetPanResponder: (_, { dx, dy }) => live.current.top && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, { dx }) => { if (!live.current.reduced) drag.setValue(dx > 0 && !live.current.previous ? dx * 0.15 : dx); },
      onPanResponderRelease: (_, { dx, vx }) => {
        const go = dx < 0 ? live.current.next : live.current.previous;
        if (go && (Math.abs(dx) > 72 || (Math.abs(dx) > 22 && Math.abs(vx) > 0.5))) go();
        else back();
      },
      onPanResponderTerminate: back,
    });
  }, [drag]);

  const surface = [shadow, styles.face, { backgroundColor: tones.paper, borderColor: tones.line }];
  const face = (from: number) => ({
    opacity: turn.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: from ? [0, 0, 1, 1] : [1, 1, 0, 0] }),
    transform: [{ perspective: 1200 }, { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: from ? ["-180deg", "0deg"] : ["0deg", "180deg"] }) }],
  });
  const size = word.text.length > 22 ? 30 : word.text.length > 10 ? 38 : 50;
  const wordFont = { fontFamily: ethiopic(word.text) ? "Ethiopic" : "Merriweather" };
  const translation = word.amharic && word.amharic !== word.text ? word.amharic : undefined;
  // Cards underneath stay blank until they rise, so the next word never shows early.
  const rising = { opacity: place.interpolate({ inputRange: [0, 1], outputRange: [1, 0], extrapolate: "clamp" }) };
  const title = <Animated.View style={rising}><WordText size={size} selectable={false} style={[styles.centered, wordFont, { color: tones.ink, letterSpacing: -0.8, lineHeight: Math.round(size * 1.35) }]}>{word.text}</WordText></Animated.View>;
  const meanings = <Animated.View style={[rising, { gap: 6 }]}>
    <Label size={hidden ? 30 : 24} style={[styles.centered, { color: tones.ink }]}>{word.meaning}</Label>
    {translation && <WordText size={hidden ? 24 : 20} regular selectable={false} style={[styles.centered, { color: tones.muted }]}>{translation}</WordText>}
  </Animated.View>;

  return <Animated.View {...pan.panHandlers} pointerEvents={top ? "auto" : "none"}
    accessibilityElementsHidden={!top} importantForAccessibility={top ? "auto" : "no-hide-descendants"} aria-hidden={!top}
    style={[styles.card, {
      opacity: place.interpolate({ inputRange: [-1, 0, 2, 3], outputRange: [reduced ? 0 : 1, 1, 1, 0] }),
      transform: [
        { translateX: Animated.add(drag, Animated.add(
          place.interpolate({ inputRange: [-1, 0], outputRange: [-away, 0], extrapolateRight: "clamp" }),
          riffle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, spread, 0, spread * 0.65, 0] }),
        )) },
        { translateY: place.interpolate({ inputRange: [0, 1, 2, 3], outputRange: [0, 13, 26, 36], extrapolateLeft: "clamp" }) },
        { scale: place.interpolate({ inputRange: [0, 1, 2, 3], outputRange: [1, 0.95, 0.9, 0.86], extrapolateLeft: "clamp" }) },
        { rotate: Animated.add(place.interpolate({ inputRange: [-1, 0], outputRange: [-12, 0], extrapolateRight: "clamp" }), Animated.divide(drag, 40))
          .interpolate({ inputRange: [-90, 90], outputRange: ["-90deg", "90deg"] }) },
      ],
    }]}>
    {hidden ? <Pressable accessibilityRole="button" onPress={() => { if (top && !swiped.current) flip(); }} style={{ flex: 1 }}
      accessibilityLabel={revealed ? [word.text, word.meaning, translation].filter(Boolean).join(", ") : t("{text}. Reveal meaning", { text: word.text })}>
      <Animated.View style={[surface, face(0)]}>{title}</Animated.View>
      <Animated.View style={[surface, face(1)]}>{meanings}</Animated.View>
    </Pressable> : <View style={surface}>{title}{meanings}</View>}
  </Animated.View>;
}

const styles = StyleSheet.create({
  deck: { flexGrow: 1, width: "100%", maxWidth: 480, alignSelf: "center", gap: 14 },
  toolbar: { minHeight: 44 },
  numeric: { fontVariant: ["tabular-nums"] },
  switch: { minHeight: 44, gap: 9 },
  track: { width: 40, height: 24, borderRadius: 12, padding: 3 },
  thumb: { width: 18, height: 18, borderRadius: 9, backgroundColor: "#ffffff" },
  stack: { flexGrow: 1, maxHeight: 620 },
  card: { position: "absolute", top: 0, left: 0, right: 0, bottom: 40, transformOrigin: "50% 100%" },
  face: { ...StyleSheet.absoluteFill, borderRadius: 28, borderWidth: 1, paddingHorizontal: 24, paddingVertical: 28, alignItems: "center", justifyContent: "center", gap: 22 },
  controls: { ...row, justifyContent: "space-between" },
  round: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  listen: { width: 68, height: 68, borderRadius: 34, borderWidth: 0 },
  message: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 20 },
  title: { fontFamily: "Merriweather", fontSize: 24, lineHeight: 33, letterSpacing: -0.5, textAlign: "center" },
  centered: { textAlign: "center" },
  action: { minHeight: 52, borderRadius: 14, paddingHorizontal: 22, marginTop: 8 },
});
