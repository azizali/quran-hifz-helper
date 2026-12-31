import { useEffect, useMemo, useState } from "react";
import { surahs } from "../../_main/config";
import {
  mushafPagesPath,
  toMushafPages,
  type MushafLayout,
  type MushafPage,
  type StoredPage,
} from "../mushaf/mushafLayouts";
import type { QariKey } from "../controls/qari";
import { timingsPath, type StoredTimings } from "../words/wordTimings";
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

const FIRST_RETRY_MS = 3_000;
const LAST_RETRY_MS = 60_000;

/**
 * Loads a file, and after a failure tries again: once the device is back online,
 * and now and then before that. Returns what stops it.
 */
const keepLoading = (path: string, onLoaded: () => void, onFailed: () => void = () => {}) => {
  let stopped = false;
  let timer = 0;
  let wait = FIRST_RETRY_MS;
  const stopWaiting = () => {
    window.clearTimeout(timer);
    window.removeEventListener("online", attempt);
  };
  function attempt() {
    stopWaiting();
    loadFile(path).then(
      () => !stopped && onLoaded(),
      () => {
        if (stopped) return;
        onFailed();
        timer = window.setTimeout(attempt, wait);
        wait = Math.min(wait * 2, LAST_RETRY_MS);
        window.addEventListener("online", attempt);
      }
    );
  }
  attempt();
  return () => {
    stopped = true;
    stopWaiting();
  };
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
    // Until it is there, the list falls back to plain labels.
    return keepLoading(path, () => setFetched((n) => n + 1));
  }, [path]);
  return path ? ((cache.get(path) as T[] | undefined) ?? null) : null;
}

/** Returns the ayat text of a surah (index 0 = ayat 1), or null while loading or for no surah. */
export const useSurahText = (surahNumber: number | null, variant: TextVariant = "naskh") =>
  useSurahFile<AyahText>(surahNumber === null ? null : textPath(variant, surahNumber));

/** Returns one translation of a surah, or null while loading or when translations are off. */
export const useSurahTranslation = (surahNumber: number, translationId: number | null) =>
  useSurahFile<string>(translationId === null ? null : translationPath(translationId, surahNumber));

/** When each word starts in a reciter's recordings of a surah (index 0 = ayah 1), or null while loading or for no surah. */
export const useWordTimings = (surahNumber: number | null, qariKey: QariKey) =>
  useSurahFile<StoredTimings>(surahNumber === null ? null : timingsPath(qariKey, surahNumber));

const AYAH_COUNTS = surahs.map((s) => s.numberOfAyats);

/** The surah numbers in a pages key ("layout:1,2,3"). */
const numbersOf = (key: string) => {
  const list = key.slice(key.indexOf(":") + 1);
  return list ? list.split(",").map(Number) : [];
};

/**
 * The printed pages of several surahs, by surah, e.g. for a playlist. Null until
 * every one has loaded; a surah that fails to load is left out until it does.
 */
export const useMushafPagesOf = (surahNumbers: number[], layout: MushafLayout) => {
  const key = `${layout}:${[...new Set(surahNumbers)].join(",")}`;
  // The key whose loads have all settled, so a surah that failed is left out rather than awaited.
  const [settled, setSettled] = useState<string | null>(null);
  const [, setArrivedLate] = useState(0);

  useEffect(() => {
    const missing = numbersOf(key).map((n) => mushafPagesPath(layout, n)).filter((path) => !cache.has(path));
    if (missing.length === 0) return;
    const waitingFor = new Set(missing);
    const settle = (path: string) => {
      if (waitingFor.delete(path) && waitingFor.size === 0) setSettled(key);
    };
    const stops = missing.map((path) =>
      keepLoading(
        path,
        () => {
          settle(path);
          setArrivedLate((n) => n + 1);
        },
        () => settle(path)
      )
    );
    return () => stops.forEach((stop) => stop());
  }, [key, layout]);

  const numbers = numbersOf(key);
  const loaded = numbers.filter((n) => cache.has(mushafPagesPath(layout, n)));
  const shown = loaded.length < numbers.length && settled !== key ? null : loaded.join(",");
  return useMemo(() => {
    if (shown === null) return null;
    return new Map(numbersOf(`:${shown}`).map((n) => [n, loadedPages(n, layout) ?? []]));
  }, [shown, layout]);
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
    // Until a file is there, its pages are blank sheets.
    const stops = numbersOf(key)
      .map((n) => mushafPagesPath(layout, n))
      .filter((path) => !cache.has(path))
      .map((path) => keepLoading(path, () => setFetched((count) => count + 1)));
    return () => stops.forEach((stop) => stop());
  }, [key, layout]);

  const pages = new Map<number, MushafPage[]>();
  for (const n of numbersOf(key)) {
    const loaded = loadedPages(n, layout);
    if (loaded) pages.set(n, loaded);
  }
  return pages;
};
