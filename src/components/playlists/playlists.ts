import { surahs } from "../../_main/config";
import type { TrackObject } from "../../_main/types";
import type { SelectionRange } from "../controls/libraryTypes";
import type { QariKey } from "../controls/qari";
import { getTracksToPlay } from "../utils";

/** One passage of a playlist: a surah and the ayahs to play from it. */
export type PlaylistItem = {
  surahNumber: number;
  ayatRange: SelectionRange;
};

export type Playlist = {
  id: string;
  name: string;
  /** One line under the name; recommended playlists say what they are for. */
  description?: string;
  items: PlaylistItem[];
  /** Days of the week it is planned for, 0 = Sunday. Empty means any day. */
  days: number[];
  createdAt: number;
  /** Shipped with the app: can be played and copied, not edited. */
  recommended?: boolean;
};

export const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const createPlaylistId = () => `pl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const surahOf = (item: PlaylistItem) => surahs[item.surahNumber - 1];

export const wholeSurah = (surahNumber: number): PlaylistItem => ({
  surahNumber,
  ayatRange: [1, surahs[surahNumber - 1].numberOfAyats],
});

export const isWholeSurah = (item: PlaylistItem) =>
  item.ayatRange[0] === 1 && item.ayatRange[1] === surahOf(item)?.numberOfAyats;

export const itemAyahCount = (item: PlaylistItem) => item.ayatRange[1] - item.ayatRange[0] + 1;

/** "Al-Mulk", "Al-Baqarah 102" or "Al-Baqarah 255–257". */
export const itemLabel = (item: PlaylistItem) => {
  const surah = surahOf(item);
  if (!surah) return `Surah ${item.surahNumber}`;
  if (isWholeSurah(item)) return surah.name;
  const [from, to] = item.ayatRange;
  return from === to ? `${surah.name} ${from}` : `${surah.name} ${from}–${to}`;
};

export const playlistAyahCount = (playlist: Playlist) =>
  playlist.items.reduce((sum, item) => sum + itemAyahCount(item), 0);

/** "37 surahs · 564 ayahs" or "20 passages · 104 ayahs". */
export const describePlaylist = (playlist: Playlist) => {
  const count = playlist.items.length;
  const allWhole = count > 0 && playlist.items.every(isWholeSurah);
  const unit = allWhole ? (count === 1 ? "surah" : "surahs") : count === 1 ? "passage" : "passages";
  const ayahs = playlistAyahCount(playlist);
  return `${count} ${unit} · ${ayahs} ${ayahs === 1 ? "ayah" : "ayahs"}`;
};

/** "Mon, Thu" or "" for any day. */
export const describeDays = (days: number[]) =>
  days.length === 7 ? "Every day" : [...days].sort().map((d) => DAY_SHORT[d]).join(", ");

/** Drops passages that point outside the Quran, e.g. from a damaged saved copy. */
const isValidItem = (item: PlaylistItem) => {
  const surah = surahOf(item);
  if (!surah || !Array.isArray(item.ayatRange)) return false;
  const [from, to] = item.ayatRange;
  return Number.isInteger(from) && Number.isInteger(to) && from >= 1 && from <= to && to <= surah.numberOfAyats;
};

export const validItems = (items: PlaylistItem[]) => items.filter(isValidItem);

/** Every ayah of the playlist, in order, as one queue. */
export const getPlaylistTracks = (playlist: Playlist, qariKey: QariKey): TrackObject[] =>
  validItems(playlist.items).flatMap((item) => getTracksToPlay(item.ayatRange, item.surahNumber, qariKey));

/** Index in the queue where each passage starts. */
export const itemStartIndexes = (playlist: Playlist): number[] => {
  const starts: number[] = [];
  let index = 0;
  for (const item of validItems(playlist.items)) {
    starts.push(index);
    index += itemAyahCount(item);
  }
  return starts;
};

/**
 * The passage that holds the ayah playing. The same ayah can be in two
 * passages, so the one shown is kept if it holds it, then the ones after it,
 * then the ones before.
 */
export const passageHolding = (
  shown: number,
  items: PlaylistItem[],
  itemStarts: number[],
  tracks: TrackObject[],
  trackUrl: string
): number => {
  const holds = (i: number) =>
    tracks.slice(itemStarts[i], itemStarts[i] + itemAyahCount(items[i])).some((t) => t.trackUrl === trackUrl);
  const indexes = items.map((_, i) => i);
  const order = [
    ...indexes.filter((i) => i === shown),
    ...indexes.filter((i) => i > shown),
    ...indexes.filter((i) => i < shown),
  ];
  return order.find(holds) ?? Math.min(shown, Math.max(items.length - 1, 0));
};

/** A key that changes only when what plays changes (not the name or days). */
export const playbackKey = (playlist: Playlist | null) => (playlist ? JSON.stringify(playlist.items) : "");

/** Same passages in the same order, so the audio already loaded can be reused. */
export const samePlayback = (a: Playlist | null, b: Playlist | null) =>
  a !== null && b !== null && playbackKey(a) === playbackKey(b);

/** Playlists planned for today's day of the week. */
export const playlistsForToday = (playlists: Playlist[], now = new Date()) =>
  playlists.filter((p) => p.days.includes(now.getDay()));

/** Key of a shown ayah in Memorize mode while a playlist plays. */
export const revealKey = (itemIndex: number, ayatNumber: number) => `${itemIndex}:${ayatNumber}`;

/** Scrolls the list so a passage's heading is at the top. */
export const scrollPassageIntoView = (itemIndex: number, smooth = true) => {
  const section = document.querySelector<HTMLElement>(`[data-passage="${itemIndex}"]`);
  const list = section?.closest<HTMLElement>("[data-ayat-list]");
  if (!section || !list) return;
  const top = list.scrollTop + section.getBoundingClientRect().top - list.getBoundingClientRect().top;
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  list.scrollTo({ top: Math.max(0, top), behavior: smooth && !reduceMotion ? "smooth" : "auto" });
};
