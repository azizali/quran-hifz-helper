import type { Span } from "./wordTimings";

/** Silence between repeats, to hear where the phrase ends. */
const GAP_SECONDS = 0.6;
/** Chrome gives audio of 5 seconds or less no media notification, and without one a locked phone mutes it. */
const MIN_CLIP_SECONDS = 12;
/** Fades the cut's edges, which would click otherwise. */
const FADE_SECONDS = 0.008;

/** The phrase cut from its ayah, then a gap, as often as makes a clip long enough to loop on a locked phone. */
export const cutPhrase = (samples: Float32Array, sampleRate: number, { start, end }: Span): Float32Array => {
  const first = Math.min(Math.round(start * sampleRate), samples.length);
  const phrase = samples.slice(first, end === undefined ? undefined : Math.round(end * sampleRate));
  const fade = Math.min(Math.round(FADE_SECONDS * sampleRate), Math.floor(phrase.length / 2));
  for (let i = 0; i < fade; i++) {
    phrase[i] *= i / fade;
    phrase[phrase.length - 1 - i] *= i / fade;
  }
  const once = phrase.length + Math.round(GAP_SECONDS * sampleRate);
  const times = Math.ceil((MIN_CLIP_SECONDS * sampleRate) / once);
  const clip = new Float32Array(once * times);
  for (let i = 0; i < times; i++) clip.set(phrase, i * once);
  return clip;
};

/** One channel of sound as a 16-bit WAV file. */
export const toWav = (samples: Float32Array, sampleRate: number): ArrayBuffer => {
  const headerLength = 44;
  const dataLength = samples.length * 2;
  const wav = new DataView(new ArrayBuffer(headerLength + dataLength));
  const writeText = (offset: number, text: string) =>
    [...text].forEach((letter, index) => wav.setUint8(offset + index, letter.charCodeAt(0)));

  writeText(0, "RIFF");
  wav.setUint32(4, headerLength + dataLength - 8, true);
  writeText(8, "WAVEfmt ");
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true); // uncompressed
  wav.setUint16(22, 1, true); // mono
  wav.setUint32(24, sampleRate, true);
  wav.setUint32(28, sampleRate * 2, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  writeText(36, "data");
  wav.setUint32(40, dataLength, true);
  samples.forEach((sample, i) => {
    const level = Math.max(-1, Math.min(1, sample));
    wav.setInt16(headerLength + i * 2, level < 0 ? level * 0x8000 : level * 0x7fff, true);
  });
  return wav.buffer as ArrayBuffer;
};
