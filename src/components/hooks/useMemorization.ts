import { useCallback, useState } from "react";
import { useLocalStorage } from "usehooks-ts";
import { countMistakes, type AyahMistakes, type Mistake } from "../memorize/mistakes";

/** memorized, or marked to revise. An ayat with no entry is "new". */
export type MemorizationStatus = "memorized" | "revise";

/** Values by surah, then ayah. Only ayat that have one are kept. */
export type AyahStore<T> = Record<string, Record<string, T>>;

/** What the status button does next. An ayah with mistakes can only become memorized, which clears them. */
export const nextStatus = (
  status: MemorizationStatus | undefined,
  hasMistakes = false
): MemorizationStatus | undefined =>
  status === undefined || hasMistakes ? "memorized" : status === "memorized" ? "revise" : undefined;

export const statusLabel = (status: MemorizationStatus | undefined) =>
  status === "memorized" ? "Memorized" : status === "revise" ? "To revise" : "New";

export const nextStatusLabel = (status: MemorizationStatus | undefined, hasMistakes = false) =>
  statusLabel(nextStatus(status, hasMistakes)).toLowerCase();

/** A copy with one entry set, or removed when undefined. */
const withEntry = <T,>(entries: Record<string, T> | undefined, key: number, value: T | undefined): Record<string, T> => {
  const copy = { ...entries };
  if (value === undefined) delete copy[key];
  else copy[key] = value;
  return copy;
};

const unlessEmpty = <T extends object>(entries: T) => (Object.keys(entries).length > 0 ? entries : undefined);

/** The store with one ayah's value set, or removed when undefined. */
const withAyah = <T,>(store: AyahStore<T>, surah: number, ayah: number, value: T | undefined): AyahStore<T> =>
  withEntry(store, surah, unlessEmpty(withEntry(store[surah], ayah, value)));

/** The mistakes an ayah lost by being marked memorized, so they can be put back. */
export type ClearedMistakes = {
  surah: number;
  ayah: number;
  count: number;
  status: MemorizationStatus | undefined;
  mistakes: AyahMistakes;
};

/** Memorization marks of every surah, and the mistakes made in them, saved on this device. */
export function useMemorization() {
  const [statuses, setStatuses] = useLocalStorage<AyahStore<MemorizationStatus>>("memorization", {});
  const [mistakes, setMistakes] = useLocalStorage<AyahStore<AyahMistakes>>("memorizationMistakes", {});
  const [cleared, setCleared] = useState<ClearedMistakes | null>(null);

  const statusOf = useCallback(
    (surah: number, ayah: number): MemorizationStatus | undefined => statuses[surah]?.[ayah],
    [statuses]
  );
  const mistakesOf = useCallback(
    (surah: number, ayah: number): AyahMistakes | undefined => mistakes[surah]?.[ayah],
    [mistakes]
  );

  /** new, memorized, to revise, and round again; with mistakes, memorized, and the mistakes are cleared. */
  const advance = (surah: number, ayah: number) => {
    const status = statusOf(surah, ayah);
    const made = mistakesOf(surah, ayah);
    setStatuses((current) => withAyah(current, surah, ayah, nextStatus(status, Boolean(made))));
    if (made) setMistakes((current) => withAyah(current, surah, ayah, undefined));
    setCleared(made ? { surah, ayah, count: countMistakes(made), status, mistakes: made } : null);
  };

  /** Marks a word's mistake, which sets its ayah to revise. Null removes the mark and leaves the status. */
  const setMistake = (surah: number, ayah: number, word: number, mistake: Mistake | null) => {
    setMistakes((current) => withAyah(current, surah, ayah, unlessEmpty(withEntry(current[surah]?.[ayah], word, mistake ?? undefined))));
    if (mistake) setStatuses((current) => withAyah(current, surah, ayah, "revise"));
    setCleared(null);
  };

  const undoCleared = () => {
    if (!cleared) return;
    setStatuses((current) => withAyah(current, cleared.surah, cleared.ayah, cleared.status));
    setMistakes((current) => withAyah(current, cleared.surah, cleared.ayah, cleared.mistakes));
    setCleared(null);
  };
  const forgetCleared = useCallback(() => setCleared(null), []);

  /** Totals for the ayat on screen: a surah, or a playlist's passages (an ayah in two of them counts once). */
  const countsOf = (passages: { surahNumber: number; ayatRange: [number, number] }[]) => {
    const counts = { memorized: 0, revise: 0, fresh: 0, mistakes: 0 };
    const seen = new Set<string>();
    for (const { surahNumber, ayatRange } of passages) {
      for (let ayah = ayatRange[0]; ayah <= ayatRange[1]; ayah++) {
        const key = `${surahNumber}:${ayah}`;
        if (seen.has(key)) continue;
        seen.add(key);
        counts[statusOf(surahNumber, ayah) ?? "fresh"]++;
        counts.mistakes += countMistakes(mistakesOf(surahNumber, ayah));
      }
    }
    return counts;
  };

  return { statusOf, mistakesOf, advance, setMistake, cleared, undoCleared, forgetCleared, countsOf };
}

export type Memorization = ReturnType<typeof useMemorization>;
