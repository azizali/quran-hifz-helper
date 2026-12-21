import { useEffect, useMemo, useState } from "react";
import { surahs } from "../../_main/config";
import {
  mushafPagesPath,
  toMushafPages,
  type MushafLayout,
  type MushafPage,
  type StoredPage,
} from "../mushaf/mushafLayouts";
import { textPath, translationPath, type AyahText, type TextVariant } from "../quranText";

// Arabic text and translations ship with the app (public/quran-text), so they
// work offline on web, iOS and Android. One small file per surah and text.
const cache = new Map<string, unknown[]>();
// Files on their way, so one asked for twice is fetched once.
const loading = new Map<string, Promise<unknown[]>>();

const loadFile = <T,>(path: string): Promise<T[]> => {
  const cached = cache.get(path);
  if (cached) return Promise.resolve(cached as T[]);
  const request =
    (loading.get(path) as Promise<T[]> | undefined) ??
    fetch(`${import.meta.env.BASE_URL}${path}`)
      .then((res) => (res.ok ? (res.json() as Promise<T[]>) : Promise.reject(new Error(String(res.status)))))
      .then((rows) => {
        cache.set(path, rows);
        return rows;
      })
      .finally(() => loading.delete(path));
  loading.set(path, request);
  return request;
};

/**
 * Loads one per-surah file (index 0 = ayah 1). Null while loading, or when
 * there is no path. The cache is read during render; the effect only fetches
 * what is missing, and a finished fetch renders again to read it.
 */
function useSurahFile<T>(path: string | null): T[] | null {
  const [, setFetched] = useState(0);
  useEffect(() => {
    if (!path || cache.has(path)) return;
    let cancelled = false;
    loadFile<T>(path).then(
      () => !cancelled && setFetched((n) => n + 1),
      () => {} // Text is an enhancement; the list falls back to plain labels.
    );
    return () => {
      cancelled = true;
    };
  }, [path]);
  return path ? ((cache.get(path) as T[] | undefined) ?? null) : null;
}

/** Returns the ayat text of a surah (index 0 = ayat 1), or null while loading. */
export const useSurahText = (surahNumber: number, variant: TextVariant = "naskh") =>
  useSurahFile<AyahText>(textPath(variant, surahNumber));

/** Returns one translation of a surah, or null while loading or when translations are off. */
export const useSurahTranslation = (surahNumber: number, translationId: number | null) =>
  useSurahFile<string>(translationId === null ? null : translationPath(translationId, surahNumber));

const AYAH_COUNTS = surahs.map((s) => s.numberOfAyats);

/** The surah numbers in a pages key ("layout:1,2,3"). */
const numbersOf = (key: string) => {
  const list = key.slice(key.indexOf(":") + 1);
  return list ? list.split(",").map(Number) : [];
};

/**
 * The printed pages of several surahs, by surah, e.g. for a playlist. Null until
 * every one has loaded; a surah that fails to load is left out.
 */
export const useMushafPagesOf = (surahNumbers: number[], layout: MushafLayout) => {
  const key = `${layout}:${[...new Set(surahNumbers)].join(",")}`;
  // The key whose loads have all settled, so a surah that failed is left out rather than awaited.
  const [settled, setSettled] = useState<string | null>(null);

  useEffect(() => {
    const paths = numbersOf(key).map((n) => mushafPagesPath(layout, n));
    if (paths.every((path) => cache.has(path))) return;
    let cancelled = false;
    Promise.allSettled(paths.map((path) => loadFile<StoredPage>(path))).then(() => !cancelled && setSettled(key));
    return () => {
      cancelled = true;
    };
  }, [key, layout]);

  return useMemo(() => {
    const numbers = numbersOf(key);
    const loaded = numbers.filter((n) => cache.has(mushafPagesPath(layout, n)));
    if (loaded.length < numbers.length && settled !== key) return null;
    return new Map(
      loaded.map((n) => [n, toMushafPages(cache.get(mushafPagesPath(layout, n)) as StoredPage[], AYAH_COUNTS)])
    );
  }, [key, layout, settled]);
};

// Kept by file, so a page is the same object each time it is drawn and need not redraw.
const parsedPages = new WeakMap<unknown[], MushafPage[]>();

const loadedPages = (surahNumber: number, layout: MushafLayout) => {
  const stored = cache.get(mushafPagesPath(layout, surahNumber)) as StoredPage[] | undefined;
  if (!stored) return undefined;
  const pages = parsedPages.get(stored) ?? toMushafPages(stored, AYAH_COUNTS);
  parsedPages.set(stored, pages);
  return pages;
};

/**
 * The printed pages of the surahs a reader is near, by surah. Unlike
 * useMushafPagesOf it does not wait for all of them: each is there as soon as
 * it has loaded, so scrolling on never blanks the pages already read.
 */
export const useNearbyMushafPages = (surahNumbers: number[], layout: MushafLayout) => {
  const key = `${layout}:${[...new Set(surahNumbers)].sort((a, b) => a - b).join(",")}`;
  const [, setFetched] = useState(0);

  useEffect(() => {
    let cancelled = false;
    for (const n of numbersOf(key)) {
      const path = mushafPagesPath(layout, n);
      if (cache.has(path)) continue;
      loadFile<StoredPage>(path).then(
        () => !cancelled && setFetched((count) => count + 1),
        () => {} // Its pages stay blank sheets; scrolling on asks for the file again.
      );
    }
    return () => {
      cancelled = true;
    };
  }, [key, layout]);

  const pages = new Map<number, MushafPage[]>();
  for (const n of numbersOf(key)) {
    const loaded = loadedPages(n, layout);
    if (loaded) pages.set(n, loaded);
  }
  return pages;
};
