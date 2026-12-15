import { describe, expect, it } from "vitest";
import { defaultQariKey } from "../controls/qari";
import {
  getPlaylistTracks,
  describeDays,
  describePlaylist,
  itemLabel,
  itemStartIndexes,
  passageHolding,
  playlistsForToday,
  samePlayback,
  validItems,
  wholeSurah,
  type Playlist,
  type PlaylistItem,
} from "./playlists";

const playlist = (items: PlaylistItem[], extra: Partial<Playlist> = {}): Playlist =>
  ({ id: "p", name: "Test", items, days: [], createdAt: 0, ...extra });

describe("playlist passages", () => {
  it("labels a whole surah, one ayah and a span", () => {
    expect(itemLabel(wholeSurah(67))).toBe("Al-Mulk");
    expect(itemLabel({ surahNumber: 2, ayatRange: [102, 102] })).toBe("Al-Baqarah 102");
    expect(itemLabel({ surahNumber: 2, ayatRange: [255, 257] })).toBe("Al-Baqarah 255–257");
  });

  it("counts surahs when every passage is whole, otherwise passages", () => {
    expect(describePlaylist(playlist([wholeSurah(112), wholeSurah(113)]))).toBe("2 surahs · 9 ayahs");
    expect(describePlaylist(playlist([{ surahNumber: 2, ayatRange: [255, 255] }]))).toBe("1 passage · 1 ayah");
  });

  it("drops passages that point outside the Quran", () => {
    const good: PlaylistItem = { surahNumber: 1, ayatRange: [1, 7] };
    const items: PlaylistItem[] = [
      good,
      { surahNumber: 1, ayatRange: [5, 9] }, // past the surah's end
      { surahNumber: 1, ayatRange: [4, 2] }, // backwards
      { surahNumber: 115, ayatRange: [1, 1] }, // no such surah
    ];
    expect(validItems(items)).toEqual([good]);
  });

  it("finds where each passage starts in the queue, skipping invalid ones", () => {
    const items: PlaylistItem[] = [
      { surahNumber: 1, ayatRange: [1, 7] },
      { surahNumber: 1, ayatRange: [9, 9] },
      { surahNumber: 67, ayatRange: [1, 5] },
      { surahNumber: 112, ayatRange: [1, 4] },
    ];
    expect(itemStartIndexes(playlist(items))).toEqual([0, 7, 12]);
  });
});

describe("playlist plans", () => {
  it("describes its days, every day as such", () => {
    expect(describeDays([4, 1])).toBe("Mon, Thu");
    expect(describeDays([0, 1, 2, 3, 4, 5, 6])).toBe("Every day");
  });

  it("picks the playlists planned for today", () => {
    const monday = new Date(2026, 11, 14);
    const lists = [playlist([], { id: "a", days: [1] }), playlist([], { id: "b", days: [2] })];
    expect(playlistsForToday(lists, monday).map((p) => p.id)).toEqual(["a"]);
  });

  it("reuses loaded audio when only the name or days change", () => {
    const items = [wholeSurah(67)];
    expect(samePlayback(playlist(items, { name: "A" }), playlist(items, { name: "B", days: [3] }))).toBe(true);
    expect(samePlayback(playlist(items), playlist([wholeSurah(68)]))).toBe(false);
    expect(samePlayback(null, playlist(items))).toBe(false);
  });
});

describe("passageHolding", () => {
  // Al-Fatihah 1–7, then Al-Mulk 1–2, then Al-Fatihah again: ayah 1:1 is in two passages.
  const items: PlaylistItem[] = [
    { surahNumber: 1, ayatRange: [1, 7] },
    { surahNumber: 67, ayatRange: [1, 2] },
    { surahNumber: 1, ayatRange: [1, 7] },
  ];
  const list = playlist(items);
  const tracks = getPlaylistTracks(list, defaultQariKey);
  const starts = itemStartIndexes(list);
  const urlOf = (surah: number, ayah: number) =>
    tracks.find((t) => t.surahNumber === surah && t.ayatNumber === ayah)!.trackUrl;

  it("keeps the passage shown when it holds the ayah", () => {
    expect(passageHolding(2, items, starts, tracks, urlOf(1, 1))).toBe(2);
    expect(passageHolding(0, items, starts, tracks, urlOf(1, 1))).toBe(0);
  });

  it("looks ahead before looking back", () => {
    expect(passageHolding(1, items, starts, tracks, urlOf(1, 3))).toBe(2);
    expect(passageHolding(2, items, starts, tracks, urlOf(67, 2))).toBe(1);
  });

  it("stays on a passage that still exists when nothing holds the ayah", () => {
    expect(passageHolding(9, items, starts, tracks, "missing")).toBe(2);
  });
});
