import { surahs } from "./config";

/**
 * The 30 parts of the Quran: "juz" in Arabic, "para" (or sipara) in South Asia.
 * They are the same thirty parts, but seven of them begin an ayah or a few
 * apart in the two printing traditions, so both sets of starts are kept:
 *
 *   madani   the Madinah mushaf (and most apps)
 *   indopak  South Asian mushafs, where each para is named by its first words
 *
 * Starts are [surah, ayah]. A part runs to the ayah before the next one starts.
 */
export type JuzTradition = "madani" | "indopak";

type Start = [surah: number, ayah: number];

const MADANI_STARTS: Start[] = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

// Differs from Madani at parts 4, 7, 11, 14, 20, 21 and 23.
const INDOPAK_STARTS: Start[] = [
  [1, 1], [2, 142], [2, 253], [3, 92], [4, 24], [4, 148], [5, 83], [6, 111], [7, 88], [8, 41],
  [9, 94], [11, 6], [12, 53], [15, 2], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 60],
  [29, 45], [33, 31], [36, 22], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

/** The name each para goes by in South Asia: the words it opens with. */
export const PARA_NAMES = [
  "Alif Lam Meem", "Sayaqool", "Tilkar Rusul", "Lan Tana Loo", "Wal Mohsanat", "La Yuhibbullah",
  "Wa Iza Samiu", "Wa Lau Annana", "Qalal Malao", "Wa A'lamu", "Yatazeroon", "Wa Ma Min Da'abbah",
  "Wa Ma Ubarriu", "Rubama", "Subhanallazi", "Qal Alam", "Iqtaraba", "Qad Aflaha", "Wa Qalallazina",
  "Amman Khalaq", "Utlu Ma Oohiya", "Wa Man Yaqnut", "Wa Mali", "Faman Azlam", "Ilaihi Yuraddu",
  "Ha Meem", "Qala Fama Khatbukum", "Qad Sami Allah", "Tabarakallazi", "Amma",
];

export const JUZ_COUNT = 30;

const startsOf = (tradition: JuzTradition) => (tradition === "indopak" ? INDOPAK_STARTS : MADANI_STARTS);

export type JuzPassage = { surahNumber: number; ayatRange: [number, number] };

/** A juz as passages, one per surah it touches, in order. */
export function juzPassages(juz: number, tradition: JuzTradition): JuzPassage[] {
  const starts = startsOf(tradition);
  const [startSurah, startAyah] = starts[juz - 1];
  // The part ends just before the next one starts; the last ends with the Quran.
  const next = starts[juz];
  let [endSurah, endAyah] = next ? next : [surahs.length, surahs[surahs.length - 1].numberOfAyats + 1];
  endAyah -= 1;
  if (endAyah === 0) {
    endSurah -= 1;
    endAyah = surahs[endSurah - 1].numberOfAyats;
  }

  const passages: JuzPassage[] = [];
  for (let s = startSurah; s <= endSurah; s++) {
    passages.push({
      surahNumber: s,
      ayatRange: [s === startSurah ? startAyah : 1, s === endSurah ? endAyah : surahs[s - 1].numberOfAyats],
    });
  }
  return passages;
}

/** The juz an ayah falls in, 1 to 30. */
export function juzOf(surahNumber: number, ayah: number, tradition: JuzTradition): number {
  const starts = startsOf(tradition);
  let juz = 1;
  for (let i = 0; i < starts.length; i++) {
    const [s, a] = starts[i];
    if (surahNumber > s || (surahNumber === s && ayah >= a)) juz = i + 1;
    else break;
  }
  return juz;
}
