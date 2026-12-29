import { useQuery } from "@tanstack/react-query";
import { createAudioPlayer } from "expo-audio";
import { useEffect, useRef } from "react";
import { Linking } from "react-native";
import { getDashboard } from "@/lib/api/dashboard";
import { getDailyWord } from "@/lib/api/words";
import type { LearningLanguage } from "@/lib/languages";
import type { ApiToken } from "../api";
import { widgetsSupported } from "./widgets-supported";
import { buildSnapshot, parseWidgetLink, sameSnapshot, widgetWord, type WidgetAppearance, type WidgetTarget } from "./widget-snapshot";
import { clearSnapshot, readSnapshot, saveSnapshot } from "./widget-store";

type Runtime = typeof import("./widget-runtime");
const runtime = (): Runtime | null => (widgetsSupported ? require("./widget-runtime") : null);

function redraw() {
  void runtime()?.redrawWidgets().catch(() => undefined);
}

/** Signing out (or a lost session) leaves the widget asking the learner to sign in. */
export function clearWidgets() {
  if (!widgetsSupported) return;
  clearSnapshot();
  redraw();
}

/**
 * Keeps the widget in step with the app. The dashboard and daily-word queries are shared with Home,
 * so finishing a lesson, which refreshes the dashboard, also updates the widget.
 */
export function useWidgetSync(token: ApiToken, userId: string | null | undefined, language: LearningLanguage | undefined, appearance: WidgetAppearance | undefined) {
  const enabled = widgetsSupported && !!userId && !!language;
  const dashboard = useQuery({
    queryKey: ["dashboard", language], enabled,
    queryFn: ({ signal }) => getDashboard(token, language!, signal),
  });
  const word = useQuery({
    queryKey: ["daily-word", language], enabled, staleTime: 60 * 60_000,
    queryFn: ({ signal }) => getDailyWord(language!, signal),
  });
  useEffect(() => {
    if (!enabled || !dashboard.data) return;
    const now = new Date();
    const fresh = word.data !== undefined ? widgetWord(word.data, new Date(word.dataUpdatedAt || now)) : readSnapshot()?.word ?? null;
    const next = buildSnapshot({ userId: userId!, language: language!, appearance: appearance ?? "system", dashboard: dashboard.data, word: fresh, now });
    if (sameSnapshot(readSnapshot(), next)) return;
    try { saveSnapshot(next); } catch { return; }
    redraw();
  }, [enabled, userId, language, appearance, dashboard.dataUpdatedAt, word.dataUpdatedAt]);
}

/** Plays the daily word once, for the widget's speaker button. */
function playOnce(url: string) {
  const player = createAudioPlayer(url);
  const sub = player.addListener("playbackStatusUpdate", (status) => {
    if (status.didJustFinish) { sub.remove(); player.remove(); }
  });
  player.play();
}

/**
 * Calls `open` when a widget tap opened the app, and plays the word when the speaker was tapped.
 * Mounted after sign-in, so a tap that launched the app is handled once the learner is in.
 */
export function useWidgetLink(open: (target: WidgetTarget) => void) {
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!widgetsSupported) return;
    const handle = (url: string | null | undefined, initial: boolean) => {
      const target = parseWidgetLink(url);
      if (!target) return;
      // The launch link stays readable for the whole session; act on it once.
      if (initial && handled.current === url) return;
      if (initial) handled.current = url ?? null;
      open(target);
      const audio = readSnapshot()?.word?.audio;
      if (target.play && audio) {
        try { playOnce(audio); } catch { /* Home still shows the word with its own play button. */ }
      }
    };
    void Linking.getInitialURL().then((url) => handle(url, true));
    const sub = Linking.addEventListener("url", ({ url }) => handle(url, false));
    return () => sub.remove();
  }, []);
}
