import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useAudioPlayer } from "expo-audio";
import { useFonts } from "expo-font";
import { useEffect, useState } from "react";
import { ScrollView, StatusBar, useColorScheme, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getPreferences } from "@/lib/api/preferences";
import { finishAlarm } from "../modules/fidel-alarm";
import { getAlarmToday, type AlarmToday } from "./alarmApi";
import { doneForToday, snooze, stopRinging } from "./alarms";
import { fonts, publicKey } from "./App";
import { ALARM_START_LINK } from "./useAlarmSync";
import { Button, Label, Loading, palettes, Teacher, Theme, usePalette, WordText } from "./ui";


function clock(now: Date) {
  return now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** Root of the full-screen alarm activity. Registered as "fidel-alarm" in index.ts. */
export function AlarmRoot() {
  const dark = useColorScheme() === "dark";
  const [ready, fontError] = useFonts(fonts);
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 60_000 } } }));
  const palette = dark ? palettes.dark : palettes.light;
  return <SafeAreaProvider><Theme.Provider value={palette}><QueryClientProvider client={client}>
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.paper }}>
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      {!ready && !fontError ? <Loading label="Opening your alarm" /> :
        publicKey ? <ClerkProvider publishableKey={publicKey} tokenCache={tokenCache}><SignedInAlarm /></ClerkProvider> :
          <Alarm today={undefined} snoozeMinutes={10} />}
    </SafeAreaView>
  </QueryClientProvider></Theme.Provider></SafeAreaProvider>;
}

function SignedInAlarm() {
  const auth = useAuth();
  const signedIn = auth.isLoaded && !!auth.isSignedIn;
  const today = useQuery({ queryKey: ["alarm-today"], enabled: signedIn, queryFn: ({ signal }) => getAlarmToday(auth.getToken, signal) });
  const prefs = useQuery({ queryKey: ["preferences"], enabled: signedIn, queryFn: ({ signal }) => getPreferences(auth.getToken, signal) });
  if (!auth.isLoaded || (signedIn && today.isPending)) return <Loading label="Opening your alarm" />;
  return <Alarm today={today.data} snoozeMinutes={prefs.data?.alarm_snooze_minutes ?? 10} />;
}

function Alarm({ today, snoozeMinutes }: { today: AlarmToday | undefined; snoozeMinutes: number }) {
  const color = usePalette();
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const word = today?.word;
  const player = useAudioPlayer(word?.audio_url ?? null);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);
  const reminder = today?.reminder;
  const title = reminder?.title ?? (today ? "Today’s goal is done" : "Time for your Fidel words");
  const body = reminder?.body ?? (today ? "You can still hear one word before you go." : "Noel has a word ready for you.");

  async function act(action: () => Promise<void>, link: string | null = null) {
    if (busy) return;
    setBusy(true);
    try { await action(); } finally { finishAlarm(link); }
  }
  async function hear() {
    await stopRinging();
    try { await player.seekTo(0); player.play(); } catch { /* The word stays on screen without sound. */ }
  }
  const destination = reminder?.kind === "quiz" ? "review" : "learn";

  return <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "space-between", padding: 24, gap: 28 }}>
    <View style={{ alignItems: "center", gap: 6, paddingTop: 12 }}>
      <Label muted size={13}>Fidel alarm</Label>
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
      <Label size={16}>{word.meaning}</Label>
      {!!word.amharic && <WordText size={15}>{word.amharic}</WordText>}
      {word.audio_url ? <Button title="Hear it" icon="volume" onPress={() => void hear()} style={{ marginTop: 8 }} /> :
        <Label muted size={12}>No approved recording yet.</Label>}
    </View>}
    <View style={{ gap: 10 }}>
      <Button kind="gold" icon="arrow" title={destination === "review" ? "Start review" : "Start lesson"} busy={busy}
        onPress={() => void act(doneForToday, `${ALARM_START_LINK}?to=${destination}`)} />
      <Button title={`Snooze ${snoozeMinutes} min`} disabled={busy} onPress={() => void act(() => snooze(snoozeMinutes))} />
      <Button kind="quiet" title="Done for today" disabled={busy} onPress={() => void act(doneForToday)} />
    </View>
  </ScrollView>;
}
