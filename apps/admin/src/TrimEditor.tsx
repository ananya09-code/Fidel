import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { describeError, type AdminApi, type Recording } from "./api";
import { Button, Label, styles, usePalette } from "./ui";
import { clampTrim, MIN_TRIM, trimIsValid } from "./trim";

const STEP = 0.05;

/**
 * Touch-first trim: play the clip and tap "Start here" / "End here" at the
 * right moment, then nudge each edge by 0.05 s and preview the selection.
 */
export function TrimEditor({ api, recording, saving, onSave, onCancel }: {
  api: AdminApi;
  recording: Recording;
  saving: boolean;
  onSave: (startMs: number, endMs: number) => void;
  onCancel: () => void;
}) {
  const c = usePalette();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const player = useAudioPlayer(url ? { uri: url } : null, { updateInterval: 50 });
  const status = useAudioPlayerStatus(player);
  const known = (recording.duration_ms ?? 0) / 1000;
  const duration = status.duration > 0 ? status.duration : known;
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(known);
  const stopAt = useRef<number | null>(null);
  const endTouched = useRef(false);

  useEffect(() => {
    let active = true;
    api.audioUrl(recording.id)
      .then(({ url: next }) => { if (active) setUrl(next); })
      .catch((cause) => { if (active) setError(describeError(cause)); });
    return () => { active = false; };
  }, [api, recording.id]);

  // Once the real length is known, use it as the default end.
  useEffect(() => {
    if (status.duration > 0 && !endTouched.current) setEnd(status.duration);
  }, [status.duration]);

  // Stop a selection preview at its end.
  useEffect(() => {
    if (stopAt.current !== null && status.playing && status.currentTime >= stopAt.current) {
      player.pause();
      stopAt.current = null;
    }
  }, [status.currentTime, status.playing, player]);

  useEffect(() => () => { try { player.pause(); } catch { /* already released */ } }, [player]);

  async function playFrom(from: number, until: number | null) {
    if (status.playing) { player.pause(); stopAt.current = null; return; }
    stopAt.current = until;
    await player.seekTo(from);
    player.play();
  }

  function update(nextStart: number, nextEnd: number) {
    const next = clampTrim(nextStart, nextEnd, duration);
    setStart(next.start);
    setEnd(next.end);
  }
  function setEndValue(value: number) { endTouched.current = true; update(start, value); }

  const now = status.currentTime;
  const ready = Boolean(url) && status.isLoaded && duration > 0;
  const valid = ready && trimIsValid(start, end, duration);
  const pct = (value: number) => `${duration > 0 ? Math.max(0, Math.min(100, (value / duration) * 100)) : 0}%` as const;

  return (
    <View style={{ gap: 12, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 12 }}>
      <Label bold>Keep the part you want</Label>
      <Label muted size={13}>Saving publishes the trimmed clip right away. The original stays in history.</Label>
      {error ? <Label size={13} style={{ color: c.error }}>{error}</Label> : null}

      <View
        accessible
        accessibilityLabel={`Keeping ${start.toFixed(2)} to ${end.toFixed(2)} seconds of ${duration.toFixed(2)}`}
        style={{ height: 36, borderRadius: 8, backgroundColor: c.tint, overflow: "hidden", justifyContent: "center" }}
      >
        <View style={{ position: "absolute", top: 0, bottom: 0, left: pct(start), width: pct(Math.max(0, end - start)), backgroundColor: c.gold, opacity: 0.55 }} />
        <View style={{ position: "absolute", top: 0, bottom: 0, width: 2, left: pct(now), backgroundColor: c.ink }} />
      </View>
      <Label muted size={13}>{`Keeping ${(end - start).toFixed(2)}s of ${duration.toFixed(2)}s  ·  playhead ${now.toFixed(2)}s`}</Label>

      <Edge
        label="Start"
        value={start}
        disabled={!ready || saving}
        onMinus={() => update(start - STEP, end)}
        onPlus={() => update(Math.min(start + STEP, end - MIN_TRIM), end)}
        onMark={() => update(Math.min(now, end - MIN_TRIM), end)}
      />
      <Edge
        label="End"
        value={end}
        disabled={!ready || saving}
        onMinus={() => setEndValue(Math.max(end - STEP, start + MIN_TRIM))}
        onPlus={() => setEndValue(end + STEP)}
        onMark={() => setEndValue(Math.max(now, start + MIN_TRIM))}
      />

      <View style={styles.row}>
        <Button label={status.playing ? "Pause" : "Play all"} disabled={!ready} onPress={() => void playFrom(0, null)} style={{ flex: 1 }} />
        <Button label={status.playing ? "Pause" : "Preview"} disabled={!ready} onPress={() => void playFrom(start, end)} style={{ flex: 1 }} />
      </View>
      <View style={styles.row}>
        <Button label="Cancel" disabled={saving} onPress={onCancel} style={{ flex: 1 }} />
        <Button
          label="Save trim"
          kind="primary"
          busy={saving}
          disabled={!valid}
          onPress={() => { player.pause(); onSave(Math.round(start * 1000), Math.round(end * 1000)); }}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

function Edge({ label, value, disabled, onMinus, onPlus, onMark }: {
  label: string; value: number; disabled: boolean; onMinus: () => void; onPlus: () => void; onMark: () => void;
}) {
  return (
    <View style={styles.row}>
      <Label bold size={14} style={{ width: 92 }}>{`${label} ${value.toFixed(2)}s`}</Label>
      <Button label="−" disabled={disabled} onPress={onMinus} style={{ width: 46, paddingHorizontal: 0 }} accessibilityHint={`Moves the ${label.toLowerCase()} earlier`} />
      <Button label="+" disabled={disabled} onPress={onPlus} style={{ width: 46, paddingHorizontal: 0 }} accessibilityHint={`Moves the ${label.toLowerCase()} later`} />
      <Button label={`${label} here`} disabled={disabled} onPress={onMark} style={{ flex: 1 }} accessibilityHint={`Sets the ${label.toLowerCase()} to the playhead`} />
    </View>
  );
}
