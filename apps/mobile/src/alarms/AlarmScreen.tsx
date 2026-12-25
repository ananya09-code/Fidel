import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useAudioPlayer } from "expo-audio";
import { useFonts } from "expo-font";
import { useEffect, useState } from "react";
import { ScrollView, StatusBar, useColorScheme, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getDashboard } from "@/lib/api/dashboard";
import { getPreferences } from "@/lib/api/preferences";
import { getReviews, getSpacedReviews } from "@/lib/api/reviews";
import { getWords } from "@/lib/api/words";
import { finishAlarm } from "../../modules/fidel-alarm";
import { fonts, publicKey } from "../appConfig";
import { doneForToday, snooze, stopRinging } from "./alarms";
import { useAlarmSettings } from "./alarmStore";
import { alarmReason, wordOfTheDay, type AlarmReason } from "./alarmToday";
import { ALARM_START_LINK } from "./useAlarmSync";
import { Button, Label, Loading, palettes, Teacher, Theme, usePalette, WordText } from "../ui";
import { orderedMeanings } from "../i18n/labels";
import { t } from "../i18n/translate";

type AlarmWord = { text: string; transliteration: string | null; meaning: string; amharic: string | null; audio: string | null };

/** Root of the full-screen alarm activity. Registered as "fidel-alarm" in index.ts. */
export function AlarmRoot() {
  const dark = useColorScheme() === "dark";
  const [ready, fontError] = useFonts(fonts);
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 60_000 } } }));
  const palette = dark ? palettes.dark : palettes.light;
  return <SafeAreaProvider><Theme.Provider value={palette}><QueryClientProvider client={client}>
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.paper }}>
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      {!ready && !fontError ? <Loading label={t("Opening your alarm")} /> :
        publicKey ? <ClerkProvider publishableKey={publicKey} tokenCache={tokenCache}><SignedInAlarm /></ClerkProvider> :
          <Alarm snoozeMinutes={10} />}
    </SafeAreaView>
  </QueryClientProvider></Theme.Provider></SafeAreaProvider>;
}

function SignedInAlarm() {
  const auth = useAuth();
  const signedIn = auth.isLoaded && !!auth.isSignedIn;
  const token = auth.getToken;
  const settings = useAlarmSettings(signedIn ? auth.userId : null);
  const prefs = useQuery({ queryKey: ["preferences"], enabled: signedIn, queryFn: ({ signal }) => getPreferences(token, signal) });
  const language = prefs.data?.learning_language;
  const dashboard = useQuery({ queryKey: ["dashboard", language], enabled: !!language, queryFn: ({ signal }) => getDashboard(token, language!, signal) });
  const spaced = useQuery({ queryKey: ["spaced", language], enabled: !!language, queryFn: ({ signal }) => getSpacedReviews(token, language!, signal) });
  const word = useQuery({
    queryKey: ["alarm-word", language], enabled: !!language,
    queryFn: async ({ signal }): Promise<AlarmWord | null> => {
      // Prefer the learner's own review words, then beginner words with a recording.
      const queue = (await getReviews(token, language!, signal).catch(() => null))?.queue ?? [];
      const own = queue.map((entry) => ({ text: entry.text, transliteration: null, meaning: entry.meaning,
        amharic: entry.amharic, audio: entry.audio_url }));
      const picked = wordOfTheDay(own.filter((entry) => entry.audio), new Date()) ?? wordOfTheDay(own, new Date());
      if (picked) return picked;
      const page = await getWords({ language_code: language!, audio_available: true, difficulty: "beginner", page_size: 20 }, signal);
      const first = wordOfTheDay(page.data.filter((entry) => entry.meaning), new Date());
      return first ? { text: first.text, transliteration: first.transliteration, meaning: first.meaning ?? "",
        amharic: first.translations.find((entry) => entry.language_code === "am")?.meaning ?? null, audio: first.audio.url } : null;
    },
  });
  if (!auth.isLoaded || (signedIn && (prefs.isPending || (!!language && dashboard.isPending)))) return <Loading label={t("Opening your alarm")} />;
  const reason = signedIn && dashboard.data ? alarmReason(dashboard.data, spaced.data?.due_count ?? 0) : undefined;
  return <Alarm reason={reason} word={word.data ?? undefined} snoozeMinutes={settings?.snooze ?? 10} />;
}

function clock(now: Date) {
  return now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** `reason` is undefined when unknown (offline or signed out) and null once today's goal is met. */
function Alarm({ reason, word, snoozeMinutes }: { reason?: AlarmReason | null; word?: AlarmWord; snoozeMinutes: number }) {
  const color = usePalette();
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const player = useAudioPlayer(word?.audio ?? null);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);
  const title = reason?.title ?? (reason === null ? t("Today’s goal is done") : t("Time for your Fidel words"));
  const body = reason?.body ?? (reason === null ? t("You can still hear one word before you go.") : t("Noel has a word ready for you."));
  const destination = reason?.kind === "review" ? "review" : "learn";

  async function act(action: () => Promise<void>, link: string | null = null) {
    if (busy) return;
    setBusy(true);
    try { await action(); } catch { /* Close the alarm even if a notification call fails. */ } finally { finishAlarm(link); }
  }
  async function hear() {
    await stopRinging().catch(() => undefined);
    try { await player.seekTo(0); player.play(); } catch { /* The word stays on screen without sound. */ }
  }

  return <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "space-between", padding: 24, gap: 28 }}>
    <View style={{ alignItems: "center", gap: 6, paddingTop: 12 }}>
      <Label muted size={13}>{t("Fidel alarm")}</Label>
      <Label strong size={56} style={{ color: color.ink }}>{clock(now)}</Label>
    </View>
    <View style={{ alignItems: "center", gap: 14 }}>
      <Teacher size={96} />
      <Label strong size={22} style={{ textAlign: "center" }}>{title}</Label>
      <Label muted size={15} style={{ textAlign: "center" }}>{body}</Label>
    </View>
    {word && <View style={{ alignItems: "center", gap: 6, padding: 20, borderRadius: 12, backgroundColor: color.tint }}>
      <WordText size={34} style={{ textAlign: "center" }}>{word.text}</WordText>
      {!!word.transliteration && <Label muted size={13}>{word.transliteration}</Label>}
      <Label size={16}>{orderedMeanings(word.meaning, word.amharic)[0]}</Label>
      {!!word.amharic && <WordText size={15}>{orderedMeanings(word.meaning, word.amharic)[1] ?? ""}</WordText>}
      {word.audio ? <Button title={t("Hear it")} icon="volume" onPress={() => void hear()} style={{ marginTop: 8 }} /> :
        <Label muted size={12}>{t("No approved recording yet.")}</Label>}
    </View>}
    <View style={{ gap: 10 }}>
      <Button kind="gold" icon="arrow" title={destination === "review" ? t("Start review") : t("Start lesson")} busy={busy}
        onPress={() => void act(doneForToday, `${ALARM_START_LINK}?to=${destination}`)} />
      <Button title={t("Snooze {snoozeMinutes} min", { snoozeMinutes })} disabled={busy} onPress={() => void act(() => snooze(snoozeMinutes))} />
      <Button kind="quiet" title={t("Done for today")} disabled={busy} onPress={() => void act(doneForToday)} />
    </View>
  </ScrollView>;
}
