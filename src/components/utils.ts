import type { TrackObject, TrackUrl } from "../_main/types";
import qaris, { defaultQariKey, type QariKey } from "./controls/qari";

export { scrollTrackIntoView } from "./ayatScroll";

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
