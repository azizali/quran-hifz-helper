import { describe, expect, it } from "vitest";
import { cutPhrase, toWav } from "./phraseClip";

const RATE = 1000;
/** Ten seconds, each second's samples at its own level: 0, 0.1, 0.2 … */
const recording = Float32Array.from({ length: 10 * RATE }, (_, i) => Math.floor(i / RATE) / 10);

describe("cutPhrase", () => {
  it("repeats only the phrase, with silence after each time", () => {
    const clip = cutPhrase(recording, RATE, { start: 3, end: 4 });
    expect(clip[500]).toBeCloseTo(0.3);
    expect(clip[1300]).toBe(0);
    expect(clip[1600 + 500]).toBeCloseTo(0.3);
    expect(new Set(clip.map((s) => Math.round(s * 10)))).toEqual(new Set([0, 1, 2, 3])); // 1 and 2 only while fading
  });

  it("is always long enough for a phone to keep playing it while locked", () => {
    expect(cutPhrase(recording, RATE, { start: 3, end: 3.2 }).length / RATE).toBeGreaterThanOrEqual(12);
  });

  it("runs to the end of the recording without an end, and leaves the recording as it was", () => {
    const clip = cutPhrase(recording, RATE, { start: 8 });
    expect(clip[1500]).toBeCloseTo(0.9);
    expect(clip[2100]).toBe(0);
    expect(recording[8000]).toBeCloseTo(0.8);
  });
});

describe("toWav", () => {
  it("writes a mono 16-bit file as long as its samples", () => {
    const wav = new DataView(toWav(new Float32Array([0, 1, -1, 2]), RATE));
    expect(wav.byteLength).toBe(44 + 8);
    expect(wav.getUint32(24, true)).toBe(RATE);
    expect([0, 1, 2, 3].map((i) => wav.getInt16(44 + i * 2, true))).toEqual([0, 32767, -32768, 32767]);
  });
});
