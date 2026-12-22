import type { KeyboardEvent } from "react";
import { statusLabel, type MemorizationStatus } from "../hooks/useMemorization";
import { mistakesLabel } from "./mistakes";

/** A tap on an ayah's words: where it landed, for Memorize mode to act on. */
export type MemorizeTap = {
  surah: number;
  ayah: number;
  /** The ayah's key among the shown ones: its number, or "passage:ayah" in a playlist. */
  revealKey: string;
  /** The word under the finger, when its place in the ayah is known. */
  word?: { index: number; text: string };
  /** A long press: the word is opened for narrowing to a letter or a haraka, not just marked. */
  hold?: boolean;
};

/** The word open in the mistake panel. */
export type MarkedPlace = { surah: number; ayah: number; word: number; text: string };

/** The ayah the mark bar speaks for: the last one the reader tapped. */
export type FocusedAyah = { surah: number; ayah: number; revealKey: string };

/** Above the mushaf pages in Memorize mode. */
export const MEMORIZE_TIP = "Tap an ayah to show it. Tap a wrong word to mark it; hold to pick a letter.";

/** What an ayah on a page says to a screen reader: its state, and what a tap does with it. */
export const describeMemorizeAyah = (
  ayah: number,
  hidden: boolean,
  status: MemorizationStatus | undefined,
  mistakes: number
) => {
  const state = [
    `Ayah ${ayah}: ${statusLabel(status).toLowerCase()}`,
    ...(mistakes ? [mistakesLabel(mistakes)] : []),
    ...(hidden ? ["hidden"] : []),
  ].join(", ");
  const action = hidden
    ? "Tap to show it."
    : "Tap a word to mark it wrong. Hold it to pick a letter or a haraka. Left and right arrows move between words.";
  return `${state}. ${action}`;
};

/** The word a tap landed on, as its place in its ayah. */
export const wordAt = (target: EventTarget): number | undefined => {
  const place = (target as HTMLElement).closest<HTMLElement>("[data-word]")?.dataset.word;
  return place === undefined ? undefined : Number(place);
};

/** In Memorize mode, left and right arrows walk from word to word, so a keyboard reaches each one. */
export const moveBetweenWords = (event: KeyboardEvent<HTMLElement>) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  const words = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-word]"));
  const word = (event.target as HTMLElement).closest<HTMLElement>("[data-word]");
  // From the words' own container, the first arrow lands on the first word.
  if (!word && event.target !== event.currentTarget) return;
  // The Quran reads right to left, so left is onward.
  const next = words[(word ? words.indexOf(word) : -1) + (event.key === "ArrowLeft" ? 1 : -1)];
  if (!next) return;
  event.preventDefault();
  next.focus();
};
