import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { describeError, type AdminApi } from "./api";

type Playback = {
  /** Recording loaded in the player, if any. */
  currentId: string | null;
  loadingId: string | null;
  playing: boolean;
  /** Seconds, for the loaded recording. */
  position: number;
  duration: number;
  error: { id: string; text: string } | null;
  /** Play or pause a recording from the start (or resume it). */
  toggle: (id: string) => void;
  /** Play part of a recording, stopping at `to` seconds. */
  playRange: (id: string, from: number, to: number | null) => void;
  seek: (seconds: number) => void;
  stop: () => void;
};

const PlaybackContext = createContext<Playback | null>(null);
const URL_LIFETIME_MS = 4 * 60_000;

/** One shared player for the whole app, so starting a clip stops any other. */
export function PlaybackProvider({ api, children }: { api: AdminApi; children: ReactNode }) {
  const player = useAudioPlayer(null, { updateInterval: 50 });
  const status = useAudioPlayerStatus(player);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<Playback["error"]>(null);
  const pending = useRef<{ from: number; to: number | null } | null>(null);
  const stopAt = useRef<number | null>(null);
  const urls = useRef(new Map<string, { url: string; at: number }>());

  // Start a newly loaded clip once it's ready.
  useEffect(() => {
    if (!pending.current || !status.isLoaded) return;
    const { from, to } = pending.current;
    pending.current = null;
    setLoadingId(null);
    stopAt.current = to;
    void (async () => {
      if (from > 0) await player.seekTo(from);
      player.play();
    })();
  }, [status.isLoaded, player]);

  // Stop a range at its end.
  useEffect(() => {
    if (stopAt.current !== null && status.playing && status.currentTime >= stopAt.current) {
      player.pause();
      stopAt.current = null;
    }
  }, [status.currentTime, status.playing, player]);

  const load = useCallback(async (id: string) => {
    const cached = urls.current.get(id);
    if (cached && Date.now() - cached.at < URL_LIFETIME_MS) return cached.url;
    const { url } = await api.audioUrl(id);
    urls.current.set(id, { url, at: Date.now() });
    return url;
  }, [api]);

  const playRange = useCallback((id: string, from: number, to: number | null) => {
    setError(null);
    if (id === currentId && status.isLoaded && !loadingId) {
      stopAt.current = to;
      void (async () => {
        await player.seekTo(from);
        player.play();
      })();
      return;
    }
    player.pause();
    setCurrentId(id);
    setLoadingId(id);
    load(id).then((url) => {
      pending.current = { from, to };
      player.replace({ uri: url });
    }).catch((cause) => {
      setLoadingId(null);
      setCurrentId(null);
      setError({ id, text: describeError(cause) });
    });
  }, [currentId, status.isLoaded, loadingId, player, load]);

  const toggle = useCallback((id: string) => {
    if (id === currentId && status.isLoaded && !loadingId) {
      if (status.playing) { player.pause(); stopAt.current = null; return; }
      const finished = status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.05);
      playRange(id, finished ? 0 : status.currentTime, null);
      return;
    }
    playRange(id, 0, null);
  }, [currentId, status.isLoaded, status.playing, status.didJustFinish, status.duration, status.currentTime, loadingId, player, playRange]);

  const seek = useCallback((seconds: number) => { void player.seekTo(seconds); }, [player]);
  const stop = useCallback(() => { player.pause(); stopAt.current = null; pending.current = null; setLoadingId(null); }, [player]);

  const value = useMemo<Playback>(() => ({
    currentId, loadingId, error, toggle, playRange, seek, stop,
    playing: status.playing,
    position: currentId ? status.currentTime : 0,
    duration: currentId && status.isLoaded ? status.duration : 0,
  }), [currentId, loadingId, error, toggle, playRange, seek, stop, status.playing, status.currentTime, status.duration, status.isLoaded]);

  return <PlaybackContext.Provider value={value}>{children}</PlaybackContext.Provider>;
}

export function usePlayback(): Playback {
  const value = use(PlaybackContext);
  if (!value) throw new Error("usePlayback needs a PlaybackProvider.");
  return value;
}
