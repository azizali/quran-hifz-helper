import { describe, expect, it } from "vitest";
import { barTarget, barValue, queueToTrack, trackToQueue } from "./position";

describe("the playback bar", () => {
  it("keeps counting past the 20th ayah instead of starting over", () => {
    const end20 = barValue({ index: 19, positionSeconds: 10, durationSeconds: 10 });
    const start21 = barValue({ index: 20, positionSeconds: 0, durationSeconds: 8 });
    expect(end20).toBe(20);
    expect(start21).toBe(20);
  });

  it("stays at the ayah's start while its length is unknown", () => {
    expect(barValue({ index: 4, positionSeconds: 3, durationSeconds: 0 })).toBe(4);
  });

  it("turns a point on the bar into an ayah and a place in it", () => {
    expect(barTarget(2.5, 10)).toEqual({ index: 2, fraction: 0.5 });
    expect(barTarget(10, 10)).toEqual({ index: 9, fraction: 1 });
    expect(barTarget(0, 10)).toEqual({ index: 0, fraction: 0 });
  });
});

describe("the apps' queue with repeats", () => {
  // 5 ayat, each twice, so a pass is 10 entries.
  it("finds the ayah of a queue entry, in any pass", () => {
    expect(queueToTrack(3, 5, 2)).toBe(1);
    expect(queueToTrack(13, 5, 2)).toBe(1);
  });

  it("seeks within the pass now playing", () => {
    expect(trackToQueue(4, 3, 5, 2)).toBe(8);
    expect(trackToQueue(4, 13, 5, 2)).toBe(18);
    expect(trackToQueue(0, -1, 5, 2)).toBe(0);
  });
});
