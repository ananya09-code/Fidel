import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, View } from "react-native";
import { contentTypes, describeError, languages, type AdminApi, type Batch, type ContentType, type Language, type Voice } from "./api";
import { Button, Card, Chip, Label, Notice, Stat, styles, usePalette } from "./ui";

const sizes = [10, 25, 50, 100] as const;
const contentNames: Record<ContentType, string> = { word: "Words", phrase: "Phrases", sentence: "Sentences" };

export function GenerateTab({ api, language, voices, voicesError, retryVoices, voiceId, setVoiceId, contentType, setContentType, openBatch }: {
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
  const queryClient = useQueryClient();
  const [size, setSize] = useState<number>(25);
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

  // When a running batch updates, refresh the review list too.
  useEffect(() => {
    if (batches.dataUpdatedAt) void queryClient.invalidateQueries({ queryKey: ["review", "recordings"] });
  }, [batches.dataUpdatedAt, queryClient]);

  useEffect(() => { setConfirming(false); }, [language, voiceId, contentType]);

  const start = useMutation({
    mutationFn: () => {
      if (!voiceId) throw new Error("Choose a voice first.");
      return api.startBatch(size, language, voiceId, contentType);
    },
    onSuccess: (batch) => {
      setConfirming(false);
      setNotice({ kind: "ok", text: `Batch started with ${batch.total_selected || batch.requested_size} entries. New recordings show up under Review as they finish.` });
      void queryClient.invalidateQueries({ queryKey: ["review"] });
    },
    onError: (error) => { setConfirming(false); setNotice({ kind: "error", text: describeError(error) }); },
  });
  const cancel = useMutation({
    mutationFn: (id: string) => api.cancelBatch(id),
    onSuccess: () => { setNotice({ kind: "ok", text: "Batch stopped. Recordings made so far were kept." }); void queryClient.invalidateQueries({ queryKey: ["review"] }); },
    onError: (error) => setNotice({ kind: "error", text: describeError(error) }),
  });

  const remaining = summary.data?.remaining_eligible ?? 0;
  const canStart = Boolean(voiceId) && !running && remaining > 0 && !start.isPending;

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={summary.isRefetching || batches.isRefetching} onRefresh={() => { void summary.refetch(); void batches.refetch(); retryVoices(); }} tintColor={c.muted} />}
    >
      {notice ? <Notice kind={notice.kind} text={notice.text} onClose={() => setNotice(null)} /> : null}

      <Card>
        <Label bold size={17}>Voice for {languages[language]}</Label>
        {voicesError ? (
          <View style={{ gap: 8 }}>
            <Notice kind="error" text={describeError(voicesError)} />
            <Button label="Load voices again" onPress={retryVoices} />
          </View>
        ) : !voices ? <ActivityIndicator color={c.muted} />
          : voices.length === 0 ? <Label muted>No voices are available for this language.</Label>
          : (
            <View style={{ gap: 8 }}>
              {voices.map((voice) => (
                <VoiceRow key={voice.id} voice={voice} selected={voice.id === voiceId} onPress={() => setVoiceId(voice.id)} />
              ))}
            </View>
          )}
      </Card>

      <Card>
        <Label bold size={17}>What to record</Label>
        <View style={styles.wrap}>
          {contentTypes.map((type) => <Chip key={type} label={contentNames[type]} selected={type === contentType} onPress={() => setContentType(type)} />)}
        </View>
        {summary.isError ? <Notice kind="error" text={describeError(summary.error)} /> : (
          <View style={styles.row}>
            <Stat label="Need audio" value={summary.data ? remaining : "–"} />
            <Stat label="To review" value={summary.data?.pending ?? "–"} />
            <Stat label="Approved" value={summary.data?.approved ?? "–"} />
          </View>
        )}
      </Card>

      {running ? (
        <RunningBatch batch={running} cancelling={cancel.isPending} onCancel={() => cancel.mutate(running.id)} onOpen={() => openBatch(running)} />
      ) : (
        <Card>
          <Label bold size={17}>Start a batch</Label>
          {summary.data && remaining === 0 ? (
            <Label muted>Every {contentType} in {languages[language]} already has a recording with this voice.</Label>
          ) : (
            <>
              <Label muted size={14}>Picks entries that have no recording yet and makes audio for them. Each one costs Addis AI credit.</Label>
              <View style={styles.wrap}>
                {sizes.map((value) => <Chip key={value} label={`${value}`} selected={size === value} onPress={() => { setSize(value); setConfirming(false); }} />)}
              </View>
              {confirming ? (
                <View style={styles.row}>
                  <Button label="Cancel" onPress={() => setConfirming(false)} style={{ flex: 1 }} />
                  <Button label={`Make ${Math.min(size, remaining)}`} kind="primary" busy={start.isPending} onPress={() => start.mutate()} style={{ flex: 1 }} />
                </View>
              ) : (
                <Button label={voiceId ? `Generate ${Math.min(size, remaining || size)} with ${voiceName(voices, voiceId)}` : "Choose a voice first"} kind="primary" disabled={!canStart} onPress={() => setConfirming(true)} />
              )}
            </>
          )}
        </Card>
      )}

      <Card>
        <Label bold size={17}>Recent batches</Label>
        {batches.isPending ? <ActivityIndicator color={c.muted} />
          : batches.isError ? <Notice kind="error" text={describeError(batches.error)} />
          : batches.data.batches.length === 0 ? <Label muted>No batches yet for {languages[language]}.</Label>
          : batches.data.batches.slice(0, 15).map((batch) => <BatchRow key={batch.id} batch={batch} onOpen={() => openBatch(batch)} />)}
      </Card>
    </ScrollView>
  );
}

