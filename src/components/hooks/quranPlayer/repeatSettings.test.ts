import { describe, expect, it } from "vitest";
import type { TrackObject, TrackUrl } from "../../../_main/types";
import {
  REPEAT_FOREVER,
  baseTrackUrl,
  describeProgress,
  describeRepeat,
  describeRepeatShort,
  expandForQueue,
  isPlayOnce,
} from "./repeatSettings";

const track = (ayatNumber: number): TrackObject => ({
  surahNumber: 67,
  ayatNumber,
  trackUrl: `https://x/067${String(ayatNumber).padStart(3, "0")}.mp3` as TrackUrl,
});

describe("describing repeats", () => {
  it("calls one play of each ayah and of the range 'once'", () => {
    expect(isPlayOnce({ each: 1, whole: 1 })).toBe(true);
    expect(describeRepeat({ each: 1, whole: 1 })).toBe("Play once");
    expect(describeRepeatShort({ each: 1, whole: 1 })).toBe("Once");
  });

  it("names each part that repeats, and a loop", () => {
    expect(describeRepeat({ each: 3, whole: 5 })).toBe("3× each · 5× range");
    expect(describeRepeat({ each: 1, whole: REPEAT_FOREVER })).toBe("loop");
    expect(describeRepeatShort({ each: 3, whole: REPEAT_FOREVER })).toBe("3× · ∞");
  });

  it("shows progress only for the parts that repeat", () => {
    const counters = { ayatPlay: 2, rangePass: 4 };
    expect(describeProgress(214, { each: 1, whole: 1 }, counters)).toBe("Ayah 214");
    expect(describeProgress(214, { each: 3, whole: 10 }, counters)).toBe("Ayah 214 · play 2 of 3 · pass 4 of 10");
    expect(describeProgress(214, { each: 1, whole: REPEAT_FOREVER }, counters)).toBe("Ayah 214 · pass 4 of ∞");
  });
});

describe("expandForQueue", () => {
  const tracks = [track(1), track(2)];

  it("repeats each ayah in a row, then the whole range", () => {
    const entries = expandForQueue(tracks, { each: 2, whole: 2 }, true);
    expect(entries.map((e) => e.track.ayatNumber)).toEqual([1, 1, 2, 2, 1, 1, 2, 2]);
  });

  it("gives every copy its own id that maps back to the track", () => {
    const entries = expandForQueue(tracks, { each: 2, whole: 1 }, true);
    const ids = entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe(tracks[0].trackUrl);
    expect(ids.map(baseTrackUrl)).toEqual(entries.map((e) => e.track.trackUrl));
  });

  it("leaves a looping range, or one that cannot be expanded, to the player", () => {
    expect(expandForQueue(tracks, { each: 1, whole: REPEAT_FOREVER }, true)).toHaveLength(2);
    expect(expandForQueue(tracks, { each: 1, whole: 3 }, false)).toHaveLength(2);
  });
});
