import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { describeError, languages, type AdminApi, type Batch, type ContentType, type Language, type Voice } from "./api";
import { fonts, radius, space, usePalette } from "./theme";
import { Banner, Button, Divider, Group, Icon, Progress, SectionLabel, Segmented, T } from "./ui";

const sizes = ["10", "25", "50", "100"] as const;

export function VoicesScreen({ api, language, voices, voicesError, retryVoices, voiceId, setVoiceId, contentType, setContentType, openBatch }: {
  api: AdminApi;
  language: Language;
  voices: Voice[] | undefined;
  voicesError: unknown;
  retryVoices: () => void;
  voiceId: string | undefined;
  setVoiceId: (id: string) => void;
  contentType: ContentType;
  setContentType: (value: ContentType) => void;
  openBatch: (batch: Batch) => void;
}) {
  const c = usePalette();
  const client = useQueryClient();
  const [size, setSize] = useState<(typeof sizes)[number]>("25");
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const summary = useQuery({
    queryKey: ["review", "summary", language, voiceId, contentType],
    queryFn: () => api.summary(language, voiceId, contentType),
    retry: false,
    refetchInterval: (query) => (query.state.data?.running_batch?.status === "running" ? 3000 : false),
  });
  const batches = useQuery({
    queryKey: ["review", "batches", language],
    queryFn: () => api.batches(language),
    retry: false,
    refetchInterval: (query) => (query.state.data?.running?.status === "running" ? 3000 : false),
  });
  const running = batches.data?.running ?? summary.data?.running_batch ?? null;

  useEffect(() => {
    if (batches.dataUpdatedAt) void client.invalidateQueries({ queryKey: ["review", "recordings"] });
  }, [batches.dataUpdatedAt, client]);
  useEffect(() => { setConfirming(false); }, [language, voiceId, contentType, size]);

  const start = useMutation({
    mutationFn: () => {
      if (!voiceId) throw new Error("Choose a voice first.");
      return api.startBatch(Number(size), language, voiceId, contentType);
    },
    onSuccess: (batch) => {
      setConfirming(false);
      setNotice({ kind: "ok", text: `Making ${batch.total_selected || batch.requested_size} recordings. They appear under Review as they finish.` });
      void client.invalidateQueries({ queryKey: ["review"] });
    },
    onError: (error) => { setConfirming(false); setNotice({ kind: "error", text: describeError(error) }); },
  });
  const cancel = useMutation({
    mutationFn: (id: string) => api.cancelBatch(id),
    onSuccess: () => { setNotice({ kind: "ok", text: "Batch stopped. Recordings made so far were kept." }); void client.invalidateQueries({ queryKey: ["review"] }); },
    onError: (error) => setNotice({ kind: "error", text: describeError(error) }),
  });

  const remaining = summary.data?.remaining_eligible ?? 0;
  const count = Math.min(Number(size), remaining || Number(size));
  const voice = voices?.find((v) => v.id === voiceId);

  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xl }}
      refreshControl={<RefreshControl refreshing={summary.isRefetching || batches.isRefetching} onRefresh={() => { void summary.refetch(); void batches.refetch(); retryVoices(); }} tintColor={c.muted} colors={[c.primary]} />}
    >
      {notice ? <Banner kind={notice.kind} text={notice.text} onClose={() => setNotice(null)} /> : null}

      <View style={{ gap: space.sm }}>
        <SectionLabel>{`Voice · ${languages[language]}`}</SectionLabel>
        {voicesError ? (
          <View style={{ gap: space.sm }}>
            <Banner kind="error" text={describeError(voicesError)} />
            <Button label="Load voices again" kind="tonal" onPress={retryVoices} />
          </View>
        ) : !voices ? <ActivityIndicator color={c.muted} style={{ paddingVertical: space.xl }} />
          : voices.length === 0 ? <T kind="body" color={c.muted}>No voices are available for this language yet.</T>
          : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -space.lg }} contentInset={{ left: space.lg, right: space.lg }}>
              <View style={{ width: space.lg - space.sm }} />
              {voices.map((v) => <VoiceCard key={v.id} voice={v} selected={v.id === voiceId} onPress={() => setVoiceId(v.id)} />)}
              <View style={{ width: space.lg - space.sm }} />
            </ScrollView>
          )}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionLabel>Record</SectionLabel>
        <Segmented<ContentType>
          value={contentType}
          onChange={setContentType}
          options={[{ value: "word", label: "Words" }, { value: "phrase", label: "Phrases" }, { value: "sentence", label: "Sentences" }]}
        />
        <Group style={{ flexDirection: "row", paddingVertical: space.lg }}>
          <Stat value={summary.data ? remaining : null} label="Need audio" />
          <View style={{ width: 1, backgroundColor: c.line }} />
          <Stat value={summary.data?.pending ?? null} label="To review" />
          <View style={{ width: 1, backgroundColor: c.line }} />
          <Stat value={summary.data?.approved ?? null} label="Approved" />
        </Group>
        {summary.isError ? <Banner kind="error" text={describeError(summary.error)} /> : null}
      </View>

      {running ? (
        <RunningBatch batch={running} cancelling={cancel.isPending} onCancel={() => cancel.mutate(running.id)} onOpen={() => openBatch(running)} />
      ) : (
        <View style={{ gap: space.sm }}>
          <SectionLabel>New batch</SectionLabel>
          {summary.data && remaining === 0 ? (
            <Group style={{ padding: space.lg }}>
              <T kind="body" color={c.inkSoft}>{`Every ${contentType} in ${languages[language]} already has a recording with ${voice?.name ?? "this voice"}.`}</T>
            </Group>
          ) : (
            <>
              <Segmented value={size} onChange={setSize} options={sizes.map((s) => ({ value: s, label: s }))} />
              <T kind="caption" color={c.muted} style={{ paddingHorizontal: space.xs }}>
                Picks entries with no recording yet. Each recording uses Addis AI credit.
              </T>
              {confirming ? (
                <View style={{ flexDirection: "row", gap: space.sm }}>
                  <Button label="Cancel" kind="outline" onPress={() => setConfirming(false)} style={{ flex: 1 }} />
                  <Button label={`Make ${count}`} busy={start.isPending} onPress={() => start.mutate()} style={{ flex: 2 }} />
                </View>
              ) : (
                <Button
                  label={voice ? `Make ${count} with ${voice.name}` : "Choose a voice"}
                  disabled={!voiceId || !summary.data || remaining === 0}
                  onPress={() => setConfirming(true)}
                />
              )}
            </>
          )}
        </View>
      )}

      <View style={{ gap: space.sm }}>
        <SectionLabel>Recent batches</SectionLabel>
        {batches.isPending ? <ActivityIndicator color={c.muted} />
          : batches.isError ? <Banner kind="error" text={describeError(batches.error)} />
          : batches.data.batches.length === 0 ? <T kind="body" color={c.muted} style={{ paddingHorizontal: space.xs }}>No batches yet for {languages[language]}.</T>
          : (
            <Group>
              {batches.data.batches.slice(0, 12).map((batch, i) => (
                <View key={batch.id}>
                  {i > 0 ? <Divider inset={space.lg} /> : null}
                  <BatchRow batch={batch} onOpen={() => openBatch(batch)} />
                </View>
              ))}
            </Group>
          )}
      </View>
    </ScrollView>
  );
}