function voiceName(voices: Voice[] | undefined, id: string) {
  return voices?.find((voice) => voice.id === id)?.name ?? id;
}

function VoiceRow({ voice, selected, onPress }: { voice: Voice; selected: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Button
      label={selected ? `✓  ${voice.name}  (${voice.id})` : `${voice.name}  (${voice.id})`}
      kind={selected ? "primary" : "secondary"}
      onPress={onPress}
      style={{ alignItems: "flex-start", borderColor: selected ? c.action : c.line }}
    />
  );
}

function RunningBatch({ batch, cancelling, onCancel, onOpen }: { batch: Batch; cancelling: boolean; onCancel: () => void; onOpen: () => void }) {
  const c = usePalette();
  const target = batch.total_selected || batch.requested_size;
  const done = batch.generated_count + batch.failed_count;
  const percent = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0;
  return (
    <Card>
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <Label bold size={17}>Making audio…</Label>
        <ActivityIndicator color={c.muted} />
      </View>
      <Label muted size={14}>{`${batch.speaker_id} · ${done} of ${target} done${batch.failed_count ? ` · ${batch.failed_count} failed` : ""}`}</Label>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={{ height: 8, borderRadius: 4, backgroundColor: c.tint, overflow: "hidden" }}
      >
        <View style={{ width: `${percent}%`, height: "100%", backgroundColor: c.gold }} />
      </View>
      <View style={styles.row}>
        <Button label="Review as they come" onPress={onOpen} style={{ flex: 1 }} />
        <Button label="Stop batch" kind="danger" busy={cancelling} onPress={onCancel} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

function BatchRow({ batch, onOpen }: { batch: Batch; onOpen: () => void }) {
  const c = usePalette();
  const when = batch.created_at ? new Date(batch.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 10, gap: 6 }}>
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <Label bold size={14}>{`${when}  ·  ${batch.speaker_id}${batch.content_type ? `  ·  ${batch.content_type}` : ""}`}</Label>
        <Label muted size={13}>{batch.status}</Label>
      </View>
      <Label muted size={13}>{`${batch.pending_review} to review · ${batch.approved} approved · ${batch.rejected} rejected${batch.failed ? ` · ${batch.failed} failed` : ""}`}</Label>
      <Button label="Review this batch" onPress={onOpen} style={{ minHeight: 38 }} />
    </View>
  );
}
