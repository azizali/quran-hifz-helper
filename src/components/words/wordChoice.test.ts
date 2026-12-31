import { describe, expect, it } from "vitest";
import { chooseWord, chosenAs, isChoosingIn, phraseOf, type WordChoice } from "./wordChoice";

const none: WordChoice = { surah: 67, ayah: 2, first: null, last: null };

describe("choosing words", () => {
  it("takes the first word, then the last, whichever way round", () => {
    const started = chooseWord(none, 3);
    expect(phraseOf(started, 11)).toEqual({ from: 3, to: 10 });
    expect(phraseOf(chooseWord(started, 6), 11)).toEqual({ from: 3, to: 6 });
    expect(phraseOf(chooseWord(started, 1), 11)).toEqual({ from: 1, to: 3 });
  });

  it("takes one word tapped twice, and starts again after that", () => {
    const one = chooseWord(chooseWord(none, 3), 3);
    expect(phraseOf(one, 11)).toEqual({ from: 3, to: 3 });
    expect(chooseWord(one, 5)).toMatchObject({ first: 5, last: null });
  });

  it("draws the first word apart until the last is known", () => {
    const started = chooseWord(none, 1);
    expect([0, 1, 2].map((w) => chosenAs(started, w))).toEqual([undefined, "start", "rest"]);
    expect([0, 1, 2, 3].map((w) => chosenAs(chooseWord(started, 2), w))).toEqual([undefined, "in", "in", undefined]);
  });

  it("tells one passage's ayah from the same ayah in another", () => {
    expect(isChoosingIn({ surah: 1, ayah: 2, passage: 0 }, { surah: 1, ayah: 2, passage: 1 })).toBe(false);
    expect(isChoosingIn({ surah: 1, ayah: 2, passage: 0 }, { surah: 1, ayah: 2 })).toBe(true);
    expect(isChoosingIn(null, { surah: 1, ayah: 2 })).toBe(false);
  });
});
