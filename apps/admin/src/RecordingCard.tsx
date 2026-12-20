import { useState } from "react";
import { TextInput, View } from "react-native";
import { englishMeaning, type AdminApi, type Recording } from "./api";
import { usePlayback } from "./audio";
import { TrimEditor } from "./TrimEditor";
import { Button, Card, Label, fonts, styles, usePalette } from "./ui";

export type CardAction = "approve" | "reject" | "regenerate" | "retry" | "trim";

const statusNames: Record<string, string> = {
  pending: "Waiting for review", approved: "Approved", rejected: "Rejected", failed: "Generation failed",
};

export function RecordingCard({ api, recording, busy, onAction, onTrim }: {
  api: AdminApi;
  recording: Recording;
  busy: boolean;
  onAction: (recording: Recording, action: CardAction, reason?: string) => void;
  onTrim: (recording: Recording, startMs: number, endMs: number) => Promise<boolean>;
}) {
  const c = usePalette();
  const playback = usePlayback();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [trimming, setTrimming] = useState(false);
  const canTrim = recording.status === "approved" && !recording.superseded_at && recording.has_audio;
  const meaning = englishMeaning(recording);
  const isCurrent = playback.currentId === recording.id;
  const loading = playback.loadingId === recording.id;
  const playing = isCurrent && playback.playing && !loading;
  const failed = recording.status === "failed";
  const statusColor = recording.status === "approved" ? c.success : recording.status === "pending" ? c.muted : c.error;

  return (
    <Card>
      <View style={[styles.row, { alignItems: "flex-start" }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Label style={{ fontFamily: fonts.ethiopic, fontSize: 24, lineHeight: 36 }}>{recording.text}</Label>
          {recording.transliteration ? <Label muted size={14}>{recording.transliteration}</Label> : null}
          {meaning ? <Label size={15}>{meaning}</Label> : null}
        </View>
        {recording.has_audio ? (
          <Button
            label={loading ? "…" : playing ? "Pause" : "Play"}
            kind="primary"
            busy={loading}
            onPress={() => playback.toggle(recording.id)}
            style={{ minWidth: 84 }}
          />
        ) : null}
      </View>

      <Label size={13} style={{ color: statusColor, fontFamily: fonts.bold }}>
        {statusNames[recording.status] ?? recording.status}
        <Label muted size={13}>{`  ·  ${recording.speaker_id ?? "no voice"}  ·  try ${recording.attempt}${recording.content_type ? `  ·  ${recording.content_type}` : ""}`}</Label>
      </Label>
      {failed && recording.generation_error ? <Label size={13} style={{ color: c.error }}>{recording.generation_error}</Label> : null}
      {recording.status === "rejected" && recording.rejection_reason ? <Label muted size={13}>Reason: {recording.rejection_reason}</Label> : null}
      {playback.error?.id === recording.id ? <Label size={13} style={{ color: c.error }}>{playback.error.text}</Label> : null}

      {trimming ? (
        <TrimEditor
          api={api}
          recording={recording}
          saving={busy}
          onCancel={() => setTrimming(false)}
          onSave={(startMs, endMs) => { void onTrim(recording, startMs, endMs).then((ok) => { if (ok) setTrimming(false); }); }}
        />
      ) : rejecting ? (
        <View style={{ gap: 8 }}>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="What was wrong? (optional)"
            placeholderTextColor={c.muted}
            accessibilityLabel="Reason for rejecting"
            style={{ borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 12, color: c.ink, fontFamily: fonts.body, fontSize: 15 }}
          />
          <View style={styles.row}>
            <Button label="Cancel" onPress={() => setRejecting(false)} style={{ flex: 1 }} />
            <Button
              label="Reject"
              kind="danger"
              busy={busy}
              onPress={() => { onAction(recording, "reject", reason); setRejecting(false); setReason(""); }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          {recording.status !== "approved" && recording.has_audio ? (
            <Button label="Approve" kind="primary" busy={busy} onPress={() => onAction(recording, "approve")} style={{ flex: 1 }} />
          ) : null}
          {recording.status !== "rejected" && !failed ? (
            <Button label="Reject" kind="danger" disabled={busy} onPress={() => setRejecting(true)} style={{ flex: 1 }} />
          ) : null}
          {canTrim ? (
            <Button label="Trim" disabled={busy} onPress={() => { playback.stop(); setTrimming(true); }} style={{ flex: 1 }} />
          ) : null}
          <Button
            label={failed ? "Try again" : "Regenerate"}
            disabled={busy}
            busy={busy && failed}
            onPress={() => onAction(recording, failed ? "retry" : "regenerate")}
            style={{ flex: 1 }}
            accessibilityHint={failed ? "Tries generating this recording again" : "Makes a new recording of this entry with the same voice"}
          />
        </View>
      )}
    </Card>
  );
}
