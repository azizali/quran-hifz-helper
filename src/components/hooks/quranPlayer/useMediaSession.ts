import { useCallback, useEffect, type MutableRefObject, type RefObject } from "react";
import type { TrackObject, TrackUrl } from "../../../_main/types";
import { surahs } from "../../../_main/config";
import { audioBorrower } from "../audioBorrower";
import { getActiveAyatNumber, getTrackSurahNumber } from "../../utils";

type UseMediaSessionParams = {
  artistName: string;
  audioPlayerRef: RefObject<HTMLAudioElement | null>;
  /** Pausing pauses this first; see useAndroidKeepAlive. */
  keepAliveRef: RefObject<HTMLAudioElement | null>;
  intentToPlayRef: MutableRefObject<boolean>;
  activeTrackUrlRef: MutableRefObject<TrackUrl>;
  /** Every track of the range, so next and previous reach past the piece of audio loaded. */
  tracksRef: MutableRefObject<TrackObject[]>;
  startPlaybackRef: MutableRefObject<() => void>;
  seekToTrackRef: MutableRefObject<(trackUrl: TrackUrl) => void>;
  setIsPlaying: (isPlaying: boolean) => void;
};

export function useMediaSession({
  artistName,
  audioPlayerRef,
  keepAliveRef,
  intentToPlayRef,
  activeTrackUrlRef,
  tracksRef,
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
      const borrower = audioBorrower();
      if (borrower) return borrower.play();
      startPlaybackRef.current();
    });

    navigator.mediaSession.setActionHandler("pause", () => {
      const borrower = audioBorrower();
      if (borrower) return borrower.pause();
      intentToPlayRef.current = false;
      keepAliveRef.current?.pause();
      audioPlayerRef.current?.pause();
      setIsPlaying(false);
      setPlaybackState("paused");
    });

    // One ayah forward or back from the one playing, within the range.
    const step = (by: number) => {
      if (audioBorrower()) return;
      const tracks = tracksRef.current;
      const index = tracks.findIndex((track) => track.trackUrl === activeTrackUrlRef.current);
      const target = index >= 0 ? tracks[index + by] : undefined;
      if (target) seekToTrackRef.current(target.trackUrl);
    };
    navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
    navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));

    return () => {
      navigator.mediaSession.setActionHandler("play", null);
      navigator.mediaSession.setActionHandler("pause", null);
      navigator.mediaSession.setActionHandler("nexttrack", null);
      navigator.mediaSession.setActionHandler("previoustrack", null);
    };
  }, [
    audioPlayerRef,
    keepAliveRef,
    intentToPlayRef,
    activeTrackUrlRef,
    tracksRef,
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
