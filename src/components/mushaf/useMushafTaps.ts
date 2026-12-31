import type { KeyboardEvent, MouseEvent } from "react";
import { moveBetweenWords, wordAt, type MemorizeTap } from "../memorize/memorizeTaps";
import { useHold } from "../memorize/useHold";
import { isChoosingIn, type ChoosingWords } from "../words/wordChoice";
import type { MushafPage } from "./mushafLayouts";
import { ayahAt, findWord } from "./mushafView";

/** The ayah under a tap, as the pages it was tapped on know it. */
type TappedAyah = {
  /** Pages that print the ayah, to read the tapped word from. */
  pages: MushafPage[];
  /** Its passage, in a playlist. */
  passage?: number;
  /** What a tap does outside Memorize mode, and on the ayah's end mark in it. */
  select: () => void;
};

type Params = {
  memorizing: boolean;
  /** Looks up an ayah tapped at `el`; null when a tap on it does nothing. */
  find: (surah: number, ayah: number, el: HTMLElement) => TappedAyah | null;
  onMemorizeTap: (tap: MemorizeTap) => void;
  /** Set while words are being chosen: they take every tap. */
  choosing?: ChoosingWords;
};

/**
 * Taps, holds and keys on mushaf pages, as props for the element that holds
 * them. In Memorize mode the words have their own actions (holding one opens
 * it, to narrow its mark to a letter or a haraka), so only the end mark selects.
 * While words are chosen to repeat, taps on their ayah choose them, and one on another ayah selects it.
 */
export const useMushafTaps = ({ memorizing, find, onMemorizeTap, choosing }: Params) => {
  const act = (target: EventTarget, hold = false) => {
    const hit = ayahAt(target);
    const tapped = hit && find(hit.surah, hit.ayah, hit.el);
    if (!hit || !tapped) return false;
    const { surah, ayah } = hit;
    if (choosing && isChoosingIn(choosing.choice, { surah, ayah, passage: tapped.passage })) {
      const index = wordAt(target);
      if (index !== undefined) choosing.onTapWord(index);
      return true;
    }
    const onMark = Boolean((target as HTMLElement).closest(".w.e"));
    if (memorizing && !onMark && !choosing) {
      const index = wordAt(target);
      const text = index === undefined ? undefined : findWord(tapped.pages, surah, ayah, index);
      const word = index !== undefined && text ? { index, text } : undefined;
      onMemorizeTap({ surah, ayah, passage: tapped.passage, word, hold });
    } else if (!hold) tapped.select();
    return true;
  };
  const holding = useHold((target) => act(target, true));

  return {
    ...(memorizing && !choosing ? holding : null),
    onClick: (e: MouseEvent<HTMLElement>) => {
      act(e.target);
    },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if ((e.key === "Enter" || e.key === " ") && act(e.target)) e.preventDefault();
      else if (memorizing || choosing) moveBetweenWords(e);
    },
  };
};
