import { useEffect, useEffectEvent, type MutableRefObject, type RefObject } from "react";
import type { TrackUrl } from "../../../_main/types";
import { REPEAT_FOREVER, type RepeatSettings } from "./repeatSettings";
import type { TrackOffset } from "./types";

/** Where playback is within the repeat plan; reset whenever playback is repositioned. */
export type RepeatProgress = {
  /** Index of the ayat being counted, -1 when unknown. */
  ayatIndex: number;
  /** Which play of that ayat this is, starting at 1. */
  ayatPlay: number;
  /** How many full passes of the range have finished. */
  rangePasses: number;
};

export const freshRepeatProgress = (): RepeatProgress => ({ ayatIndex: -1, ayatPlay: 1, rangePasses: 0 });

/** What the screen shows: which play of the current ayat, and which pass of the range (both from 1). */
export type RepeatCounters = { ayatPlay: number; rangePass: number };

export const freshRepeatCounters = (): RepeatCounters => ({ ayatPlay: 1, rangePass: 1 });

/** A repeated ayat is cut this long before its end, so none of the next one is heard. */
const CUT_SECONDS = 0.06;
/** A seek to an ayat can land a hair before its start. Shorter than the cut, so an ayat is cut before the next counts as playing. */
const SEEK_LEEWAY_SECONDS = 0.05;

type UseAudioElementEventsParams = {
  audioPlayerRef: RefObject<HTMLAudioElement | null>;
  intentToPlayRef: MutableRefObject<boolean>;
  repeatRef: MutableRefObject<RepeatSettings>;
  repeatProgressRef: MutableRefObject<RepeatProgress>;
  trackOffsetsRef: MutableRefObject<TrackOffset[]>;
  activeTrackUrlRef: MutableRefObject<TrackUrl>;
  setActiveTrackUrl: (trackUrl: TrackUrl) => void;
  setIsPlaying: (isPlaying: boolean) => void;
  onTrackChanged: () => void;
  onPlaybackStopped: () => void;
  /** Called whenever repeatProgressRef changes, so the counters on screen can follow. */
  onRepeatProgress: () => void;
  /**
   * The audio holds one piece of a long range: at its end, the player moves
   * on to the next piece and returns true, or returns false at the range's end.
   */
  playNextChunk: () => boolean;
  /** A range pass repeats: the player goes back to its first piece and returns true, or false when it is already loaded. */
  replayRange: () => boolean;
};

