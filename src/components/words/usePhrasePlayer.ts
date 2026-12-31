import { useEffect, useRef, useState } from "react";
import type { TrackUrl } from "../../_main/types";
import { loadAyahSound, type AyahSound } from "./ayahSound";
import { cutPhrase, toWav } from "./phraseClip";
import { createPhrasePlayer, type PhrasePlayer } from "./phrasePlayer";
import type { Span } from "./wordTimings";

type Params = {
  /** The ayah's recording; null while no words are being chosen. */
  trackUrl: TrackUrl | null;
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
    if (!trackUrl) return;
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

  /** Stops, and gives the sound back to the recitation. */
  const release = () => {
    const player = playerRef.current;
    playerRef.current = null;
    heldRef.current = "";
    player?.release();
    setIsPlaying(false);
    setPlayFailed(false);
  };
  // Another ayah or reciter, or no more words to choose.
  useEffect(() => () => release(), [trackUrl]);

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
      if (playerRef.current !== player) return; // let go of meanwhile
      if (heldRef.current === wanted) heldRef.current = "";
      const { name } = error as Error;
      // Paused, or another phrase, before it began; or too long after the tap, and the next tap will do.
      if (name === "AbortError" || name === "NotAllowedError") return;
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
    release,
    retry: () => {
      setPlayFailed(false);
      setAttempt((n) => n + 1);
    },
  } as const;
};
