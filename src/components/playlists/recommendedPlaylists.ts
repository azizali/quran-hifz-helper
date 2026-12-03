import { wholeSurah, type Playlist, type PlaylistItem } from "./playlists";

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
  recommended({
    id: "rec-juz-amma",
    name: "Juz 'Amma",
    description: "The 30th juz, An-Naba to An-Nas",
    items: wholeSurahs(78, 114),
  }),
];
