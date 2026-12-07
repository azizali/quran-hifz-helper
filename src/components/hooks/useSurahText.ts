import { useEffect, useMemo, useState } from "react";
import { surahs } from "../../_main/config";
import { mushafPagesPath, toMushafPages, type MushafLayout, type StoredPage } from "../mushaf/mushafLayouts";
import { textPath, translationPath, type AyahText, type TextVariant } from "../quranText";

// Arabic text and translations ship with the app (public/quran-text), so they
// work offline on web, iOS and Android. One small file per surah and text.
const cache = new Map<string, unknown[]>();

/** Loads one per-surah file (index 0 = ayah 1). Null while loading, or when there is no path. */
function useSurahFile<T>(path: string | null): T[] | null {
  const [text, setText] = useState<T[] | null>(() => (path ? (cache.get(path) as T[]) ?? null : null));

  useEffect(() => {
    if (!path) {
      setText(null);
      return;
    }
    const cached = cache.get(path);
    if (cached) {
      setText(cached as T[]);
      return;
    }
    setText(null);
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}${path}`)
      .then((res) => (res.ok ? (res.json() as Promise<T[]>) : Promise.reject(new Error(String(res.status)))))
      .then((verses) => {
        cache.set(path, verses);
        if (!cancelled) setText(verses);
      })
      .catch(() => {
        // Text is an enhancement; the list falls back to plain labels.
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  return text;
}

/** Returns the ayat text of a surah (index 0 = ayat 1), or null while loading. */
export const useSurahText = (surahNumber: number, variant: TextVariant = "naskh") =>
  useSurahFile<AyahText>(textPath(variant, surahNumber));

/** Returns one translation of a surah, or null while loading or when translations are off. */
export const useSurahTranslation = (surahNumber: number, translationId: number | null) =>
  useSurahFile<string>(translationId === null ? null : translationPath(translationId, surahNumber));

const AYAH_COUNTS = surahs.map((s) => s.numberOfAyats);

/** The printed pages a surah is on, in one mushaf's layout, or null while loading. */
export const useMushafPages = (surahNumber: number, layout: MushafLayout) => {
  const stored = useSurahFile<StoredPage>(mushafPagesPath(layout, surahNumber));
  return useMemo(() => (stored ? toMushafPages(stored, AYAH_COUNTS) : null), [stored]);
};
