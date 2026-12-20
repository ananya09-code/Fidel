import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { describeError, englishMeaning, type AdminApi, type Recording } from "./api";
import { usePlayback } from "./audio";
import { Timeline } from "./Timeline";
import { fonts, radius, space, usePalette } from "./theme";
import { clampTrim, MIN_TRIM, trimIsValid } from "./trim";
import { Banner, Button, IconButton, StatusDot, T, Word, formatSeconds } from "./ui";

const statusNames: Record<string, string> = {
  pending: "Waiting for review", approved: "Approved", rejected: "Rejected", failed: "Generation failed",
};
const STEP = 0.05;

type Mode = "view" | "trim" | "reject";

/**
 * Full-screen review of one recording at a time. Approve or reject moves on
 * to the next one, so a whole batch can be reviewed in one pass. Pending
 * recordings can be trimmed before they are approved.
 */
export function RecordingSheet({ api, queue, startIndex, onClose }: {
  api: AdminApi;
  queue: Recording[];
  startIndex: number;
  onClose: () => void;
}) {
  const c = usePalette();
  const client = useQueryClient();
  const playback = usePlayback();
  const [items, setItems] = useState(queue);
  const [index, setIndex] = useState(startIndex);
  const [mode, setMode] = useState<Mode>("view");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [reason, setReason] = useState("");
  const recording = items[index];
  const knownDuration = (recording?.duration_ms ?? 0) / 1000;
  const loaded = playback.currentId === recording?.id;
  const duration = loaded && playback.duration > 0 ? playback.duration : knownDuration;
  const [trim, setTrim] = useState({ start: 0, end: knownDuration });

  useEffect(() => {
    setMode("view");
    setReason("");
    setTrim({ start: 0, end: (items[index]?.duration_ms ?? 0) / 1000 });
  }, [index, items]);

  // When the real length is known, make it the default end of the trim.
  useEffect(() => {
    if (loaded && playback.duration > 0 && mode !== "trim") setTrim({ start: 0, end: playback.duration });
  }, [loaded, playback.duration, mode]);

  useEffect(() => () => playback.stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!recording) return null;
  const meaning = englishMeaning(recording);
  const position = loaded ? playback.position : 0;
  const playing = loaded && playback.playing;
  const loading = playback.loadingId === recording.id;
  const isPending = recording.status === "pending";
  const isFailed = recording.status === "failed";
  const canTrim = (isPending || recording.status === "approved") && recording.has_audio && !recording.superseded_at;
  const trimValid = duration > 0 && trimIsValid(trim.start, trim.end, duration);

  function refresh() {
    void client.invalidateQueries({ queryKey: ["review"] });
  }

  function replaceCurrent(next: Recording) {
    setItems((list) => list.map((item, i) => (i === index ? next : item)));
  }

  function advance() {
    playback.stop();
    if (index < items.length - 1) setIndex(index + 1);
    else onClose();
  }

  async function run(label: string, work: () => Promise<void>) {
    setBusy(label);
    setNotice(null);
    try {
      await work();
      refresh();
    } catch (error) {
      setNotice({ kind: "error", text: describeError(error) });
    } finally {
      setBusy(null);
    }
  }

  const approve = () => run("approve", async () => {
    const { recording: next } = await api.approve(recording.id);
    replaceCurrent(next);
    advance();
  });
  const reject = () => run("reject", async () => {
    const { recording: next } = await api.reject(recording.id, reason);
    replaceCurrent(next);
    advance();
  });
  const regenerate = () => run("regenerate", async () => {
    if (isFailed) await api.retry([recording.id]);
    else await api.regenerate(recording.id);
    setNotice({ kind: "ok", text: "A new take is being made with the same voice. It replaces this one under Review when it's ready." });
  });
  const saveTrim = (thenApprove: boolean) => run(thenApprove ? "trim-approve" : "trim", async () => {
    playback.stop();
    const { recording: trimmed } = await api.trim(recording.id, Math.round(trim.start * 1000), Math.round(trim.end * 1000));
    if (thenApprove) {
      const { recording: approved } = await api.approve(trimmed.id);
      replaceCurrent(approved);
      advance();
      return;
    }
    replaceCurrent(trimmed);
    setMode("view");
    setNotice({ kind: "ok", text: trimmed.status === "approved" ? "Trim published. The original is kept in history." : "Trim saved. Listen once more, then approve it." });
  });

  function setEdges(start: number, end: number) {
    setTrim(clampTrim(start, end, duration));
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "bottom", "left", "right"]}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm, height: 56 }}>
            <IconButton icon="close" label="Close" onPress={onClose} />
            <T kind="label" color={c.muted} style={{ flex: 1, textAlign: "center", fontVariant: ["tabular-nums"] }}>{`${index + 1} of ${items.length}`}</T>
            <IconButton icon="back" label="Previous recording" disabled={index === 0} onPress={() => { playback.stop(); setIndex(index - 1); }} />
            <View style={{ transform: [{ scaleX: -1 }] }}>
              <IconButton icon="back" label="Next recording" disabled={index >= items.length - 1} onPress={() => { playback.stop(); setIndex(index + 1); }} />
            </View>
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.xl, gap: space.xl }} keyboardShouldPersistTaps="handled">
            <View style={{ gap: space.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <StatusDot status={recording.status} />
                <T kind="label" color={c.inkSoft}>{statusNames[recording.status] ?? recording.status}</T>
              </View>
              <Word text={recording.text} size={40} />
              {recording.transliteration ? <T kind="body" color={c.muted}>{recording.transliteration}</T> : null}
              {meaning ? <T kind="headline" color={c.inkSoft} style={{ fontFamily: fonts.regular }}>{meaning}</T> : null}
              <T kind="caption" color={c.muted} style={{ marginTop: 4 }}>
                {[recording.speaker_id, `take ${recording.attempt}`, recording.content_type, knownDuration ? formatSeconds(knownDuration) : null].filter(Boolean).join("  ·  ")}
              </T>
            </View>

            {isFailed ? (
              <Banner kind="error" text={recording.generation_error ?? "Addis AI couldn't make this recording."} />
            ) : recording.has_audio ? (
              <View style={{ gap: space.sm }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                  <IconButton
                    icon={playing ? "pause" : "play"}
                    label={playing ? "Pause" : mode === "trim" ? "Play the kept part" : "Play"}
                    tone="filled"
                    size={60}
                    busy={loading}
                    onPress={() => {
                      if (playing) { playback.stop(); return; }
                      if (mode === "trim") playback.playRange(recording.id, trim.start, trim.end);
                      else playback.toggle(recording.id);
                    }}
                  />
                  <View style={{ flex: 1 }}>
                    <Timeline
                      duration={duration}
                      position={position}
                      trimming={mode === "trim"}
                      start={trim.start}
                      end={trim.end}
                      onSeek={(s) => (loaded ? playback.seek(s) : playback.playRange(recording.id, s, null))}
                      onChange={setEdges}
                    />
                  </View>
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between", paddingLeft: 72 }}>
                  <T kind="caption" color={c.muted} style={{ fontVariant: ["tabular-nums"] }}>{mode === "trim" ? `From ${formatSeconds(trim.start)}` : formatSeconds(position)}</T>
                  {mode === "trim" ? <T kind="caption" color={c.accent} style={{ fontFamily: fonts.semibold, fontVariant: ["tabular-nums"] }}>{`Keeping ${formatSeconds(Math.max(0, trim.end - trim.start))}`}</T> : null}
                  <T kind="caption" color={c.muted} style={{ fontVariant: ["tabular-nums"] }}>{mode === "trim" ? `to ${formatSeconds(trim.end)}` : formatSeconds(duration)}</T>
                </View>
                {playback.error?.id === recording.id ? <Banner kind="error" text={playback.error.text} /> : null}
              </View>
            ) : null}

            {mode === "trim" ? (
              <View style={{ gap: space.md, backgroundColor: c.surface, borderRadius: radius.lg, padding: space.lg }}>
                <T kind="bodyStrong">Drag the gold edges, or fine-tune them here</T>
                <EdgeRow
                  label="Start"
                  onEarlier={() => setEdges(trim.start - STEP, trim.end)}
                  onLater={() => setEdges(Math.min(trim.start + STEP, trim.end - MIN_TRIM), trim.end)}
                  onMark={() => setEdges(Math.min(position, trim.end - MIN_TRIM), trim.end)}
                />
                <EdgeRow
                  label="End"
                  onEarlier={() => setEdges(trim.start, Math.max(trim.end - STEP, trim.start + MIN_TRIM))}
                  onLater={() => setEdges(trim.start, trim.end + STEP)}
                  onMark={() => setEdges(trim.start, Math.max(position, trim.start + MIN_TRIM))}
                />
                <T kind="caption" color={c.muted}>
                  {isPending ? "The trim is saved as a new take and stays in review until you approve it." : "Saving publishes the trim right away. The original stays in history."}
                </T>
              </View>
            ) : null}

            {mode === "reject" ? (
              <View style={{ gap: space.sm }}>
                <T kind="bodyStrong">What was wrong?</T>
                <TextInput
                  value={reason}
                  onChangeText={setReason}
                  autoFocus
                  placeholder="Optional, e.g. cut off at the end"
                  placeholderTextColor={c.muted}
                  accessibilityLabel="Reason for rejecting"
                  style={{ minHeight: 52, borderRadius: radius.md, backgroundColor: c.surface, paddingHorizontal: space.lg, color: c.ink, fontFamily: fonts.regular, fontSize: 15 }}
                />
              </View>
            ) : null}

            {notice ? <Banner kind={notice.kind} text={notice.text} onClose={() => setNotice(null)} /> : null}
          </ScrollView>

          <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, gap: space.sm, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.bg }}>
            {mode === "trim" ? (
              <>
                {isPending ? (
                  <Button label="Save trim and approve" icon="check" busy={busy === "trim-approve"} disabled={!trimValid || busy !== null} onPress={() => void saveTrim(true)} />
                ) : null}
                <View style={{ flexDirection: "row", gap: space.sm }}>
                  <Button label="Cancel" kind="outline" disabled={busy !== null} onPress={() => setMode("view")} style={{ flex: 1 }} />
                  <Button label="Save trim" kind={isPending ? "tonal" : "filled"} busy={busy === "trim"} disabled={!trimValid || busy !== null} onPress={() => void saveTrim(false)} style={{ flex: 1 }} />
                </View>
              </>
            ) : mode === "reject" ? (
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Button label="Cancel" kind="outline" disabled={busy !== null} onPress={() => setMode("view")} style={{ flex: 1 }} />
                <Button label="Reject" kind="danger" busy={busy === "reject"} onPress={() => void reject()} style={{ flex: 1 }} />
              </View>
            ) : isFailed ? (
              <Button label="Try again" busy={busy === "regenerate"} onPress={() => void regenerate()} />
            ) : (
              <>
                <View style={{ flexDirection: "row", gap: space.sm }}>
                  {canTrim ? <Button label="Trim" kind="text" compact onPress={() => { playback.stop(); setMode("trim"); }} style={{ flex: 1 }} /> : null}
                  <Button label="New take" kind="text" compact busy={busy === "regenerate"} disabled={busy !== null} onPress={() => void regenerate()} style={{ flex: 1 }} accessibilityHint="Makes this recording again with the same voice" />
                </View>
                <View style={{ flexDirection: "row", gap: space.sm }}>
                  {recording.status !== "rejected" ? (
                    <Button label="Reject" kind="danger" disabled={busy !== null} onPress={() => setMode("reject")} style={{ flex: 1 }} />
                  ) : null}
                  {recording.status !== "approved" ? (
                    <Button label="Approve" icon="check" busy={busy === "approve"} disabled={busy !== null} onPress={() => void approve()} style={{ flex: 2 }} />
                  ) : null}
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function EdgeRow({ label, onEarlier, onLater, onMark }: { label: string; onEarlier: () => void; onLater: () => void; onMark: () => void }) {
  const c = usePalette();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
      <T kind="label" color={c.inkSoft} style={{ width: 44 }}>{label}</T>
      <Button label="−0.05" kind="outline" compact onPress={onEarlier} accessibilityHint={`Moves the ${label.toLowerCase()} earlier`} />
      <Button label="+0.05" kind="outline" compact onPress={onLater} accessibilityHint={`Moves the ${label.toLowerCase()} later`} />
      <Button label="At playhead" kind="tonal" compact onPress={onMark} style={{ flex: 1 }} accessibilityHint={`Sets the ${label.toLowerCase()} to where playback is`} />
    </View>
  );
}

