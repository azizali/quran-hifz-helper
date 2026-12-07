import { useCallback, useEffect, type MutableRefObject, type RefObject } from "react";
import type { TrackUrl } from "../../../_main/types";
import { surahs } from "../../../_main/config";
import { getActiveAyatNumber, getTrackSurahNumber } from "../../utils";
import type { TrackOffset } from "./types";

type UseMediaSessionParams = {
  artistName: string;
  audioPlayerRef: RefObject<HTMLAudioElement | null>;
  intentToPlayRef: MutableRefObject<boolean>;
  activeTrackUrlRef: MutableRefObject<TrackUrl>;
  trackOffsetsRef: MutableRefObject<TrackOffset[]>;
  startPlaybackRef: MutableRefObject<() => void>;
  seekToTrackRef: MutableRefObject<(trackUrl: TrackUrl) => void>;
  setIsPlaying: (isPlaying: boolean) => void;
};

export function useMediaSession({
  artistName,
  audioPlayerRef,
  intentToPlayRef,
  activeTrackUrlRef,
  trackOffsetsRef,
  startPlaybackRef,
  seekToTrackRef,
  setIsPlaying,
}: UseMediaSessionParams) {
  const setPlaybackState = useCallback((state: MediaSessionPlaybackState) => {
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = state;
    }
  }, []);

  // The title is read from the track itself (its surah and ayah are in the
  // URL), never from what the screen had selected when a callback was made.
  // A car or lock screen then always names the ayah that is playing.
  const updateMediaSessionMetadata = useCallback((trackUrl?: TrackUrl) => {
    if (!("mediaSession" in navigator)) return;

    const currentTrackUrl = trackUrl || activeTrackUrlRef.current;
    const surah = surahs[getTrackSurahNumber(currentTrackUrl) - 1];
    if (!surah) return;
    const title = `${surah.name} - Ayat ${getActiveAyatNumber(currentTrackUrl)} / ${surah.numberOfAyats}`;

    const current = navigator.mediaSession.metadata;
    if (current?.title === title && current.artist === artistName) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      album: surah.name,
      artist: artistName,
    });
  }, [artistName, activeTrackUrlRef]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;

    navigator.mediaSession.setActionHandler("play", () => {
      startPlaybackRef.current();
    });

    navigator.mediaSession.setActionHandler("pause", () => {
      intentToPlayRef.current = false;
      audioPlayerRef.current?.pause();
      setIsPlaying(false);
      setPlaybackState("paused");
    });

    navigator.mediaSession.setActionHandler("nexttrack", () => {
      const offsets = trackOffsetsRef.current;
      const currentUrl = activeTrackUrlRef.current;
      const index = offsets.findIndex((offset) => offset.trackUrl === currentUrl);

      if (index >= 0 && index < offsets.length - 1) {
        seekToTrackRef.current(offsets[index + 1].trackUrl);
      }
    });

    navigator.mediaSession.setActionHandler("previoustrack", () => {
      const offsets = trackOffsetsRef.current;
      const currentUrl = activeTrackUrlRef.current;
      const index = offsets.findIndex((offset) => offset.trackUrl === currentUrl);

      if (index > 0) {
        seekToTrackRef.current(offsets[index - 1].trackUrl);
      }
    });

    return () => {
      navigator.mediaSession.setActionHandler("play", null);
      navigator.mediaSession.setActionHandler("pause", null);
      navigator.mediaSession.setActionHandler("nexttrack", null);
      navigator.mediaSession.setActionHandler("previoustrack", null);
    };
  }, [
    audioPlayerRef,
    intentToPlayRef,
    activeTrackUrlRef,
    trackOffsetsRef,
    startPlaybackRef,
    seekToTrackRef,
    setIsPlaying,
    setPlaybackState,
  ]);

  return {
    setPlaybackState,
    updateMediaSessionMetadata,
  };
}
