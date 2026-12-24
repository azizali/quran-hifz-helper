import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { surahs } from "../../_main/config";
import { isNativePlatform } from "../../_main/platform";
import {
  deleteAyahs,
  getAverageAyahBytes,
  getDownloadedAyahs,
  subscribeToDownloadChanges,
} from "../../native-audio/downloadManager";
import {
  cancelDownload,
  clearDownloadError,
  downloadStateOf,
  startDownload,
  subscribeToDownloads,
} from "../../native-audio/offlineDownloads";
import {
  deleteWebAyahs,
  getWebDownloadedAyahs,
  isWebStorageAvailable,
  subscribeToWebDownloadChanges,
} from "../../native-audio/webDownloads";
import type { QariKey } from "../controls/qari";

// Used for the size estimate until some ayat of the surah are saved.
const FALLBACK_AYAH_BYTES = 100 * 1024;

type Saved = { ayat: Set<number>; avgBytes: number };
const NOTHING_SAVED: Saved = { ayat: new Set(), avgBytes: FALLBACK_AYAH_BYTES };

/** Can this device save ayat for offline use? Native uses files, the browser uses its cache. */
export const canSaveOffline = () => isNativePlatform() || isWebStorageAvailable();

const readSaved = async (surahNumber: number, qariKey: QariKey): Promise<Saved> => {
  if (!isNativePlatform()) {
    const ayat = await getWebDownloadedAyahs(surahNumber, qariKey, surahs[surahNumber - 1].numberOfAyats);
    return { ayat, avgBytes: FALLBACK_AYAH_BYTES };
  }
  const [ayat, average] = await Promise.all([
    getDownloadedAyahs(surahNumber, qariKey),
    getAverageAyahBytes(surahNumber, qariKey),
  ]);
  return { ayat, avgBytes: average ?? FALLBACK_AYAH_BYTES };
};

/** Which ayat of a surah are saved on this device, plus download and delete actions. */
export function useOfflineAyahs(surahNumber: number, qariKey: QariKey) {
  const [saved, setSaved] = useState(NOTHING_SAVED);
  const { progress, error } = useSyncExternalStore(subscribeToDownloads, () => downloadStateOf(surahNumber, qariKey));

  useEffect(() => {
    if (!canSaveOffline()) return;
    let latestRead = 0;
    const refresh = () => {
      const read = ++latestRead;
      readSaved(surahNumber, qariKey).then(
        (next) => read === latestRead && setSaved(next),
        (err) => console.error("Could not read what is saved for offline use:", err)
      );
    };
    refresh();
    const subscribe = isNativePlatform() ? subscribeToDownloadChanges : subscribeToWebDownloadChanges;
    const unsubscribe = subscribe(refresh);
    return () => {
      latestRead = -1; // a read that ends after a change is dropped
      unsubscribe();
      clearDownloadError(surahNumber, qariKey);
    };
  }, [surahNumber, qariKey]);

  return {
    downloaded: saved.ayat,
    avgBytes: saved.avgBytes,
    progress,
    error,
    download: useCallback((ayatNumbers: number[]) => startDownload(surahNumber, qariKey, ayatNumbers), [surahNumber, qariKey]),
    cancel: useCallback(() => cancelDownload(surahNumber, qariKey), [surahNumber, qariKey]),
    remove: useCallback(
      (ayatNumbers: number[]) => (isNativePlatform() ? deleteAyahs : deleteWebAyahs)(surahNumber, qariKey, ayatNumbers),
      [surahNumber, qariKey]
    ),
  };
}
