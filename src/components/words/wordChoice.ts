import type { AyahPlace } from "../memorize/shownAyat";
import type { Phrase } from "./wordTimings";

/** The ayah whose words are being chosen, and the words tapped in it so far, by their place in it (0 = the first). */
export type WordChoice = AyahPlace & {
  first: number | null;
  /** Null until the last word is tapped: the phrase then runs to the ayah's end. */
  last: number | null;
};

/** Above the mushaf pages in Memorize mode, where a tip on marking words stands otherwise. */
export const CHOOSE_TIP = "Tap the first word to repeat, then the last. Clear goes back to marking.";

/** What the ayat on the screen need while words are being chosen. */
export type ChoosingWords = {
  choice: WordChoice;
  onTapWord: (word: number) => void;
};

/** Whether this is the ayah whose words are being chosen. In a playlist, only in the passage it was opened in. */
export const isChoosingIn = (choice: AyahPlace | null | undefined, { surah, ayah, passage }: AyahPlace) =>
  choice?.surah === surah && choice.ayah === ayah && (choice.passage ?? passage) === (passage ?? choice.passage);

/** After a tap: the first word, then the last (either way round, or the same word for it alone), then a new first word. */
export const chooseWord = (choice: WordChoice, word: number): WordChoice => {
  const { first, last } = choice;
  if (first === null || last !== null) return { ...choice, first: word, last: null };
  return { ...choice, first: Math.min(first, word), last: Math.max(first, word) };
};

/** The words that play, in an ayah of `count` words. Null while none is tapped: then all of it does. */
export const phraseOf = ({ first, last }: WordChoice, count: number): Phrase | null =>
  first === null ? null : { from: first, to: last ?? count - 1 };

/** How a word is drawn: the first one tapped, what follows it until the last is tapped, or part of the finished phrase. */
export type ChosenAs = "start" | "rest" | "in";

export const chosenAs = ({ first, last }: WordChoice, word: number): ChosenAs | undefined => {
  if (first === null || word < first) return undefined;
  if (last === null) return word === first ? "start" : "rest";
  return word <= last ? "in" : undefined;
};

/** For [data-choosing] on the ayah: its words are underlined until one is tapped. */
export const choosingStep = (choice: WordChoice) => (choice.first === null ? "none" : "some");
