import { JUZ_COUNT, juzPassages, PARA_NAMES, type JuzTradition } from "../../_main/juz";
import { itemLabel, wholeSurah, type Playlist, type PlaylistItem } from "./playlists";

const range = (surahNumber: number, from: number, to = from): PlaylistItem => ({
  surahNumber,
  ayatRange: [from, to],
});

const wholeSurahs = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => wholeSurah(from + i));

const recommended = (
  playlist: Omit<Playlist, "days" | "createdAt" | "recommended"> & Partial<Pick<Playlist, "days">>
): Playlist => ({
  days: [],
  ...playlist,
  createdAt: 0,
  recommended: true,
});

/** Shipped with the app. Ids are stable so a playing one survives an app update. */
export const RECOMMENDED_PLAYLISTS: Playlist[] = [
  recommended({
    id: "rec-manzil",
    name: "Manzil",
    description: "The ayahs of the Manzil, recited for protection and healing",
    items: [
      wholeSurah(1),
      range(2, 1, 5),
      range(2, 163),
      range(2, 255, 257),
      range(2, 284, 286),
      range(3, 18),
      range(3, 26, 27),
      range(7, 54, 56),
      range(17, 110, 111),
      range(23, 115, 118),
      range(37, 1, 11),
      range(55, 33, 40),
      range(59, 21, 24),
      range(72, 1, 4),
      wholeSurah(109),
      wholeSurah(112),
      wholeSurah(113),
      wholeSurah(114),
    ],
  }),
  recommended({
    id: "rec-ruqyah",
    name: "Ruqyah",
    description: "Ayahs commonly recited for ruqyah, for healing and protection",
    items: [
      wholeSurah(1),
      range(2, 1, 5),
      range(2, 102),
      range(2, 163, 164),
      range(2, 255, 257),
      range(2, 285, 286),
      range(3, 18, 19),
      range(7, 54, 56),
      range(7, 117, 122),
      range(10, 81, 82),
      range(20, 69),
      range(23, 115, 118),
      range(37, 1, 10),
      range(46, 29, 32),
      range(55, 33, 36),
      range(59, 21, 24),
      range(72, 1, 9),
      wholeSurah(112),
      wholeSurah(113),
      wholeSurah(114),
    ],
  }),
  recommended({
    id: "rec-before-sleep",
    name: "Before sleep",
    description: "Surahs and ayahs from the Sunnah for the night",
    items: [
      wholeSurah(32),
      wholeSurah(67),
      range(2, 255),
      range(2, 285, 286),
      wholeSurah(109),
      wholeSurah(112),
      wholeSurah(113),
      wholeSurah(114),
    ],
  }),
  recommended({
    id: "rec-friday-kahf",
    name: "Friday: Al-Kahf",
    description: "Surah Al-Kahf, recited on Fridays",
    days: [5],
    items: [wholeSurah(18)],
  }),
  recommended({
    id: "rec-last-ten",
    name: "Last ten surahs",
    description: "Al-Fil to An-Nas, short surahs for salah",
    items: wholeSurahs(105, 114),
  }),
];

/**
 * Each of the 30 juz as its own playlist. "Juz" and "para" are two words for
 * the same thirty parts, so every name carries both. The parts start where the
 * reader's mushaf starts them (see _main/juz.ts): a South Asian para is also
 * named by its opening words.
 */
export const juzPlaylistId = (juz: number) => `rec-juz-${juz}`;

export const juzPlaylists = (tradition: JuzTradition): Playlist[] =>
  Array.from({ length: JUZ_COUNT }, (_, i) => {
    const juz = i + 1;
    const items = juzPassages(juz, tradition);
    const first = items[0];
    const last = items[items.length - 1];
    const span = `${itemLabel({ ...first, ayatRange: [first.ayatRange[0], first.ayatRange[0]] })} to ${itemLabel({
      ...last,
      ayatRange: [last.ayatRange[1], last.ayatRange[1]],
    })}`;
    return recommended({
      id: juzPlaylistId(juz),
      name: `Juz ${juz} · Para ${juz}`,
      description: tradition === "indopak" ? `${PARA_NAMES[i]}. ${span}` : span,
      items,
    });
  });
