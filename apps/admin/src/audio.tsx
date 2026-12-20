import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { describeError, type AdminApi } from "./api";

type Playback = {
  /** Recording currently loaded, if any. */
  currentId: string | null;
  playing: boolean;
  loadingId: string | null;
  error: { id: string; text: string } | null;
  toggle: (id: string) => void;
  stop: () => void;
};

const PlaybackContext = createContext<Playback | null>(null);

/** One shared player, so starting a clip stops the previous one. */
export function PlaybackProvider({ api, children }: { api: AdminApi; children: ReactNode }) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<Playback["error"]>(null);
  const [wantPlay, setWantPlay] = useState(false);

  // Start as soon as a newly loaded clip is ready.
  useEffect(() => {
    if (wantPlay && status.isLoaded) {
      setWantPlay(false);
      setLoadingId(null);
      player.play();
    }
  }, [wantPlay, status.isLoaded, player]);

  const toggle = useCallback((id: string) => {
    setError(null);
    if (id === currentId && !loadingId) {
      if (status.playing) { player.pause(); return; }
      const finished = status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.05);
      void (async () => {
        if (finished) await player.seekTo(0);
        player.play();
      })();
      return;
    }
    player.pause();
    setCurrentId(id);
    setLoadingId(id);
    // Presigned links expire, so ask for a fresh one on each new clip.
    api.audioUrl(id).then(({ url }) => {
      player.replace({ uri: url });
      setWantPlay(true);
    }).catch((cause) => {
      setLoadingId(null);
      setCurrentId(null);
      setError({ id, text: describeError(cause) });
    });
  }, [api, currentId, loadingId, player, status.currentTime, status.didJustFinish, status.duration, status.playing]);

  const stop = useCallback(() => { player.pause(); setWantPlay(false); setLoadingId(null); }, [player]);

  const value = useMemo<Playback>(() => ({
    currentId, playing: status.playing, loadingId, error, toggle, stop,
  }), [currentId, status.playing, loadingId, error, toggle, stop]);

  return <PlaybackContext.Provider value={value}>{children}</PlaybackContext.Provider>;
}

export function usePlayback(): Playback {
  const value = useContext(PlaybackContext);
  if (!value) throw new Error("usePlayback needs a PlaybackProvider.");
  return value;
}
