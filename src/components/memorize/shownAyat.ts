import type { SURAH } from "../../_main/types";
import type { PlaylistItem } from "../playlists/playlists";

/**
 * An ayah where the reader meets it. A playlist can hold the same ayah in two
 * passages, each recited and shown on its own, so there the passage is part of it.
 */
export type AyahPlace = { surah: number; ayah: number; passage?: number };

/** The ayat shown in Memorize mode; the rest are hidden. How it is kept is for this file alone. */
export type ShownAyat = ReadonlySet<string>;

export const NONE_SHOWN: ShownAyat = new Set();

const keyOf = ({ surah, ayah, passage }: AyahPlace) => `${passage ?? ""}/${surah}:${ayah}`;

export const isShownIn = (shown: ShownAyat, place: AyahPlace) => shown.has(keyOf(place));

/** The same with these ayat shown or hidden, and the others as they were. */
export const withShown = (shown: ShownAyat, places: AyahPlace[], show: boolean): ShownAyat => {
  const next = new Set(shown);
  for (const place of places) {
    if (show) next.add(keyOf(place));
    else next.delete(keyOf(place));
  }
  return next;
};

/** Every ayah of a surah. */
export const placesInSurah = (surah: SURAH): AyahPlace[] =>
  Array.from({ length: surah.numberOfAyats }, (_, i) => ({ surah: surah.number, ayah: i + 1 }));

/** Every ayah of a playlist, passage by passage. */
export const placesInPassages = (passages: PlaylistItem[]): AyahPlace[] =>
  passages.flatMap(({ surahNumber, ayatRange: [from, to] }, passage) =>
    Array.from({ length: to - from + 1 }, (_, i) => ({ surah: surahNumber, ayah: from + i, passage }))
  );
