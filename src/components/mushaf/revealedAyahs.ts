import type { SURAH } from "../../_main/types";
import { ayahKey } from "./mushafView";

/** Ayat shown in Memorize mode on mushaf pages, keyed by ayahKey(). */
type Revealed = Record<string, boolean>;

/** Whether any ayah of the surah is shown. */
export const hasRevealed = (revealed: Revealed, surahNumber: number) =>
  Object.entries(revealed).some(([key, shown]) => shown && Number(key.split(":")[0]) === surahNumber);

/** The same with every ayah of one surah shown or hidden, and the other surahs as they were. */
export const withSurahRevealed = (revealed: Revealed, surah: SURAH, shown: boolean): Revealed => {
  const next = { ...revealed };
  for (let ayah = 1; ayah <= surah.numberOfAyats; ayah++) next[ayahKey(surah.number, ayah)] = shown;
  return next;
};
