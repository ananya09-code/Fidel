import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import * as SecureStore from "expo-secure-store";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, StatusBar, Platform, Pressable, ScrollView, Text, TextInput, View, useColorScheme } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { ApiError, adminApi, apiBase, describeError, languages, type AdminApi, type Batch, type ContentType, type Language } from "./api";
import { PlaybackProvider } from "./audio";
import { FeedbackTab } from "./FeedbackTab";
import { GenerateTab } from "./GenerateTab";
import { ImportTab } from "./ImportTab";
import { ReviewTab } from "./ReviewTab";
import { Button, Chip, Label, Notice, Theme, fonts, palettes, styles, usePalette } from "./ui";

const KEY_STORE = "fidel.admin.key";
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000 } } });

export default function App() {
  const scheme = useColorScheme();
  const palette = scheme === "dark" ? palettes.dark : palettes.light;
  const [fontsLoaded] = useFonts({
    Manrope: require("../assets/fonts/Manrope-Regular.ttf"),
    ManropeBold: require("../assets/fonts/Manrope-Bold.ttf"),
    Ethiopic: require("../assets/fonts/noto-serif-ethiopic.ttf"),
  });
  const [key, setKey] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    SecureStore.getItemAsync(KEY_STORE).then((saved) => setKey(saved || null)).catch(() => setKey(null));
  }, []);

  async function saveKey(value: string | null) {
    if (value) await SecureStore.setItemAsync(KEY_STORE, value);
    else await SecureStore.deleteItemAsync(KEY_STORE);
    queryClient.clear();
    setKey(value);
  }

  return (
    <SafeAreaProvider>
      <Theme.Provider value={palette}>
        <QueryClientProvider client={queryClient}>
          <StatusBar barStyle={palette === palettes.dark ? "light-content" : "dark-content"} />
          <SafeAreaView style={{ flex: 1, backgroundColor: palette.paper }} edges={["top", "left", "right"]}>
            {!fontsLoaded || key === undefined ? (
              <ActivityIndicator color={palette.muted} style={{ flex: 1 }} />
            ) : key ? (
              <Workspace adminKey={key} onLock={() => void saveKey(null)} />
            ) : (
              <Unlock onUnlock={saveKey} />
            )}
          </SafeAreaView>
        </QueryClientProvider>
      </Theme.Provider>
    </SafeAreaProvider>
  );
}

function Unlock({ onUnlock }: { onUnlock: (key: string) => Promise<void> }) {
  const c = usePalette();
  const [draft, setDraft] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const value = draft.trim();
    if (!value) return;
    setChecking(true);
    setError(null);
    try {
      // Check the key against the server before saving it.
      await adminApi(value).summary("om");
      await onUnlock(value);
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setChecking(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Label bold size={28}>Fidel Admin</Label>
        <Label muted>Make and review the voices learners hear. Enter the admin key you use on the web review page. It stays in this phone's secure storage.</Label>
        {!apiBase() ? <Notice kind="error" text="This build has no API address. Set EXPO_PUBLIC_API_URL and build again." /> : null}
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={() => void submit()}
          placeholder="Admin key"
          placeholderTextColor={c.muted}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Admin key"
          returnKeyType="go"
          style={{ minHeight: 50, borderWidth: 1, borderColor: c.line, borderRadius: 12, paddingHorizontal: 14, color: c.ink, backgroundColor: c.panel, fontFamily: fonts.body, fontSize: 16 }}
        />
        {error ? <Notice kind="error" text={error} /> : null}
        <Button label="Unlock" kind="primary" busy={checking} disabled={!draft.trim()} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type Tab = "review" | "generate" | "import" | "feedback";

function Workspace({ adminKey, onLock }: { adminKey: string; onLock: () => void }) {
  const c = usePalette();
  const api = useMemo<AdminApi>(() => adminApi(adminKey), [adminKey]);
  const client = useQueryClient();
  const [tab, setTab] = useState<Tab>("review");
  const [language, setLanguage] = useState<Language>("om");
  const [chosenVoice, setChosenVoice] = useState<string | undefined>(undefined);
  const [contentType, setContentType] = useState<ContentType>("word");
  const [status, setStatus] = useState("pending");
  const [batchId, setBatchId] = useState<string | null>(null);

  const voices = useQuery({
    queryKey: ["voices", language],
    queryFn: () => api.voices(language),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const voiceId = voices.data?.find((voice) => voice.id === chosenVoice)?.id
    ?? voices.data?.find((voice) => voice.id === "om-hawi")?.id
    ?? voices.data?.[0]?.id;

  // A rejected key (changed on the server) sends the admin back to unlock.
  useEffect(() => {
    if (voices.error instanceof ApiError && voices.error.status === 401) onLock();
  }, [voices.error, onLock]);

  function chooseLanguage(next: Language) {
    setLanguage(next);
    setChosenVoice(undefined);
    setBatchId(null);
  }

  function openBatch(batch: Batch) {
    setBatchId(batch.id);
    setStatus("");
    setTab("review");
    void client.invalidateQueries({ queryKey: ["review", "recordings"] });
  }

  return (
    <PlaybackProvider api={api}>
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <Label bold size={22}>Fidel Admin</Label>
            <Pressable accessibilityRole="button" accessibilityLabel="Lock the app" onPress={onLock} hitSlop={10} style={{ padding: 6 }}>
              <Label muted size={14}>Lock</Label>
            </Pressable>
          </View>
          {tab === "review" || tab === "generate" ? <View style={styles.wrap}>
            {(Object.keys(languages) as Language[]).map((code) => (
              <Chip key={code} label={languages[code]} selected={code === language} onPress={() => chooseLanguage(code)} />
            ))}
          </View> : null}
        </View>

        <View style={{ flex: 1 }}>
          {tab === "review" ? (
            <ReviewTab api={api} language={language} status={status} setStatus={(value) => setStatus(value)} batchId={batchId} clearBatch={() => setBatchId(null)} />
          ) : tab === "import" ? (
            <ImportTab api={api} goGenerate={() => { setContentType("sentence"); setTab("generate"); }} />
          ) : tab === "feedback" ? (
            <FeedbackTab api={api} />
          ) : (
            <GenerateTab
              api={api}
              language={language}
              voices={voices.data}
              voicesError={voices.error}
              retryVoices={() => void voices.refetch()}
              voiceId={voiceId}
              setVoiceId={setChosenVoice}
              contentType={contentType}
              setContentType={setContentType}
              openBatch={openBatch}
            />
          )}
        </View>

        <BottomTabs tab={tab} setTab={setTab} />
      </View>
    </PlaybackProvider>
  );
}

function BottomTabs({ tab, setTab }: { tab: Tab; setTab: (tab: Tab) => void }) {
  const c = usePalette();
  const items: { value: Tab; label: string }[] = [
    { value: "review", label: "Review" },
    { value: "generate", label: "Generate" },
    { value: "import", label: "Sentences" },
    { value: "feedback", label: "Feedback" },
  ];
  return (
    <SafeAreaView edges={["bottom"]} style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.panel }}>
      {items.map((item) => {
        const selected = item.value === tab;
        return (
          <Pressable
            key={item.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => setTab(item.value)}
            style={{ flex: 1, alignItems: "center", paddingVertical: 14, gap: 4 }}
          >
            <View style={{ width: 28, height: 3, borderRadius: 2, backgroundColor: selected ? c.gold : "transparent" }} />
            <Text style={{ color: selected ? c.ink : c.muted, fontFamily: selected ? fonts.bold : fonts.body, fontSize: 15 }}>{item.label}</Text>
          </Pressable>
        );
      })}
    </SafeAreaView>
  );
}
