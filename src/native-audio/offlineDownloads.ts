import { isNativePlatform } from "../_main/platform";
import type { QariKey } from "../components/controls/qari";
import { downloadAyahs } from "./downloadManager";
import { downloadWebAyahs } from "./webDownloads";

export type DownloadProgress = { loaded: number; total: number };

/** How one surah's download by one reciter stands. */
export type DownloadState = { progress: DownloadProgress | null; error: string | null };

const IDLE: DownloadState = { progress: null, error: null };

const states = new Map<string, DownloadState>();
const running = new Map<string, AbortController>();
const listeners = new Set<() => void>();

const keyOf = (surahNumber: number, qariKey: QariKey) => `${qariKey}:${surahNumber}`;

const setState = (key: string, state: DownloadState) => {
  states.set(key, state);
  listeners.forEach((listener) => listener());
};

export const subscribeToDownloads = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const downloadStateOf = (surahNumber: number, qariKey: QariKey) => states.get(keyOf(surahNumber, qariKey)) ?? IDLE;

/**
 * Saves ayat on this device. Kept outside the screen that asked, so a download
 * goes on, and is reported against its own surah, while the reader moves on to
 * another surah or a playlist.
 */
export const startDownload = async (surahNumber: number, qariKey: QariKey, ayatNumbers: number[]): Promise<void> => {
  const key = keyOf(surahNumber, qariKey);
  if (running.has(key)) return;
  const controller = new AbortController();
  running.set(key, controller);
  setState(key, { progress: { loaded: 0, total: ayatNumbers.length }, error: null });

  let error: string | null = null;
  try {
    await (isNativePlatform() ? downloadAyahs : downloadWebAyahs)(surahNumber, qariKey, ayatNumbers, {
      signal: controller.signal,
      onProgress: (loaded, total) => setState(key, { progress: { loaded, total }, error: null }),
    });
  } catch (err) {
    // Cancelling is what the reader asked for, not a failure.
    if (!controller.signal.aborted) error = err instanceof Error ? err.message : String(err);
  } finally {
    running.delete(key);
    setState(key, { progress: null, error });
  }
};

export const cancelDownload = (surahNumber: number, qariKey: QariKey) =>
  running.get(keyOf(surahNumber, qariKey))?.abort();

/** Forgets the last failure, once the reader has moved on from it. */
export const clearDownloadError = (surahNumber: number, qariKey: QariKey) => {
  if (downloadStateOf(surahNumber, qariKey).error) setState(keyOf(surahNumber, qariKey), IDLE);
};
