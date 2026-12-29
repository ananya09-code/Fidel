import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import * as SecureStore from "expo-secure-store";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, Text, TextInput, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { ApiError, adminApi, apiBase, describeError, type AdminApi, type Batch, type ContentType, type Language } from "./api";
import { PlaybackProvider } from "./audio";
import { InboxScreen } from "./InboxScreen";
import { ReviewScreen, type ReviewFilter } from "./ReviewScreen";
import { SentencesScreen } from "./SentencesScreen";
import { ThemeProvider, fontFiles, fonts, isDark, radius, space, useTheme, usePalette, type Appearance } from "./theme";
import { Banner, Button, Divider, Group, Icon, IconButton, Segmented, T, type IconName } from "./ui";
import { VoicesScreen } from "./VoicesScreen";

const KEY_STORE = "fidel.admin.key";
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000 } } });

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <Root />
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const c = usePalette();
  const [fontsLoaded] = useFonts(fontFiles);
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
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar barStyle={isDark(c) ? "light-content" : "dark-content"} />
      {!fontsLoaded || key === undefined ? (
        <ActivityIndicator color={c.muted} style={{ flex: 1 }} />
      ) : key ? (
        <Workspace adminKey={key} onLock={() => void saveKey(null)} />
      ) : (
        <Unlock onUnlock={saveKey} />
      )}
    </View>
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
      await adminApi(value).summary("om");
      await onUnlock(value);
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setChecking(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: space.xl, justifyContent: "space-between", gap: space.xl }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: space.lg, paddingTop: 72 }}>
            <Image source={isDark(c) ? require("../assets/teacher-dark.png") : require("../assets/teacher.png")} style={{ width: 56, height: 61 }} accessibilityIgnoresInvertColors />
            <View style={{ gap: space.sm }}>
              <T kind="title" style={{ fontSize: 34, lineHeight: 40 }}>Fidel Admin</T>
              <T kind="body" color={c.muted}>Make, hear and approve the voices learners hear.</T>
            </View>
          </View>
          <View style={{ gap: space.md }}>
            {!apiBase() ? <Banner kind="error" text="This build has no API address. Set EXPO_PUBLIC_API_URL and build again." /> : null}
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
              style={{ minHeight: 56, borderRadius: radius.md, paddingHorizontal: space.lg, color: c.ink, backgroundColor: c.surface, fontFamily: fonts.regular, fontSize: 16 }}
            />
            {error ? <Banner kind="error" text={error} /> : null}
            <Button label="Unlock" busy={checking} disabled={!draft.trim()} onPress={() => void submit()} />
            <T kind="caption" color={c.muted} style={{ textAlign: "center" }}>The same key as the web review page. It stays in this phone’s secure storage.</T>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type Tab = "review" | "voices" | "sentences" | "inbox";
const tabs: { value: Tab; label: string; icon: IconName }[] = [
  { value: "review", label: "Review", icon: "review" },
  { value: "voices", label: "Voices", icon: "voices" },
  { value: "sentences", label: "Sentences", icon: "sentences" },
  { value: "inbox", label: "Inbox", icon: "inbox" },
];
const languageOptions: { value: Language; label: string }[] = [
  { value: "om", label: "Oromoo" },
  { value: "am", label: "Amharic" },
  { value: "ti", label: "Tigrinya" },
];

