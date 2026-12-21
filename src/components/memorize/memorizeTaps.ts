import type { KeyboardEvent } from "react";
import { nextStatusLabel, statusLabel, type MemorizationStatus } from "../hooks/useMemorization";
import { mistakesLabel } from "./mistakes";

/** What a tap on the words does in Memorize mode, chosen with the switch above them. */
export type MemorizeTool = "show" | "status" | "mistake";

/** A tap on an ayah's words: where it landed, for the tool in hand to act on. */
export type MemorizeTap = {
  surah: number;
  ayah: number;
  /** The ayah's key among the shown ones: its number, or "passage:ayah" in a playlist. */
  revealKey: string;
  /** The word under the finger, when its place in the ayah is known. */
  word?: { index: number; text: string };
};

/** The word open in the mistake panel. */
export type MarkedPlace = { surah: number; ayah: number; word: number; text: string };

/** Above the mushaf pages in Memorize mode. */
export const MEMORIZE_TIPS: Record<MemorizeTool, string> = {
  show: "Tap an ayah to show or hide it. Tap its number to select it.",
  status: "Tap an ayah to mark it: memorized, to revise, new.",
  mistake: "Tap the word that was wrong.",
};

/** What an ayah on a page says to a screen reader: its state, and what a tap does with the tool in hand. */
export const describeMemorizeAyah = (
  tool: MemorizeTool,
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
  const action =
    tool === "status"
      ? `Tap to mark ${nextStatusLabel(status, mistakes > 0)}.`
      : hidden
        ? "Tap to show it."
        : tool === "show"
          ? "Tap to hide it."
          : "Tap to mark its first word. Left and right arrows move between words.";
  return `${state}. ${action}`;
};

/** The word a tap landed on, as its place in its ayah. */
export const wordAt = (target: EventTarget): number | undefined => {
  const place = (target as HTMLElement).closest<HTMLElement>("[data-word]")?.dataset.word;
  return place === undefined ? undefined : Number(place);
};

/** With the Mistake tool, left and right arrows walk from word to word, so a keyboard reaches each one. */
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
