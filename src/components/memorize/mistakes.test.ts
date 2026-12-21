import { describe, expect, it } from "vitest";
import { mistakeIn, toggleLetter, type Mistake } from "./mistakes";

const word = "قُلُوبِهِمۡ";

describe("toggleLetter", () => {
  it("narrows a whole word to a letter, and back to nothing", () => {
    const letter = toggleLetter("word", word, "letters", 2);
    expect(letter).toEqual({ text: word, letters: [2], harakat: [] });
    expect(toggleLetter(letter!, word, "letters", 2)).toBeNull();
  });

  it("marks several, a letter or only its haraka but never both", () => {
    let mistake: Mistake | null = toggleLetter(undefined, word, "harakat", 3);
    mistake = toggleLetter(mistake!, word, "harakat", 0);
    expect(mistake).toEqual({ text: word, letters: [], harakat: [0, 3] });
    expect(toggleLetter(mistake!, word, "letters", 3)).toEqual({ text: word, letters: [3], harakat: [0] });
  });
});

describe("mistakeIn", () => {
  it("keeps the letter in a script that spells the word alike", () => {
    expect(mistakeIn("قُلُوْبِهِمْ", { text: word, letters: [3], harakat: [] })).toEqual({
      text: "قُلُوْبِهِمْ",
      letters: [3],
      harakat: [],
    });
  });

  it("marks the whole word where the spelling differs", () => {
    expect(mistakeIn("الصِّرَاطَ", { text: "ٱلصِّرَٰطَ", letters: [3], harakat: [] })).toBe("word");
    expect(mistakeIn("الصِّرَاطَ", "word")).toBe("word");
  });
});