function Workspace({ adminKey, onLock }: { adminKey: string; onLock: () => void }) {
  const api = useMemo<AdminApi>(() => adminApi(adminKey), [adminKey]);
  const [tab, setTab] = useState<Tab>("review");
  const [language, setLanguage] = useState<Language>("om");
  const [chosenVoice, setChosenVoice] = useState<string | undefined>(undefined);
  const [contentType, setContentType] = useState<ContentType>("word");
  const [filter, setFilter] = useState<ReviewFilter>("pending");
  const [batchId, setBatchId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const voices = useQuery({ queryKey: ["voices", language], queryFn: () => api.voices(language), staleTime: 5 * 60_000, retry: false });
  const voiceId = voices.data?.find((v) => v.id === chosenVoice)?.id
    ?? voices.data?.find((v) => v.id === "om-hawi")?.id
    ?? voices.data?.[0]?.id;

  // A key that stops working (changed on the server) goes back to unlock.
  useEffect(() => {
    if (voices.error instanceof ApiError && voices.error.status === 401) onLock();
  }, [voices.error, onLock]);

  function openBatch(batch: Batch) {
    setBatchId(batch.id);
    setFilter("pending");
    setTab("review");
  }

  const current = tabs.find((t) => t.value === tab)!;
  const showLanguage = tab === "review" || tab === "voices";

  return (
    <PlaybackProvider api={api}>
      <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg, gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", minHeight: 52 }}>
            <T kind="title" style={{ flex: 1 }}>{current.label}</T>
            <IconButton icon="settings" label="Settings" tone="soft" onPress={() => setSettingsOpen(true)} />
          </View>
          {showLanguage ? (
            <Segmented<Language> value={language} onChange={(next) => { setLanguage(next); setChosenVoice(undefined); setBatchId(null); }} options={languageOptions} />
          ) : null}
        </View>

        <View style={{ flex: 1 }}>
          {tab === "review" ? (
            <ReviewScreen api={api} language={language} filter={filter} setFilter={setFilter} batchId={batchId} clearBatch={() => setBatchId(null)} />
          ) : tab === "voices" ? (
            <VoicesScreen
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
          ) : tab === "sentences" ? (
            <SentencesScreen api={api} goVoices={() => { setContentType("sentence"); setTab("voices"); }} />
          ) : (
            <InboxScreen api={api} />
          )}
        </View>
      </SafeAreaView>
      <NavBar tab={tab} setTab={setTab} />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} onLock={() => { setSettingsOpen(false); onLock(); }} />
    </PlaybackProvider>
  );
}

/** Material 3 navigation bar: icon and label, with a soft pill behind the active icon. */
function NavBar({ tab, setTab }: { tab: Tab; setTab: (tab: Tab) => void }) {
  const c = usePalette();
  return (
    <SafeAreaView edges={["bottom", "left", "right"]} style={{ backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.line }}>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", height: 72 }}>
        {tabs.map((item) => {
          const selected = item.value === tab;
          return (
            <Pressable
              key={item.value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={item.label}
              onPress={() => setTab(item.value)}
              style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 4 }}
            >
              <View style={{ width: 60, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: selected ? c.accentSoft : "transparent" }}>
                <Icon name={item.icon} size={22} color={selected ? c.ink : c.muted} />
              </View>
              <Text style={{ fontFamily: selected ? fonts.semibold : fonts.medium, fontSize: 12, color: selected ? c.ink : c.muted }}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

function SettingsSheet({ open, onClose, onLock }: { open: boolean; onClose: () => void; onLock: () => void }) {
  const { c, appearance, setAppearance } = useTheme();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable accessibilityLabel="Close settings" onPress={onClose} style={{ flex: 1, backgroundColor: c.scrim }} />
      <SafeAreaView edges={["bottom"]} style={{ backgroundColor: c.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.lg }}>
        <View style={{ alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: c.line, marginBottom: space.sm }} />
        <T kind="headline">Settings</T>
        <View style={{ gap: space.sm }}>
          <T kind="label" color={c.muted}>Appearance</T>
          <Segmented<Appearance>
            value={appearance}
            onChange={setAppearance}
            options={[{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]}
          />
        </View>
        <Group>
          <View style={{ padding: space.lg, gap: 2 }}>
            <T kind="label" color={c.muted}>Connected to</T>
            <T kind="body" selectable numberOfLines={1}>{apiBase() ?? "No API address"}</T>
          </View>
          <Divider inset={space.lg} />
          <Pressable onPress={onLock} accessibilityRole="button" android_ripple={{ color: c.sunken }} style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg }}>
            <Icon name="lock" size={20} color={c.danger} />
            <T kind="bodyStrong" color={c.danger}>Lock and forget the key</T>
          </Pressable>
        </Group>
        <View style={{ height: space.md }} />
      </SafeAreaView>
    </Modal>
  );
}
