import { useMemo, useRef, useState } from "react";
import { PanResponder, View, type GestureResponderEvent } from "react-native";
import { radius, usePalette } from "./theme";
import { clampTrim, MIN_TRIM } from "./trim";

const HANDLE = 44;

/**
 * The clip as a horizontal track. While playing it shows progress; tap to
 * seek. In trim mode the kept part is highlighted and both edges can be
 * dragged with a thumb.
 */
export function Timeline({ duration, position, trimming, start, end, onSeek, onChange }: {
  duration: number;
  position: number;
  trimming: boolean;
  start: number;
  end: number;
  onSeek: (seconds: number) => void;
  onChange: (start: number, end: number) => void;
}) {
  const c = usePalette();
  const [width, setWidth] = useState(0);
  const latest = useRef({ start, end, duration, width });
  latest.current = { start, end, duration, width };
  const dragStart = useRef(0);

  const toSeconds = (x: number) => (latest.current.width > 0 ? (x / latest.current.width) * latest.current.duration : 0);
  const toX = (seconds: number) => (duration > 0 ? (seconds / duration) * width : 0);

  const makeHandle = (edge: "start" | "end") => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { dragStart.current = edge === "start" ? latest.current.start : latest.current.end; },
    onPanResponderMove: (_event, gesture) => {
      const { start: s, end: e, duration: d } = latest.current;
      const moved = dragStart.current + toSeconds(gesture.dx);
      const next = edge === "start"
        ? clampTrim(Math.min(moved, e - MIN_TRIM), e, d)
        : clampTrim(s, Math.max(moved, s + MIN_TRIM), d);
      onChange(next.start, next.end);
    },
  });
  // Recreated only when the handler changes; positions are read from the ref.
  const startPan = useMemo(() => makeHandle("start"), [onChange]); // eslint-disable-line react-hooks/exhaustive-deps
  const endPan = useMemo(() => makeHandle("end"), [onChange]); // eslint-disable-line react-hooks/exhaustive-deps

  function tap(event: GestureResponderEvent) {
    if (trimming || duration <= 0) return;
    onSeek(Math.max(0, Math.min(duration, toSeconds(event.nativeEvent.locationX))));
  }

  const playX = toX(Math.min(position, duration));
  const startX = toX(start);
  const endX = toX(end);

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => !trimming}
      onResponderRelease={tap}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={trimming ? `Keeping ${start.toFixed(2)} to ${end.toFixed(2)} seconds` : `Played ${position.toFixed(1)} of ${duration.toFixed(1)} seconds`}
      style={{ height: 64, justifyContent: "center" }}
    >
      <View style={{ height: 40, borderRadius: radius.sm, backgroundColor: c.sunken, overflow: "hidden" }}>
        {!trimming ? <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: playX, backgroundColor: c.primarySoft }} /> : null}
        {trimming ? (
          <>
            <View style={{ position: "absolute", left: startX, width: Math.max(0, endX - startX), top: 0, bottom: 0, backgroundColor: c.accentSoft }} />
            <View style={{ position: "absolute", left: startX, width: Math.max(0, endX - startX), top: 0, height: 3, backgroundColor: c.accent }} />
            <View style={{ position: "absolute", left: startX, width: Math.max(0, endX - startX), bottom: 0, height: 3, backgroundColor: c.accent }} />
          </>
        ) : null}
      </View>
      {width > 0 ? <View pointerEvents="none" style={{ position: "absolute", left: playX - 1, top: 6, bottom: 6, width: 2, borderRadius: 1, backgroundColor: c.ink }} /> : null}
      {trimming && width > 0 ? (
        <>
          <Handle x={startX} color={c.accent} pan={startPan.panHandlers} label="Start of the kept part" />
          <Handle x={endX} color={c.accent} pan={endPan.panHandlers} label="End of the kept part" />
        </>
      ) : null}
    </View>
  );
}

function Handle({ x, color, pan, label }: { x: number; color: string; pan: object; label: string }) {
  return (
    <View
      {...pan}
      accessibilityLabel={label}
      hitSlop={8}
      style={{ position: "absolute", left: x - HANDLE / 2, top: 0, width: HANDLE, height: 64, alignItems: "center", justifyContent: "center" }}
    >
      <View style={{ width: 14, height: 52, borderRadius: 7, backgroundColor: color, alignItems: "center", justifyContent: "center", boxShadow: "0 1px 4px rgba(0,0,0,0.25)" }}>
        <View style={{ width: 2, height: 18, borderRadius: 1, backgroundColor: "rgba(255,255,255,0.85)" }} />
      </View>
    </View>
  );
}
