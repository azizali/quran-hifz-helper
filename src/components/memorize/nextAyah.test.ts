import { describe, expect, it } from "vitest";
import { nextInMushaf, nextInPlaylist } from "./nextAyah";

describe("nextInMushaf", () => {
  it("goes to the next ayah of the surah", () => {
    expect(nextInMushaf({ surah: 112, ayah: 2 })).toEqual({ surah: 112, ayah: 3 });
  });
  it("runs on into the next surah, and stops after the last", () => {
    expect(nextInMushaf({ surah: 112, ayah: 4 })).toEqual({ surah: 113, ayah: 1 });
    expect(nextInMushaf({ surah: 114, ayah: 6 })).toBeNull();
  });
});

describe("nextInPlaylist", () => {
  const items = [
    { surahNumber: 112, ayatRange: [3, 4] as [number, number] },
    { surahNumber: 2, ayatRange: [255, 256] as [number, number] },
  ];
  it("steps through a passage, then into the next one, and stops after the last", () => {
    expect(nextInPlaylist({ surah: 112, ayah: 3, passage: 0 }, items)).toEqual({ surah: 112, ayah: 4, passage: 0 });
    expect(nextInPlaylist({ surah: 112, ayah: 4, passage: 0 }, items)).toEqual({ surah: 2, ayah: 255, passage: 1 });
    expect(nextInPlaylist({ surah: 2, ayah: 256, passage: 1 }, items)).toBeNull();
  });
});
