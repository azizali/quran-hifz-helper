import { useEffect, useMemo, useState } from "react";
import { surahs } from "../../_main/config";
import { mushafPagesPath, toMushafPages, type MushafLayout, type MushafPage, type StoredPage } from "../mushaf/mushafLayouts";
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

const loadFile = <T,>(path: string): Promise<T[]> => {
  const cached = cache.get(path);
  if (cached) return Promise.resolve(cached as T[]);
  return fetch(`${import.meta.env.BASE_URL}${path}`)
    .then((res) => (res.ok ? (res.json() as Promise<T[]>) : Promise.reject(new Error(String(res.status)))))
    .then((rows) => {
      cache.set(path, rows);
      return rows;
    });
};

const pagesOf = (layout: MushafLayout, surahNumbers: number[]) => {
  const map = new Map<number, MushafPage[]>();
  for (const n of surahNumbers) {
    const stored = cache.get(mushafPagesPath(layout, n)) as StoredPage[] | undefined;
    if (!stored) return null;
    map.set(n, toMushafPages(stored, AYAH_COUNTS));
  }
  return map;
};

/**
 * The printed pages of several surahs, by surah, e.g. for a playlist. Null until
 * every one has loaded; a surah that fails to load is left out.
 */
export const useMushafPagesOf = (surahNumbers: number[], layout: MushafLayout) => {
  const key = [...new Set(surahNumbers)].join(",");
  const [pages, setPages] = useState<Map<number, MushafPage[]> | null>(null);

  useEffect(() => {
    const numbers = key ? key.split(",").map(Number) : [];
    const ready = pagesOf(layout, numbers);
    if (ready) {
      setPages(ready);
      return;
    }
    setPages(null);
    let cancelled = false;
    Promise.allSettled(numbers.map((n) => loadFile<StoredPage>(mushafPagesPath(layout, n)))).then(() => {
      if (cancelled) return;
      const map = new Map<number, MushafPage[]>();
      for (const n of numbers) {
        const stored = cache.get(mushafPagesPath(layout, n)) as StoredPage[] | undefined;
        if (stored) map.set(n, toMushafPages(stored, AYAH_COUNTS));
      }
      setPages(map);
    });
    return () => {
      cancelled = true;
    };
  }, [key, layout]);

  return pages;
};
