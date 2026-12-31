import { describe, expect, it } from "vitest";
import { spanOfPhrase, tapWord } from "./wordTimings";

describe("spanOfPhrase", () => {
  // Words start at 0.1, 0.5, 0.5 (not timed on its own) and 2 seconds.
  const stored = [10, 40, 0, 150];

  it("runs from the first word to where the word after the last starts", () => {
    expect(spanOfPhrase(stored, 4, { from: 0, to: 0 })).toEqual({ start: 0.1, end: 0.5 });
  });

  it("runs to the end of the recording for the ayah's last word", () => {
    expect(spanOfPhrase(stored, 4, { from: 1, to: 3 })).toEqual({ start: 0.5, end: undefined });
  });

  it("takes a word not timed on its own with the word it belongs to", () => {
    expect(spanOfPhrase(stored, 4, { from: 1, to: 1 })).toEqual({ start: 0.5, end: 2 });
    expect(spanOfPhrase(stored, 4, { from: 2, to: 2 })).toEqual({ start: 0.5, end: 2 });
  });

  it("is null when the timings are missing or count other words", () => {
    expect(spanOfPhrase(null, 4, { from: 0, to: 1 })).toBeNull();
    expect(spanOfPhrase(undefined, 4, { from: 0, to: 1 })).toBeNull();
    expect(spanOfPhrase(stored, 5, { from: 0, to: 1 })).toBeNull();
  });
});

describe("tapWord", () => {
  it("chooses the first word, then the last, either way round", () => {
    const first = tapWord(null, 4);
    expect(first).toEqual({ from: 4, to: 4 });
    expect(tapWord(first, 7)).toEqual({ from: 4, to: 7 });
    expect(tapWord(first, 2)).toEqual({ from: 2, to: 4 });
  });

  it("starts again after a whole phrase, and keeps one word tapped twice", () => {
    expect(tapWord({ from: 2, to: 4 }, 6)).toEqual({ from: 6, to: 6 });
    expect(tapWord({ from: 2, to: 2 }, 2)).toEqual({ from: 2, to: 2 });
  });
});
