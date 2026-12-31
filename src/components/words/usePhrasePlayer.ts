import { useEffect, useRef, useState } from "react";
import type { TrackUrl } from "../../_main/types";
import { loadAyahSound, type AyahSound } from "./ayahSound";
import { cutPhrase, toWav } from "./phraseClip";
import { createPhrasePlayer, type PhrasePlayer } from "./phrasePlayer";
import type { Span } from "./wordTimings";

type Params = {
  trackUrl: TrackUrl;
  rate: number;
  /** Quiets the recitation before the words play. */
  onTakeSound: () => void;
};

/**
 * Plays part of an ayah over and over. The ayah's recording is fetched and
 * decoded as soon as it is known, so that a tap on Play can start the sound
 * at once: iOS refuses one that starts later than the tap.
 */
export const usePhrasePlayer = ({ trackUrl, rate, onTakeSound }: Params) => {
  const [loaded, setLoaded] = useState<{ key: string; sound: AyahSound | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playFailed, setPlayFailed] = useState(false);
  const playerRef = useRef<PhrasePlayer | null>(null);
  // The clip the player holds, so that Play after Pause goes on with it.
  const heldRef = useRef("");
  const key = `${trackUrl}#${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    loadAyahSound(trackUrl, controller.signal).then(
      (sound) => !controller.signal.aborted && setLoaded({ key, sound }),
      (error) => {
        if (controller.signal.aborted) return;
        console.error("Could not load the ayah to repeat its words:", error);
        setLoaded({ key, sound: null });
      }
    );
    return () => controller.abort();
  }, [trackUrl, key]);

  useEffect(
    () => () => {
      playerRef.current?.release();
      playerRef.current = null;
    },
    []
  );

  const sound = loaded?.key === key ? loaded.sound : undefined;
  const pause = () => playerRef.current?.pause();

  const play = (span: Span, title: string, album: string) => {
    if (!sound) return;
    setPlayFailed(false);
    const player = (playerRef.current ??= createPhrasePlayer(setIsPlaying));
    const wanted = JSON.stringify([trackUrl, span, rate]);
    let started: Promise<void>;
    if (heldRef.current === wanted) started = player.resume();
    else {
      onTakeSound();
      const wav = toWav(cutPhrase(sound.samples, sound.sampleRate, span), sound.sampleRate);
      heldRef.current = wanted;
      started = player.start({ wav, title, album, rate });
    }
    started.catch((error) => {
      if (heldRef.current === wanted) heldRef.current = "";
      if ((error as Error)?.name === "AbortError") return; // paused, or another phrase, before it began
      console.error("Could not play the words:", error);
      setPlayFailed(true);
    });
  };

  return {
    /** loading: the recording is on its way. failed: it could not be had, or not played. */
    status: sound === undefined ? "loading" : sound === null || playFailed ? "failed" : "ready",
    isPlaying,
    play,
    pause,
    retry: () => {
      setPlayFailed(false);
      setAttempt((n) => n + 1);
    },
  } as const;
};
