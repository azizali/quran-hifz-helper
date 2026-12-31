import { describe, expect, it } from "vitest";
import type { TrackUrl } from "../_main/types";
import { defaultQariKey } from "./controls/qari";
import { getActiveAyatNumber, getTrackSurahNumber, getTracksToPlay } from "./utils";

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
