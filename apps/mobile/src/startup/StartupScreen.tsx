import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, ScrollView, StyleSheet, Text, View, useAnimatedValue } from "react-native";
import { useReducedLessonMotion } from "../shared/lesson-motion";
import { startupSlowMs, startupTimeoutMs, type StartupIssue } from "./startup-state";
import { Button, grow, Label, Press, row, Teacher, usePalette } from "../ui";
import { errorText, msg, t } from "../i18n/translate";

type StartupState = "loading" | "slow" | "configuration" | StartupIssue;
type StartupPhase = "opening" | "account" | "setup";

const startupCopy = {
  opening: { title: msg("Opening Fidel"), detail: msg("Getting your next page ready.") },
  account: { title: msg("Checking your account"), detail: msg("We’ll pick up where you left off.") },
  setup: { title: msg("Getting your plan ready"), detail: msg("We’re loading your language and preferences.") },
} satisfies Record<StartupPhase, { title: string; detail: string }>;

const stateCopy = {
  slow: { title: msg("Taking a little longer"), detail: msg("Fidel is still connecting. We’ll keep trying.") },
  offline: { title: msg("You’re offline"), detail: msg("Reconnect to Wi-Fi or mobile data, then try again.") },
  connection: { title: msg("Couldn’t connect"), detail: msg("Check your connection and try again.") },
  timeout: { title: msg("Fidel took too long"), detail: msg("Try again to finish opening the app.") },
  "session-expired": { title: msg("Sign in again"), detail: msg("Your session expired. Sign in to get back to your learning plan.") },
  error: { title: msg("Fidel couldn’t get ready"), detail: msg("Try again in a moment. Your saved progress is in your account.") },
  configuration: { title: msg("This build can’t sign in yet"), detail: msg("You can keep learning on the Fidel website.") },
} satisfies Record<Exclude<StartupState, "loading">, { title: string; detail: string }>;

// Matches the native splash (app.json): same background, same centred teacher mark, so launch feels continuous.
const markSize = 112;
const trackWidth = 128;
const barWidth = 44;
const settle = Easing.bezier(0.22, 1, 0.36, 1);
// Head and body centre ≈ 58% across the 216px artwork (measured from the layer alpha), not 50%.
const opticalShift = Math.round(markSize * 0.08);
const parts = {
  head: require("../../assets/ui/teacher-head.png"), body: require("../../assets/ui/teacher-body.png"),
  whisk: require("../../assets/ui/teacher-whisk.png"), book: require("../../assets/ui/teacher-book.png"),
};

