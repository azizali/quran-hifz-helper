import { describe, expect, it } from "vitest";
import { surahs } from "./config";
import { juzOf, juzPassages, type JuzTradition } from "./juz";

describe.each<JuzTradition>(["madani", "indopak"])("the %s juz", (tradition) => {
  it("hold every ayah of the Quran once", () => {
    const seen = new Map<string, number>();
    for (let juz = 1; juz <= 30; juz++) {
      for (const { surahNumber, ayatRange } of juzPassages(juz, tradition)) {
        for (let n = ayatRange[0]; n <= ayatRange[1]; n++) {
          const key = `${surahNumber}:${n}`;
          expect(seen.has(key)).toBe(false);
          seen.set(key, juz);
        }
      }
    }
    expect(seen.size).toBe(surahs.reduce((sum, surah) => sum + surah.numberOfAyats, 0));
  });

  it("agree with juzOf at their first and last ayah", () => {
    for (let juz = 1; juz <= 30; juz++) {
      const passages = juzPassages(juz, tradition);
      const [first, last] = [passages[0], passages[passages.length - 1]];
      expect(juzOf(first.surahNumber, first.ayatRange[0], tradition)).toBe(juz);
      expect(juzOf(last.surahNumber, last.ayatRange[1], tradition)).toBe(juz);
    }
  });
});
