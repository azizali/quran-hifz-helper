import { describe, expect, it } from "vitest";
import { CHUNK_AYAHS, chunkAt, chunkHolds, nextChunkStart } from "./chunks";

const tracks = Array.from({ length: 45 }, (_, i) => i);

describe("pieces of a long range", () => {
  it("takes at most CHUNK_AYAHS tracks from where it starts", () => {
    expect(chunkAt(tracks, 0)).toHaveLength(CHUNK_AYAHS);
    expect(chunkAt(tracks, 7)[0]).toBe(7);
    expect(chunkAt(tracks, 40)).toEqual([40, 41, 42, 43, 44]);
  });

  it("finds the next piece until the range ends", () => {
    expect(nextChunkStart(0, 45)).toBe(20);
    expect(nextChunkStart(20, 45)).toBe(40);
    expect(nextChunkStart(40, 45)).toBeNull();
    // A range that fits in one piece has no next one.
    expect(nextChunkStart(0, 20)).toBeNull();
  });

  it("knows which tracks a piece holds, short last piece included", () => {
    expect(chunkHolds(20, 20, 45)).toBe(true);
    expect(chunkHolds(20, 39, 45)).toBe(true);
    expect(chunkHolds(20, 40, 45)).toBe(false);
    expect(chunkHolds(40, 44, 45)).toBe(true);
    expect(chunkHolds(40, 45, 45)).toBe(false);
    expect(chunkHolds(20, 19, 45)).toBe(false);
  });
});
