import { useEffect, type RefObject } from "react";
import type { PlaybackPosition, SeekTo } from "./position";

type UseMediaPositionParams = {
  audioPlayerRef: RefObject<HTMLAudioElement | null>;
  getPosition: () => PlaybackPosition | null;
  seekTo: SeekTo;
};

/**
 * The bar on the lock screen, the notification and the car: it runs over the
 * ayah named beside it. Left alone, the system shows the piece of audio loaded,
 * which starts over every 20 ayat.
 */
export function useMediaPosition({ audioPlayerRef, getPosition, seekTo }: UseMediaPositionParams) {
  useEffect(() => {
    const audio = audioPlayerRef.current;
    if (!audio || !("mediaSession" in navigator) || !navigator.mediaSession.setPositionState) return;
    const { mediaSession } = navigator;

    const publish = () => {
      const position = getPosition();
      if (!position || position.durationSeconds <= 0) return;
      mediaSession.setPositionState({
        duration: position.durationSeconds,
        position: position.positionSeconds,
        playbackRate: audio.playbackRate,
      });
    };
    // The system counts on by itself, so it only needs telling of a new ayah or a jump.
    let lastIndex = -1;
    const onTimeUpdate = () => {
      const index = getPosition()?.index ?? -1;
      if (index === lastIndex) return;
      lastIndex = index;
      publish();
    };

    const jumps = ["play", "pause", "seeked", "ratechange"] as const;
    jumps.forEach((name) => audio.addEventListener(name, publish));
    audio.addEventListener("timeupdate", onTimeUpdate);
    mediaSession.setActionHandler("seekto", ({ seekTime }) => {
      const position = getPosition();
      if (!position || seekTime == null || position.durationSeconds <= 0) return;
      seekTo(position.index, Math.min(seekTime / position.durationSeconds, 1));
    });

    return () => {
      jumps.forEach((name) => audio.removeEventListener(name, publish));
      audio.removeEventListener("timeupdate", onTimeUpdate);
      mediaSession.setActionHandler("seekto", null);
    };
  }, [audioPlayerRef, getPosition, seekTo]);
}
