import { splitWord } from "./letters";

/**
 * What was wrong in a word: all of it, or some of its letters and harakat, by
 * their place in the word as that script writes it (`text`).
 */
export type Mistake = "word" | { text: string; letters: number[]; harakat: number[] };

/** An ayah's mistakes, by the word's place in the ayah (0 = first). The place is the same in every script. */
export type AyahMistakes = Record<string, Mistake>;

/** Letters that the scripts write differently but read as one. */
const SAME_LETTER: Record<string, string> = {};
for (const [letter, forms] of [
  ["ا", "أإآٱ"],
  ["ي", "ىیئ"],
  ["ك", "ک"],
  ["و", "ؤ"],
  ["ه", "ةۃہھ"],
]) {
  for (const form of forms) SAME_LETTER[form] = letter;
}

const skeletonOf = (word: string) =>
  splitWord(word)
    .filter((part) => part.isLetter)
    .map((part) => SAME_LETTER[part.text[0]] ?? part.text[0])
    .join("");

/**
 * A mistake as it shows on `text`, the word in the script on screen. Letters
 * marked in another script keep their places when both spell the word alike;
 * otherwise the whole word is marked.
 */
export const mistakeIn = (text: string, mistake: Mistake): Mistake =>
  mistake === "word" || mistake.text === text
    ? mistake
    : skeletonOf(mistake.text) === skeletonOf(text)
      ? { ...mistake, text }
      : "word";

const without = (list: number[], n: number) => list.filter((other) => other !== n);
const toggled = (list: number[], n: number) => (list.includes(n) ? without(list, n) : [...list, n].sort((a, b) => a - b));

/**
 * Marks or unmarks one letter (with its harakat), or only its harakat. The two
 * replace each other, and either replaces a mark on the whole word. Null when
 * nothing is marked any more.
 */
export const toggleLetter = (
  mistake: Mistake | undefined,
  text: string,
  part: "letters" | "harakat",
  index: number
): Mistake | null => {
  const shown = mistake && mistakeIn(text, mistake);
  const current = shown && shown !== "word" ? shown : { text, letters: [], harakat: [] };
  const other = part === "letters" ? "harakat" : "letters";
  const next = { ...current, [part]: toggled(current[part], index), [other]: without(current[other], index) };
  return next.letters.length + next.harakat.length > 0 ? next : null;
};

export const countMistakes = (mistakes: AyahMistakes | undefined) => Object.keys(mistakes ?? {}).length;

export const mistakesLabel = (count: number) => `${count} ${count === 1 ? "mistake" : "mistakes"}`;
