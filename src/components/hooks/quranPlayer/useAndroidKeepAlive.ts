import { useEffect, useRef, type RefObject } from "react";

type UseAndroidKeepAliveParams = {
  audioPlayerRef: RefObject<HTMLAudioElement | null>;
  /** Playback is wanted: playing, between two pieces, or loading after a play request. */
  active: boolean;
};

const SILENCE_SAMPLE_RATE = 8_000;
/** Chrome gives audio of 5 seconds or less no media notification, so this has to be longer. */
const SILENCE_SECONDS = 10;

/** A silent 16-bit mono WAV. Its samples are the buffer's own zeros. */
function createSilence(): Blob {
  const headerLength = 44;
  const dataLength = SILENCE_SAMPLE_RATE * SILENCE_SECONDS * 2;
  const wav = new DataView(new ArrayBuffer(headerLength + dataLength));
  const writeText = (offset: number, text: string) =>
    [...text].forEach((letter, index) => wav.setUint8(offset + index, letter.charCodeAt(0)));

  writeText(0, "RIFF");
  wav.setUint32(4, headerLength + dataLength - 8, true);
  writeText(8, "WAVEfmt ");
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true); // uncompressed
  wav.setUint16(22, 1, true); // mono
  wav.setUint32(24, SILENCE_SAMPLE_RATE, true);
  wav.setUint32(28, SILENCE_SAMPLE_RATE * 2, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  writeText(36, "data");
  wav.setUint32(40, dataLength, true);
  return new Blob([wav.buffer], { type: "audio/wav" });
}

/**
 * Android 17 silences a page in the background unless Chrome is running its
 * media service. Chrome stops that service when an <audio> ends, and Android
 * won't let it start again while the phone is locked. So the next piece, or the
 * next pass of a repeated range, would play with no sound.
 *
 * Silence looping beside the recitation means playback never ends until the
 * listener stops it, and the service stays.
 *
 * Returns the silent audio. To pause playback, pause it before the recitation:
 * Chrome's lock-screen controls stay with whichever is paused last.
 */
export function useAndroidKeepAlive({ audioPlayerRef, active }: UseAndroidKeepAliveParams) {
  const silenceRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const recitation = audioPlayerRef.current;
    if (!active || !recitation || !/Android/i.test(navigator.userAgent)) return;

    const url = URL.createObjectURL(createSilence());
    const silence = new Audio(url);
    silence.loop = true;
    silenceRef.current = silence;
    const play = () => {
      silence.play().catch((error) => console.warn("Keep-alive audio did not play:", error));
    };
    play();
    // A phone call pauses both; the player only resumes the recitation.
    recitation.addEventListener("play", play);

    return () => {
      recitation.removeEventListener("play", play);
      silence.pause();
      // Unloaded, not just paused, or Chrome would keep showing its notification.
      silence.removeAttribute("src");
      silence.load();
      URL.revokeObjectURL(url);
      silenceRef.current = null;
    };
  }, [active, audioPlayerRef]);

  return silenceRef;
}
