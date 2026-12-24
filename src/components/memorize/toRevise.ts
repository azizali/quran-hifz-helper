import type { AyahStore, MemorizationStatus } from "../hooks/useMemorization";
import type { AyahMistakes } from "./mistakes";

export type AyahToRevise = { ayah: number; mistakes: AyahMistakes | undefined };
export type SurahToRevise = { surah: number; ayat: AyahToRevise[] };

const ascending = (a: number, b: number) => a - b;
const numbersIn = (...records: (object | undefined)[]) =>
  [...new Set(records.flatMap((record) => Object.keys(record ?? {}).map(Number)))].sort(ascending);

/** Every ayah marked to revise or holding a mistake, by surah, in the order of the mushaf. */
export const listToRevise = (
  statuses: AyahStore<MemorizationStatus>,
  mistakes: AyahStore<AyahMistakes>
): SurahToRevise[] =>
  numbersIn(statuses, mistakes).flatMap((surah) => {
    const ayat = numbersIn(statuses[surah], mistakes[surah])
      .filter((ayah) => statuses[surah]?.[ayah] === "revise" || mistakes[surah]?.[ayah])
      .map((ayah) => ({ ayah, mistakes: mistakes[surah]?.[ayah] }));
    return ayat.length > 0 ? [{ surah, ayat }] : [];
  });

export const onlyWithMistakes = (list: SurahToRevise[]): SurahToRevise[] =>
  list.flatMap(({ surah, ayat }) => {
    const wrong = ayat.filter(({ mistakes }) => mistakes);
    return wrong.length > 0 ? [{ surah, ayat: wrong }] : [];
  });

export const countToRevise = (list: SurahToRevise[]) => list.reduce((sum, { ayat }) => sum + ayat.length, 0);
