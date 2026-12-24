import { useEffect, useMemo, useRef, useState } from "react";
import type { SURAH } from "../../_main/types";
import type { SelectionRange } from "../controls/libraryTypes";
import { useMemorization, type MemorizationStatus } from "../hooks/useMemorization";
import { ayahKey } from "../mushaf/mushafView";
import type { AyahRef } from "../mushaf/mushafFlow";
import { hasRevealed, withSurahRevealed } from "../mushaf/revealedAyahs";
import { revealKey, type PlaylistItem } from "../playlists/playlists";
import type { FocusedAyah, MarkedPlace, MemorizeTap } from "./memorizeTaps";
import { nextInMushaf, nextInPlaylist } from "./nextAyah";

type Params = {
  active: boolean;
  surah: SURAH;
  ayatRange: SelectionRange;
  /** The passages of the playing playlist, or null while a surah is chosen. */
  passages: PlaylistItem[] | null;
  /** Mushaf pages are shown, which run on through several surahs. */
  onPages: boolean;
  /** Changes with the surah opened, the playlist or the mode: everything is hidden again. */
  listKey: string;
  /** Changes with the layout or script: the word open in the mistake panel is let go. */
  textKey: string;
};

/** In a playlist on mushaf pages, brings an ayah into view if it is near or past the edge of the pages. */
const bringIntoView = ({ surah, ayah }: AyahRef) => {
  const list = document.querySelector<HTMLElement>("[data-ayat-list]");
  // An ayah has no box of its own (its parts are laid out in the lines), so its first word is the target.
  const word = list?.querySelector<HTMLElement>(`.mushaf-ayah[data-surah="${surah}"][data-ayah="${ayah}"] .w`);
  if (!list || !word) return;
  const [box, at] = [list.getBoundingClientRect(), word.getBoundingClientRect()];
  if (at.top > box.top + 48 && at.bottom < box.bottom - 48) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  word.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
};

/**
 * Reciting from memory: which ayat are shown, the ayah being tested, the word
 * open in the mistake panel, and what a tap on the words does. The marks
 * themselves are kept by useMemorization.
 */
export const useMemorizeSession = ({ active, surah, ayatRange, passages, onPages, listKey, textKey }: Params) => {
  const marks = useMemorization();
  const { statusOf, mistakesOf } = marks;

  // Shown ayahs: keyed by ayah number in the list, surah:ayah on pages, or passage:ayah in a playlist.
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [marking, setMarking] = useState<MarkedPlace | null>(null);
  // The ayah last tapped, which the mark bar speaks for.
  const [focus, setFocus] = useState<FocusedAyah | null>(null);
  // Asks the surah pages to keep the ayah marking has moved on to in sight.
  const [lookAt, setLookAt] = useState<AyahRef | null>(null);

  // Both are checked during render, so nothing of the old list is drawn on the new one.
  const [revealedFor, setRevealedFor] = useState(listKey);
  if (revealedFor !== listKey) {
    setRevealedFor(listKey);
    setRevealed({});
  }
  const markingKey = `${listKey}:${textKey}`;
  const [markingFor, setMarkingFor] = useState(markingKey);
  if (markingFor !== markingKey) {
    setMarkingFor(markingKey);
    setMarking(null);
    setFocus(null);
  }

  const setShown = (key: string | number, shown: boolean) => setRevealed((current) => ({ ...current, [key]: shown }));
  const toggleReveal = (key: string | number) => setRevealed((current) => ({ ...current, [key]: !current[key] }));

  /**
   * A tap on an ayah's words: a hidden ayah is shown; on a shown one, a word is
   * marked wrong, or put right when it was marked. A hold opens the word to narrow to a letter or haraka.
   */
  const onTap = ({ surah: tapped, ayah, revealKey: key, word, hold }: MemorizeTap) => {
    setFocus({ surah: tapped, ayah, revealKey: key });
    if (!revealed[key]) return setShown(key, true);
    if (!word) return;
    const marked = mistakesOf(tapped, ayah)?.[word.index];
    if (hold) {
      if (!marked) marks.setMistake(tapped, ayah, word.index, "word");
      return setMarking({ surah: tapped, ayah, word: word.index, text: word.text });
    }
    marks.setMistake(tapped, ayah, word.index, marked ? null : "word");
    setMarking(null);
  };

  // The ayah last tapped, else the first one being read.
  const here = useMemo<FocusedAyah | null>(() => {
    if (focus) return focus;
    if (!passages) return { surah: surah.number, ayah: ayatRange[0], revealKey: ayahKey(surah.number, ayatRange[0]) };
    const first = passages[0];
    return first ? { surah: first.surahNumber, ayah: first.ayatRange[0], revealKey: revealKey(0, first.ayatRange[0]) } : null;
  }, [focus, passages, surah, ayatRange]);

  const pageMarks = useMemo(
    () => (active ? { statusOf, mistakesOf, marking, focus: here } : undefined),
    [active, statusOf, mistakesOf, marking, here]
  );

  const followFocus = useRef(false);
  /** Marks the ayah the bar is on, shown or not, and moves the bar on to the next. */
  const markAndAdvance = (status: MemorizationStatus) => {
    if (!here) return;
    marks.mark(here.surah, here.ayah, status);
    const next = passages ? nextInPlaylist(here, passages) : nextInMushaf(here);
    if (!next) return;
    setFocus(next);
    if (passages) followFocus.current = true;
    else setLookAt({ surah: next.surah, ayah: next.ayah });
  };
  useEffect(() => {
    if (!followFocus.current || !focus) return;
    followFocus.current = false;
    bringIntoView(focus);
  }, [focus]);

  // Mushaf pages show several surahs, so there Show all and Hide all are about the one being read.
  const onSurahPages = onPages && !passages;
  const anyRevealed = onSurahPages ? hasRevealed(revealed, surah.number) : Object.values(revealed).some(Boolean);
  const toggleRevealAll = () => {
    if (onSurahPages) return setRevealed(withSurahRevealed(revealed, surah, !anyRevealed));
    if (anyRevealed) return setRevealed({});
    const all: Record<string, boolean> = {};
    if (passages) {
      passages.forEach(({ ayatRange: [from, to] }, i) => {
        for (let n = from; n <= to; n++) all[revealKey(i, n)] = true;
      });
    } else {
      for (let n = 1; n <= surah.numberOfAyats; n++) all[n] = true;
    }
    setRevealed(all);
  };

  return {
    marks,
    revealed,
    toggleReveal,
    marking,
    closeMarking: () => setMarking(null),
    onTap,
    here,
    isHereShown: Boolean(here && revealed[here.revealKey]),
    showHere: () => here && setShown(here.revealKey, true),
    hideHere: () => here && setShown(here.revealKey, false),
    markAndAdvance,
    lookAt,
    pageMarks,
    /** The counts above the list and its Show all or Hide all; none while reading. */
    summary: active
      ? {
          counts: marks.countsOf(passages ?? [{ surahNumber: surah.number, ayatRange: [1, surah.numberOfAyats] }]),
          anyRevealed,
          onToggleRevealAll: toggleRevealAll,
        }
      : undefined,
  };
};

export type MemorizeSession = ReturnType<typeof useMemorizeSession>;
