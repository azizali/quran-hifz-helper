import { describe, expect, it, vi } from "vitest";
import type { TrackUrl } from "../_main/types";
import { defaultQariKey } from "./controls/qari";
import { getActiveAyatNumber, getTrackSurahNumber, getTracksToPlay, scrollTrackIntoView } from "./utils";

describe("getTracksToPlay", () => {
  it("lists one track per ayah of the range, in order", () => {
    const tracks = getTracksToPlay([255, 257], 2, defaultQariKey);
    expect(tracks.map((t) => t.ayatNumber)).toEqual([255, 256, 257]);
    expect(tracks.every((t) => t.surahNumber === 2)).toBe(true);
    expect(tracks[0].trackUrl).toMatch(/\/002255\.mp3$/);
  });

  it("gives one track for a one-ayah range", () => {
    expect(getTracksToPlay([7, 7], 1, defaultQariKey)).toHaveLength(1);
  });
});

describe("reading a track URL", () => {
  const url = getTracksToPlay([30, 30], 67, defaultQariKey)[0].trackUrl;

  it("finds its ayah and surah from the SSSAAA code", () => {
    expect(getActiveAyatNumber(url)).toBe(30);
    expect(getTrackSurahNumber(url)).toBe(67);
  });

  it("reads 0 when there is no track", () => {
    expect(getActiveAyatNumber("" as TrackUrl)).toBe(0);
    expect(getTrackSurahNumber("" as TrackUrl)).toBe(0);
  });
});

describe("scrollTrackIntoView", () => {
  const listWith = (follow: string | null) => {
    const list = document.createElement("div");
    list.setAttribute("data-ayat-list", "");
    if (follow) list.dataset.follow = follow;
    const row = document.createElement("span");
    row.dataset.trackUrl = "https://example.com/067005.mp3";
    list.append(row);
    document.body.append(list);
    // Off screen, below the list.
    row.getBoundingClientRect = () => ({ top: 900, bottom: 930, height: 30, left: 0, right: 10 }) as DOMRect;
    list.getBoundingClientRect = () => ({ top: 0, bottom: 500, height: 500, left: 0, right: 400 }) as DOMRect;
    list.scrollTo = vi.fn();
    return list;
  };

  it("brings the playing ayah into view", () => {
    const list = listWith(null);
    scrollTrackIntoView("https://example.com/067005.mp3");
    expect(list.scrollTo).toHaveBeenCalled();
    list.remove();
  });

  it("leaves a list alone once its reader has scrolled away", () => {
    const list = listWith("off");
    scrollTrackIntoView("https://example.com/067005.mp3");
    expect(list.scrollTo).not.toHaveBeenCalled();
    list.remove();
  });
});