function VoiceCard({ voice, selected, onPress }: { voice: Voice; selected: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${voice.name}, ${voice.id}`}
      style={({ pressed }) => ({
        width: 128, padding: space.md, gap: space.md, borderRadius: radius.lg, borderCurve: "continuous",
        backgroundColor: selected ? c.primary : c.surface,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: selected ? c.onPrimary : c.primarySoft }}>
          <T kind="headline" color={selected ? c.primary : c.onPrimarySoft}>{voice.name.slice(0, 1).toUpperCase()}</T>
        </View>
        {selected ? <Icon name="check" size={18} color={c.onPrimary} /> : null}
      </View>
      <View style={{ gap: 2 }}>
        <T kind="bodyStrong" color={selected ? c.onPrimary : c.ink} numberOfLines={1}>{voice.name}</T>
        <T kind="caption" color={selected ? c.onPrimary : c.muted} numberOfLines={1} style={{ opacity: selected ? 0.75 : 1 }}>{voice.id}</T>
      </View>
    </Pressable>
  );
}

function Stat({ value, label }: { value: number | null; label: string }) {
  const c = usePalette();
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
      <T kind="number">{value === null ? "–" : value.toLocaleString()}</T>
      <T kind="caption" color={c.muted}>{label}</T>
    </View>
  );
}

function RunningBatch({ batch, cancelling, onCancel, onOpen }: { batch: Batch; cancelling: boolean; onCancel: () => void; onOpen: () => void }) {
  const c = usePalette();
  const target = batch.total_selected || batch.requested_size;
  const done = batch.generated_count + batch.failed_count;
  return (
    <Group style={{ padding: space.lg, gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <ActivityIndicator size="small" color={c.accent} />
        <T kind="headline" style={{ flex: 1 }}>Making audio</T>
        <T kind="label" color={c.muted} style={{ fontVariant: ["tabular-nums"] }}>{`${done} / ${target}`}</T>
      </View>
      <Progress value={target > 0 ? done / target : 0} />
      <T kind="caption" color={c.muted}>{`${batch.speaker_id}${batch.failed_count ? ` · ${batch.failed_count} failed` : ""}`}</T>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Button label="Stop" kind="danger" compact busy={cancelling} onPress={onCancel} style={{ flex: 1 }} />
        <Button label="Review as they land" kind="tonal" compact onPress={onOpen} style={{ flex: 2 }} />
      </View>
    </Group>
  );
}

function BatchRow({ batch, onOpen }: { batch: Batch; onOpen: () => void }) {
  const c = usePalette();
  const when = batch.created_at ? new Date(batch.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
  const waiting = batch.pending_review;
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" android_ripple={{ color: c.sunken }} style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, minHeight: 64 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T kind="bodyStrong" numberOfLines={1}>{`${batch.speaker_id}${batch.content_type ? ` · ${batch.content_type}s` : ""}`}</T>
        <T kind="caption" color={c.muted} numberOfLines={1}>{`${when} · ${batch.approved} approved${batch.rejected ? ` · ${batch.rejected} rejected` : ""}${batch.failed ? ` · ${batch.failed} failed` : ""}`}</T>
      </View>
      {waiting > 0 ? (
        <View style={{ backgroundColor: c.accentSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
          <T kind="label" style={{ fontFamily: fonts.semibold, fontVariant: ["tabular-nums"] }}>{`${waiting} to review`}</T>
        </View>
      ) : null}
      <View style={{ transform: [{ rotate: "-90deg" }] }}>
        <Icon name="chevron" size={18} color={c.muted} />
      </View>
    </Pressable>
  );
}