/** The teacher mark arrives with a small bounce, then hops, waves the whisk and turns a page while Fidel loads. */
function LaunchMark({ fontsReady, reduced }: { fontsReady: boolean; reduced: boolean }) {
  const color = usePalette();
  const arrive = useAnimatedValue(reduced ? 1 : 0);
  const word = useAnimatedValue(reduced ? 1 : 0);
  const dot = useAnimatedValue(reduced ? 1 : 0);
  const beat = useAnimatedValue(0);

  useEffect(() => {
    if (reduced) { arrive.setValue(1); word.setValue(1); dot.setValue(1); beat.setValue(0); return; }
    const intro = Animated.sequence([
      // A short pause so the first launch isn't spent behind the system splash.
      Animated.delay(220),
      Animated.spring(arrive, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.timing(word, { toValue: 1, duration: 320, easing: settle, useNativeDriver: true }),
      // The dot falls in and bounces to rest like a ball.
      Animated.timing(dot, { toValue: 1, duration: 760, easing: Easing.bounce, useNativeDriver: true }),
    ]);
    const idle = Animated.loop(Animated.sequence([
      Animated.timing(beat, { toValue: 1, duration: 1250, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
      Animated.timing(beat, { toValue: 0, duration: 0, useNativeDriver: true, isInteraction: false }),
      Animated.delay(250),
    ]));
    intro.start(({ finished }) => { if (finished) idle.start(); });
    return () => { intro.stop(); idle.stop(); };
  }, [arrive, word, dot, beat, reduced]);

  const hop = beat.interpolate({ inputRange: [0, 0.18, 0.42, 0.62, 0.72, 1], outputRange: [0, 2, -12, 0, 1, 0] });
  const squash = beat.interpolate({ inputRange: [0, 0.18, 0.3, 0.62, 0.7, 0.8, 1], outputRange: [1, 0.94, 1.04, 1, 0.95, 1, 1] });
  // Flat style objects only: Animated does not unpack nested style arrays, so an interpolated rotate inside one reaches native unconverted.
  const layer = { ...styles.layer, tintColor: color.ink };
  return <View style={styles.launchCenter} importantForAccessibility="no-hide-descendants">
    {/* The seated figure's weight sits right of its image box (the whisk is thin on the left); shift it so the body centres over the word. */}
    <View style={{ width: markSize, height: markSize * 1.083, transform: [{ translateX: -opticalShift }] }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: arrive, transformOrigin: "50% 95%", transform: [
        { translateY: Animated.add(hop, arrive.interpolate({ inputRange: [0, 1], outputRange: [18, 0] })) },
        { scale: arrive.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) },
        { scaleY: squash },
      ] }]}>
        <Animated.Image source={parts.head} style={[layer, { transformOrigin: "65% 43%", transform: [{
          rotate: beat.interpolate({ inputRange: [0, 0.4, 0.62, 1], outputRange: ["0deg", "-4deg", "3deg", "0deg"] }),
        }] }]} />
        <Animated.Image source={parts.body} style={layer} />
        <Animated.Image source={parts.whisk} style={[layer, { transformOrigin: "19% 58%", transform: [{
          rotate: beat.interpolate({ inputRange: [0, 0.3, 0.5, 0.7, 0.86, 1], outputRange: ["0deg", "0deg", "-16deg", "9deg", "-3deg", "0deg"] }),
        }] }]} />
        <Animated.Image source={parts.book} style={[styles.layer, { transformOrigin: "71% 71%", transform: [{
          scaleX: beat.interpolate({ inputRange: [0, 0.55, 0.68, 0.8, 1], outputRange: [1, 1, 0.82, 1.04, 1] }),
        }] }]} />
      </Animated.View>
    </View>
    <Animated.View style={[styles.wordRow, { opacity: word,
      transform: [{ translateY: word.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
      {/* An invisible matching dot on the left keeps "Fidel" itself centred under the mark. */}
      <Text style={[styles.wordmark, { opacity: 0 }, fontsReady && styles.serif]}>.</Text>
      <Text style={[styles.wordmark, { color: color.ink }, fontsReady && styles.serif]}>Fidel</Text>
      <Animated.Text style={[styles.wordmark, { color: color.gold }, fontsReady && styles.serif, {
        opacity: dot.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] }),
        transform: [
          { translateY: Animated.add(
            dot.interpolate({ inputRange: [0, 1], outputRange: [-34, 0] }),
            // Then it hops each time the teacher lands, while loading continues.
            beat.interpolate({ inputRange: [0, 0.6, 0.72, 0.84, 0.9, 1], outputRange: [0, 0, -9, 0, -2, 0] }),
          ) },
        ] }]}>.</Animated.Text>
    </Animated.View>
  </View>;
}

export function StartupScreen({ phase = "opening", state = "loading", onRetry, actionLabel = t("Try again"),
  secondary, fontsReady = true, handleDeadline = false }: {
  phase?: StartupPhase;
  state?: StartupState;
  onRetry?: () => Promise<unknown>;
  actionLabel?: string;
  secondary?: ReactNode;
  fontsReady?: boolean;
  handleDeadline?: boolean;
}) {
  const color = usePalette();
  const reduced = useReducedLessonMotion();
  const motion = useAnimatedValue(0);
  const [elapsed, setElapsed] = useState<"initial" | "slow" | "timeout">("initial");
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string>();
  const retryInFlight = useRef(false);
  const visibleState = state !== "loading" || elapsed === "initial" ? state : elapsed;
  const waiting = visibleState === "loading" || visibleState === "slow";
  const copy = visibleState === "loading" ? startupCopy[phase] : stateCopy[visibleState];
  const title = t(copy.title);
  const detail = t(copy.detail);

  useEffect(() => {
    setElapsed("initial");
    setRetryError(undefined);
    if (state !== "loading") return;
    const slowly = setTimeout(() => setElapsed("slow"), startupSlowMs);
    const deadline = handleDeadline ? setTimeout(() => setElapsed("timeout"), startupTimeoutMs) : undefined;
    return () => { clearTimeout(slowly); clearTimeout(deadline); };
  }, [phase, state, handleDeadline]);

  useEffect(() => {
    motion.setValue(0);
    if (!waiting || reduced) return;
    const animation = Animated.loop(Animated.timing(motion, {
      toValue: 1, duration: 1400, easing: Easing.inOut(Easing.cubic), useNativeDriver: true, isInteraction: false,
    }));
    animation.start();
    return () => animation.stop();
  }, [motion, reduced, waiting]);

  async function retry() {
    if (!onRetry || retryInFlight.current) return;
    retryInFlight.current = true;
    setRetryError(undefined);
    setRetrying(true);
    try {
      await onRetry();
    } catch (error) {
      setRetryError(errorText(error, "Fidel couldn’t try again. Please wait a moment."));
    } finally {
      retryInFlight.current = false;
      setRetrying(false);
    }
  }

  if (waiting) {
    // Clean launch: only the mark, the wordmark and a quiet progress line. Words appear only if it is slow.
    return <View style={[styles.launch, { backgroundColor: color.frame }]}>
      <LaunchMark fontsReady={fontsReady} reduced={reduced} />
      <View style={styles.launchFoot} accessibilityLiveRegion="polite">
        <View accessibilityRole="progressbar" accessibilityLabel={title} style={[styles.track, { backgroundColor: color.line }]}>
          {reduced ? <View style={[styles.bar, { backgroundColor: color.gold, width: trackWidth }]} /> :
            <Animated.View style={[styles.bar, { backgroundColor: color.gold, transform: [{
              translateX: motion.interpolate({ inputRange: [0, 1], outputRange: [-barWidth, trackWidth] }),
            }] }]} />}
        </View>
        {visibleState === "slow" && <View style={styles.slow}>
          <Text style={[styles.slowTitle, { color: color.ink }, fontsReady && styles.sansBold]}>{title}</Text>
          <Text style={[styles.detail, { color: color.muted }, fontsReady && styles.sans]}>{detail}</Text>
        </View>}
      </View>
    </View>;
  }

  return <ScrollView style={{ backgroundColor: color.frame }} contentContainerStyle={styles.scroll}>
    <View style={styles.center}>
      <Teacher size={64} />
      <View style={styles.copy} accessibilityLiveRegion="assertive" accessibilityRole="alert">
        <Text accessibilityRole="header" style={[styles.title, { color: color.ink }, fontsReady && styles.serif]}>{title}</Text>
        <Text style={[styles.detail, { color: color.muted }, fontsReady && styles.sans]}>{detail}</Text>
      </View>
      <View style={styles.actions}>
        {onRetry && <Button primary title={actionLabel} onPress={() => void retry()} busy={retrying} />}
        {retryError && <Text accessibilityRole="alert" style={[styles.detail, styles.retryError, { color: color.error }]}>{retryError}</Text>}
        {secondary}
      </View>
    </View>
  </ScrollView>;
}

const examples = [["loading", "Loading"], ["slow", "Slow connection"], ["offline", "Offline"], ["error", "Error"], ["session-expired", "Session expired"]] as const;

export function StartupPreview({ onExit }: { onExit: () => void }) {
  const color = usePalette();
  const [state, setState] = useState<StartupState>("loading");
  return <View style={[grow, { backgroundColor: color.paper }]}>
    <StartupScreen state={state} phase="setup" onRetry={async () => setState("loading")}
      actionLabel={state === "session-expired" ? t("Sign in again") : t("Try again")} />
    <View style={[styles.preview, { backgroundColor: color.frame, borderColor: color.line }]}>
      <View style={row}><Label size={12} muted style={grow}>Launch preview</Label>
        <Button title="Close preview" kind="quiet" onPress={onExit} /></View>
      <View style={[row, styles.previewChoices]}>
        {examples.map(([value, label]) => <Press key={value} selected={state === value} label={label} onPress={() => setState(value)}
          style={[styles.previewChoice, { borderColor: state === value ? color.ink : color.line, backgroundColor: color.panel }]}>
          <Label size={12} strong={state === value}>{label}</Label>
        </Press>)}
      </View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  launch: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  launchCenter: { alignItems: "center", gap: 14 },
  wordmark: { fontSize: 30, letterSpacing: -0.8, fontWeight: "700" },
  wordRow: { flexDirection: "row", alignItems: "baseline" },
  layer: { ...StyleSheet.absoluteFill, width: "100%", height: "100%", resizeMode: "contain" },  launchFoot: { position: "absolute", left: 24, right: 24, bottom: 56, alignItems: "center", gap: 16 },
  track: { width: trackWidth, height: 3, borderRadius: 2, overflow: "hidden" },
  bar: { width: barWidth, height: 3, borderRadius: 2 },
  slow: { maxWidth: 300, gap: 4 },
  slowTitle: { fontSize: 15, lineHeight: 21, fontWeight: "700", textAlign: "center" },
  scroll: { flexGrow: 1, width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 22, paddingTop: 16, paddingBottom: 26 },
  serif: { fontFamily: "Merriweather", fontWeight: "normal" },
  sans: { fontFamily: "Manrope" },
  sansBold: { fontFamily: "ManropeBold", fontWeight: "normal" },
  center: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingVertical: 22, gap: 20 },
  copy: { maxWidth: 340, gap: 7 },
  title: { fontSize: 26, lineHeight: 34, fontWeight: "700", textAlign: "center" },
  detail: { fontSize: 15, lineHeight: 22, textAlign: "center" },
  actions: { width: "100%", maxWidth: 284, gap: 9 },
  retryError: { fontSize: 13, lineHeight: 18 },
  preview: { paddingHorizontal: 14, paddingBottom: 9, borderTopWidth: 1 },
  previewChoices: { flexWrap: "wrap", gap: 6 },
  previewChoice: { borderWidth: 1, borderRadius: 10, minHeight: 44, justifyContent: "center", paddingHorizontal: 9 },
});
