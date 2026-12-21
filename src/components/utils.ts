import type { TrackObject, TrackUrl } from "../_main/types";
import qaris, { defaultQariKey, type QariKey } from "./controls/qari";

const audioExtention = "mp3"; // 'opus' | 'mp3'
const audioSrcBaseUrl = `https://everyayah.com/data`;

export const getTracksToPlay = (
  ayatRange: [number, number],
  surahNumber: number,
  qariKey: QariKey
): TrackObject[] => {
  const [startingAyatNumber, endingAyatNumber] = ayatRange;
  let ayatNumber = startingAyatNumber - 1;

  const trackObjects: TrackObject[] = Array.from({
    length: endingAyatNumber - ayatNumber,
  }).map(() => {
    ayatNumber++;

    const track = `${surahNumber.toString().padStart(3, "0")}${ayatNumber
      .toString()
      .padStart(3, "0")}`;

    const qariUrlPath = (qaris[qariKey] ?? qaris[defaultQariKey]).urlPath;
    const trackUrl: TrackUrl =
      `${audioSrcBaseUrl}/${qariUrlPath}/${track}.${audioExtention}` as TrackUrl;

    return {
      surahNumber,
      ayatNumber,
      trackUrl,
    };
  });

  return trackObjects;
};

/**
 * Bring the playing ayah's row into the ayat list's view. Rows already fully
 * visible stay put; otherwise the row is centred, or, when it is too tall to
 * centre, its first line is placed at the top so reading starts there.
 * A list marked data-follow="off" stays put: its reader has scrolled away.
 */
export const scrollTrackIntoView = (trackUrl: string) => {
  const escaped =
    window.CSS && typeof window.CSS.escape === "function"
      ? window.CSS.escape(trackUrl)
      : trackUrl.replace(/"/g, '\\"');
  const row = document.querySelector<HTMLElement>(`[data-track-url="${escaped}"]`);
  const list = row?.closest<HTMLElement>("[data-ayat-list]");
  if (!row || !list || list.dataset.follow === "off") return;

  const listBox = list.getBoundingClientRect();
  const rowBox = row.getBoundingClientRect();
  const margin = 8;
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const behavior = reduceMotion ? "auto" : "smooth";

  // A zoomed mushaf page is wider than the screen: bring the ayah's start
  // (its right edge, the text being Arabic) into view sideways too.
  const wide = list.scrollWidth > list.clientWidth + 1;
  const offSide = wide && (rowBox.right > listBox.right - margin || rowBox.right < listBox.left + margin * 4);
  const left = offSide ? list.scrollLeft + rowBox.right - (listBox.right - margin) : list.scrollLeft;
  if (rowBox.top >= listBox.top + margin && rowBox.bottom <= listBox.bottom - margin) {
    if (offSide) list.scrollTo({ left, behavior });
    return;
  }

  const rowTop = list.scrollTop + (rowBox.top - listBox.top);
  const fitsCentred = rowBox.height < listBox.height * 0.6;
  const top = fitsCentred ? rowTop - (listBox.height - rowBox.height) / 2 : rowTop - margin;
  list.scrollTo({ top: Math.max(0, top), left, behavior });
};

export const getActiveAyatNumber = (activeTrackUrl: TrackUrl): number => {
  const lengthOfAudioExtentionPlusDot = audioExtention.length + 1;
  const lengthOfTrackNumber = 6;
  const track = activeTrackUrl.slice(
    activeTrackUrl.length - lengthOfAudioExtentionPlusDot - lengthOfTrackNumber,
    activeTrackUrl.length - lengthOfAudioExtentionPlusDot
  );
  return parseInt(track.split("").slice(3).join("")) | 0;
};

/** The surah a track belongs to, from the SSSAAA code at the end of its URL. 0 when there is none. */
export const getTrackSurahNumber = (trackUrl: TrackUrl): number => {
  const code = trackUrl.match(/(\d{3})\d{3}\.[a-z0-9]+$/i);
  return code ? parseInt(code[1], 10) : 0;
};
