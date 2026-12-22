import { describe, expect, it } from "vitest";
import { nextInMushaf, nextInPlaylist } from "./nextAyah";

describe("nextInMushaf", () => {
  it("goes to the next ayah of the surah", () => {
    expect(nextInMushaf({ surah: 112, ayah: 2, revealKey: "112:2" })).toEqual({ surah: 112, ayah: 3, revealKey: "112:3" });
  });
  it("runs on into the next surah, and stops after the last", () => {
    expect(nextInMushaf({ surah: 112, ayah: 4, revealKey: "112:4" })).toEqual({ surah: 113, ayah: 1, revealKey: "113:1" });
    expect(nextInMushaf({ surah: 114, ayah: 6, revealKey: "114:6" })).toBeNull();
  });
});

describe("nextInPlaylist", () => {
  const items = [
    { surahNumber: 112, ayatRange: [3, 4] as [number, number] },
    { surahNumber: 2, ayatRange: [255, 256] as [number, number] },
  ];
  it("steps through a passage, then into the next one, and stops after the last", () => {
    expect(nextInPlaylist({ surah: 112, ayah: 3, revealKey: "0:3" }, items)).toEqual({ surah: 112, ayah: 4, revealKey: "0:4" });
    expect(nextInPlaylist({ surah: 112, ayah: 4, revealKey: "0:4" }, items)).toEqual({ surah: 2, ayah: 255, revealKey: "1:255" });
    expect(nextInPlaylist({ surah: 2, ayah: 256, revealKey: "1:256" }, items)).toBeNull();
  });
});