export function useAudioElementEvents({
  audioPlayerRef,
  intentToPlayRef,
  repeatRef,
  repeatProgressRef,
  trackOffsetsRef,
  activeTrackUrlRef,
  setActiveTrackUrl,
  setIsPlaying,
  onTrackChanged,
  onPlaybackStopped,
  onRepeatProgress,
  playNextChunk,
  replayRange,
}: UseAudioElementEventsParams) {
  // The player's callbacks, always the latest, so the listeners are added once per audio element.
  const trackChanged = useEffectEvent(onTrackChanged);
  const playbackStopped = useEffectEvent(onPlaybackStopped);
  const repeatProgressed = useEffectEvent(onRepeatProgress);
  const nextChunk = useEffectEvent(playNextChunk);
  const replay = useEffectEvent(replayRange);

  useEffect(() => {
    const audioElement = audioPlayerRef.current;
    if (!audioElement) return;

    /** The ayat playing now, or -1 while a piece loads. */
    const currentAyatIndex = () => {
      const time = audioElement.currentTime + SEEK_LEEWAY_SECONDS;
      return trackOffsetsRef.current.filter((offset) => offset.startTime <= time).length - 1;
    };

    const ayatPlaysLeft = () => repeatProgressRef.current.ayatPlay < repeatRef.current.each;

    const replayAyat = () => {
      const progress = repeatProgressRef.current;
      progress.ayatPlay++;
      audioElement.currentTime = trackOffsetsRef.current[progress.ayatIndex].startTime;
      repeatProgressed();
    };

    // timeupdate fires too rarely (~4 Hz) to cut an ayat at its end, so each one
    // sets a timer for the cut. A timer, because a locked phone draws no frames
    // and requestAnimationFrame stops with them.
    let cutTimer: ReturnType<typeof setTimeout> | undefined;
    const watchAyatRepeat = () => {
      clearTimeout(cutTimer);
      if (audioElement.paused || audioElement.ended) return;
      const index = currentAyatIndex();
      if (index === -1) return;

      const progress = repeatProgressRef.current;
      // The timer may come late, when the next ayat has already begun. That is
      // never a seek by the listener: a seek clears ayatIndex.
      const ranIntoNext = progress.ayatIndex !== -1 && index === progress.ayatIndex + 1;
      const overdue = ranIntoNext && ayatPlaysLeft();
      if (index !== progress.ayatIndex && !overdue) {
        progress.ayatIndex = index;
        progress.ayatPlay = 1;
        repeatProgressed();
      }
      if (!ayatPlaysLeft()) return;

      const secondsToCut = () =>
        trackOffsetsRef.current[progress.ayatIndex].endTime - CUT_SECONDS - audioElement.currentTime;
      if (secondsToCut() <= 0) replayAyat();
      cutTimer = setTimeout(watchAyatRepeat, Math.ceil((secondsToCut() / audioElement.playbackRate) * 1000));
    };
    const stopRepeatWatch = () => clearTimeout(cutTimer);

    const onTimeUpdate = () => {
      // First, so an ayat about to repeat never shows the one after it.
      watchAyatRepeat();
      const track = trackOffsetsRef.current[currentAyatIndex()];
      if (!track || track.trackUrl === activeTrackUrlRef.current) return;
      activeTrackUrlRef.current = track.trackUrl;
      setActiveTrackUrl(track.trackUrl);
      trackChanged();
    };

    const onEnded = () => {
      stopRepeatWatch();
      // The cut came too late for the last ayat of the audio, which still has plays left.
      const lastIndex = trackOffsetsRef.current.length - 1;
      if (lastIndex >= 0 && repeatProgressRef.current.ayatIndex === lastIndex && ayatPlaysLeft()) {
        replayAyat();
        audioElement.play().catch(console.error);
        return;
      }
      // The end of one piece of a long range is not the end of the range.
      if (nextChunk()) return;
      const { whole } = repeatRef.current;
      const progress = repeatProgressRef.current;
      progress.rangePasses++;
      if (whole === REPEAT_FOREVER || progress.rangePasses < whole) {
        progress.ayatIndex = -1;
        progress.ayatPlay = 1;
        if (replay()) {
          repeatProgressed();
          return;
        }
        audioElement.currentTime = 0;
        const firstTrack = trackOffsetsRef.current[0];
        if (firstTrack) {
          setActiveTrackUrl(firstTrack.trackUrl);
          activeTrackUrlRef.current = firstTrack.trackUrl;
        }
        repeatProgressed();
        audioElement.play().catch(console.error);
        return;
      }

      repeatProgressRef.current = freshRepeatProgress();
      repeatProgressed();
      intentToPlayRef.current = false;
      setIsPlaying(false);
      playbackStopped();
    };

    const onPause = () => {
      stopRepeatWatch();
      if (!intentToPlayRef.current) {
        setIsPlaying(false);
      }
    };

    const onPlay = () => {
      setIsPlaying(true);
      watchAyatRepeat();
    };

    audioElement.addEventListener("timeupdate", onTimeUpdate);
    audioElement.addEventListener("ended", onEnded);
    audioElement.addEventListener("pause", onPause);
    audioElement.addEventListener("play", onPlay);

    return () => {
      stopRepeatWatch();
      audioElement.removeEventListener("timeupdate", onTimeUpdate);
      audioElement.removeEventListener("ended", onEnded);
      audioElement.removeEventListener("pause", onPause);
      audioElement.removeEventListener("play", onPlay);
    };
  }, [
    audioPlayerRef,
    intentToPlayRef,
    repeatRef,
    repeatProgressRef,
    trackOffsetsRef,
    activeTrackUrlRef,
    setActiveTrackUrl,
    setIsPlaying,
  ]);
}
