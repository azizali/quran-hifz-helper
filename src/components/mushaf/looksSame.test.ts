import { describe, expect, it } from "vitest";
import { looksSame } from "./looksSame";
import type { PageView } from "./MushafPage";
import { toMushafPages } from "./mushafLayouts";

const [page] = toMushafPages([{ p: 1, j: 1, lines: [[1, 2, 0, ""], [2, 2, 1, "a|b|#1|c|#2"]] }], [7, 286]);
const view = (memorize: Partial<NonNullable<PageView["memorize"]>> = {}, hidden: number[] = []): PageView => ({
  script: "uthmani",
  stateOf: (_, ayah) => (hidden.includes(ayah) ? "concealed" : "in"),
  trackUrlOf: () => undefined,
  memorize: { statusOf: () => undefined, mistakesOf: () => undefined, marking: null, focus: null, ...memorize },
});
const at = (ayah: number) => ({ surah: 2, ayah, word: 0, text: "a" });

describe("looksSame", () => {
  it("is so for a change on another page", () => {
    expect(looksSame(page, view(), view({ statusOf: (_, n) => (n === 9 ? "revise" : undefined), marking: at(9) }, [9]))).toBe(true);
  });

  it("is not for the range reaching an ayah on this page", () => {
    expect(looksSame(page, { ...view(), inRange: () => true }, { ...view(), inRange: (_, n) => n !== 2 })).toBe(false);
    expect(looksSame(page, { ...view(), inRange: () => true }, { ...view(), inRange: () => true })).toBe(true);
  });

  it("is not for a status, mistake, open word, focused ayah or hidden ayah on this one", () => {
    const mistakes = { 0: "word" } as const;
    for (const changed of [
      view({ statusOf: (_, n) => (n === 2 ? "revise" : undefined) }),
      view({ mistakesOf: (_, n) => (n === 2 ? mistakes : undefined) }),
      view({ marking: at(2) }),
      view({ focus: { surah: 2, ayah: 2, revealKey: "2:2" } }),
      view({}, [2]),
    ]) {
      expect(looksSame(page, view(), changed)).toBe(false);
    }
  });
});
