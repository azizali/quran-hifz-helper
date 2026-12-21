import type { AyahText, TajweedSegment } from "../quranText";

/** Vowel signs, stop signs and the mushaf fonts' own marks: all written on the letter before them. */
const MARK = /[\p{M}\uE000-\uF8FF]/u;
/** Small waw and small yeh (هُۥ, بِهِۦ), and the invisible joiners: part of the letter before them. */
const PART_OF_LETTER = /[\u06E5\u06E6\u200C\u200D]/;
/** Marks that are letters themselves: hamza above and below, small yeh, small noon. */
const LETTER_MARK = /[\u0654\u0655\u06E7\u06E8]/;
const TATWEEL = "\u0640";
const ALIF = "\u0627";
const MADDA = "\u0653";

/** A piece of a word: a letter with its harakat, or (not a letter) the space before a stop sign, or ۞. */
export type WordPart = {
  text: string;
  isLetter: boolean;
  /** The letter without its harakat. */
  bare: string;
  /** Its harakat; empty when it has none. */
  harakat: string;
};

/** The madda belongs to its alif (آ), so it is not offered as a haraka of its own. */
const isHaraka = (char: string, letter: string) =>
  MARK.test(char) && !LETTER_MARK.test(char) && !(letter === ALIF && char === MADDA);

/** A tatweel carries a letter of its own (ـٔ, ـۧ), or only stretches the letter before it. */
const carriesLetter = (following: string[]) => {
  const next = following.find((c) => LETTER_MARK.test(c) || !MARK.test(c));
  return next !== undefined && LETTER_MARK.test(next);
};

/** Splits a word as written into its letters, each with its harakat. */
export const splitWord = (word: string): WordPart[] => {
  const pieces: { text: string; isLetter: boolean }[] = [];
  const chars = [...word];
  chars.forEach((char, i) => {
    const last = pieces.at(-1);
    const followsLast =
      MARK.test(char) ||
      PART_OF_LETTER.test(char) ||
      (char === TATWEEL && last?.isLetter && !carriesLetter(chars.slice(i + 1)));
    if (last && followsLast) last.text += char;
    else pieces.push({ text: char, isLetter: /\p{L}/u.test(char) });
  });
  return pieces.map(({ text, isLetter }) => {
    const letter = text[0];
    const harakat = isLetter ? [...text].filter((c) => isHaraka(c, letter)).join("") : "";
    const bare = harakat ? [...text].filter((c) => !isHaraka(c, letter)).join("") : text;
    return { text, isLetter, bare, harakat };
  });
};

/** One word of an ayah: its text, and its tajweed runs when colours are on. */
export type AyahWord = { text: string; runs: TajweedSegment[] };

const textOf = (run: TajweedSegment) => (typeof run === "string" ? run : run[1]);
const hasLetter = (text: string) => /\p{Lo}/u.test(text);

/**
 * The words of an ayah, numbered alike in every script: some texts write a stop
 * sign, ۞ or the end mark as a word of its own, and those join the word beside them.
 */
export const wordsOfAyah = (ayah: AyahText): AyahWord[] => {
  const tokens: TajweedSegment[][] = [[]];
  for (const run of typeof ayah === "string" ? [ayah] : ayah) {
    textOf(run)
      .split(/\s+/)
      .forEach((piece, i) => {
        if (i > 0) tokens.push([]);
        if (piece) tokens.at(-1)!.push(typeof run === "string" ? piece : [run[0], piece]);
      });
  }

  const words: AyahWord[] = [];
  let before: TajweedSegment[] = [];
  for (const runs of tokens) {
    if (runs.length === 0) continue;
    const text = runs.map(textOf).join("");
    const last = words.at(-1);
    if (hasLetter(text)) {
      const all = [...before, ...runs];
      words.push({ text: all.map(textOf).join(""), runs: all });
      before = [];
    } else if (last) {
      last.text += ` ${text}`;
      last.runs.push(" ", ...runs);
    } else {
      before = [...runs, " "];
    }
  }
  return words;
};
