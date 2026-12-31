import { useCallback, useMemo, useState } from "react";
import { useChangesSinceBackup } from "../backup/useChangesSinceBackup";
import { listToRevise } from "../memorize/toRevise";
import { memorizationSchema, mistakesSchema } from "../savedData";
import { useStoredValue } from "./useStoredValue";
import { surahs } from "../../_main/config";
import { countMistakes, mistakesLabel, type AyahMistakes, type Mistake } from "../memorize/mistakes";

/** memorized, or marked to revise. An ayat with no entry is "new". */
export type MemorizationStatus = "memorized" | "revise";

/** Values by surah, then ayah. Only ayat that have one are kept. */
export type AyahStore<T> = Record<string, Record<string, T>>;

export const statusLabel = (status: MemorizationStatus | undefined) =>
  status === "memorized" ? "Memorized" : status === "revise" ? "To revise" : "New";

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

/** A change worth an undo: what it did, and the surah's marks as they were before it. */
export type UndoableMark = {
  message: string;
  surah: number;
  statuses: Record<string, MemorizationStatus> | undefined;
  mistakes: Record<string, AyahMistakes> | undefined;
};

export type MemorizationCounts = { memorized: number; revise: number; fresh: number; mistakes: number };

/** Memorization marks of every surah, and the mistakes made in them, saved on this device. */
export function useMemorization() {
  const [statuses, setStatuses] = useStoredValue("memorization", memorizationSchema, {});
  const [mistakes, setMistakes] = useStoredValue("memorizationMistakes", mistakesSchema, {});
  const { countChange } = useChangesSinceBackup();
  const [undoable, setUndoable] = useState<UndoableMark | null>(null);

  const statusOf = useCallback(
    (surah: number, ayah: number): MemorizationStatus | undefined => statuses[surah]?.[ayah],
    [statuses]
  );
  const mistakesOf = useCallback(
    (surah: number, ayah: number): AyahMistakes | undefined => mistakes[surah]?.[ayah],
    [mistakes]
  );

  const undoOf = (surah: number, message: string): UndoableMark => ({
    message,
    surah,
    statuses: statuses[surah],
    mistakes: mistakes[surah],
  });

  /**
   * Sets an ayah's status, or back to new when it already has it. Marking it memorized clears
   * its mistakes (kept for an undo); marking it to revise keeps them.
   */
  const mark = (surah: number, ayah: number, status: MemorizationStatus) => {
    const before = statusOf(surah, ayah);
    const made = mistakesOf(surah, ayah);
    const next = before === status ? undefined : status;
    setStatuses((current) => withAyah(current, surah, ayah, next));
    countChange();
    const clears = next === "memorized" && Boolean(made);
    if (clears) setMistakes((current) => withAyah(current, surah, ayah, undefined));
    setUndoable(clears ? undoOf(surah, `Ayah ${ayah}: ${mistakesLabel(countMistakes(made))} cleared`) : null);
  };

  /** Gives every ayah of a surah one status, or none. Only to revise keeps their mistakes. */
  const markSurah = (surah: number, status: MemorizationStatus | undefined) => {
    const { name, numberOfAyats } = surahs[surah - 1];
    const all = status && Object.fromEntries(Array.from({ length: numberOfAyats }, (_, i) => [i + 1, status]));
    setStatuses((current) => withEntry(current, surah, all));
    if (status !== "revise") setMistakes((current) => withEntry<Record<string, AyahMistakes>>(current, surah, undefined));
    countChange();
    setUndoable(undoOf(surah, status ? `${name} marked ${status === "revise" ? "to revise" : "memorized"}` : `${name}: marks cleared`));
  };

  /** Marks a word's mistake, which sets its ayah to revise. Null removes the mark and leaves the status. */
  const setMistake = (surah: number, ayah: number, word: number, mistake: Mistake | null) => {
    setMistakes((current) => withAyah(current, surah, ayah, unlessEmpty(withEntry(current[surah]?.[ayah], word, mistake ?? undefined))));
    countChange();
    if (mistake) setStatuses((current) => withAyah(current, surah, ayah, "revise"));
    setUndoable(null);
  };

  // Any later mark drops the undo, so putting the whole surah back loses nothing made since.
  const undo = () => {
    if (!undoable) return;
    setStatuses((current) => withEntry(current, undoable.surah, undoable.statuses));
    setMistakes((current) => withEntry(current, undoable.surah, undoable.mistakes));
    setUndoable(null);
  };
  const forgetUndo = useCallback(() => setUndoable(null), []);

  /** Totals for the ayat on screen: a surah, or a playlist's passages (an ayah in two of them counts once). */
  const countsOf = (passages: { surahNumber: number; ayatRange: [number, number] }[]) => {
    const counts: MemorizationCounts = { memorized: 0, revise: 0, fresh: 0, mistakes: 0 };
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

  /** Everything left to work on, in every surah. */
  const toRevise = useMemo(() => listToRevise(statuses, mistakes), [statuses, mistakes]);

  const markedAyat = useMemo(
    () => Object.values(statuses).reduce((sum, ayat) => sum + Object.keys(ayat).length, 0),
    [statuses]
  );

  return { toRevise, markedAyat, statusOf, mistakesOf, mark, markSurah, setMistake, undoable, undo, forgetUndo, countsOf };
}

export type Memorization = ReturnType<typeof useMemorization>;
