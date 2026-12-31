import { describe, expect, it } from "vitest";
import { getTracksToPlay } from "../utils";
import { defaultQariKey } from "../controls/qari";
import { createPlaylistQueue } from "./playlistQueue";
import type { PlaylistItem } from "./playlists";

const urlOf = (surah: number, ayah: number) => getTracksToPlay([ayah, ayah], surah, defaultQariKey)[0].trackUrl;
const queueOf = (items: PlaylistItem[]) =>
  createPlaylistQueue(items, items.flatMap((item) => getTracksToPlay(item.ayatRange, item.surahNumber, defaultQariKey)));

describe("a playlist's queue", () => {
  // Al-Fatihah 1–7, then Al-Mulk 1–2, then Al-Fatihah 2–4 again.
  const queue = queueOf([
    { surahNumber: 1, ayatRange: [1, 7] },
    { surahNumber: 67, ayatRange: [1, 2] },
    { surahNumber: 1, ayatRange: [2, 4] },
  ]);

  it("goes from a passage's ayah to its track and its place in the queue", () => {
    expect(queue.trackUrlAt({ passage: 1, offset: 1 })).toBe(urlOf(67, 2));
    expect(queue.indexOf({ passage: 1, offset: 1 })).toBe(8);
    expect(queue.indexOf({ passage: 2, offset: 0 })).toBe(9);
  });

  it("takes a repeated ayah for the one in the passage shown", () => {
    expect(queue.placeOf(urlOf(1, 3), 0)).toEqual({ passage: 0, offset: 2 });
    expect(queue.placeOf(urlOf(1, 3), 2)).toEqual({ passage: 2, offset: 1 });
  });

  it("looks ahead of the passage shown before looking back", () => {
    expect(queue.placeOf(urlOf(1, 3), 1)).toEqual({ passage: 2, offset: 1 });
    expect(queue.placeOf(urlOf(67, 2), 2)).toEqual({ passage: 1, offset: 1 });
    expect(queue.placeOf("missing", 0)).toBeUndefined();
  });

  it("gives the track to one copy of a repeated ayah, so playback scrolls to that one", () => {
    const copies = [{ passage: 0, offset: 2 }, { passage: 2, offset: 1 }];
    const owners = (shown: number) => copies.map((copy) => queue.ownTrackUrlAt(copy, shown) !== undefined);
    expect(owners(0)).toEqual([true, false]);
    expect(owners(1)).toEqual([false, true]);
    expect(owners(2)).toEqual([false, true]);
  });
});
