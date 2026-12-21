import { describe, expect, it } from "vitest";
import { findMushafLayout, toMushafPages, type StoredPage } from "./mushafLayouts";

// Two short surahs: 1 has 2 ayat, 2 has 3. "#" marks an ayah's end.
const AYAH_COUNTS = [2, 3];
const page = (p: number, lines: StoredPage["lines"]): StoredPage => ({ p, j: 1, lines });
const fullPage = (p: number, lines: StoredPage["lines"]) =>
  // Twelve lines or more make a full page, so only a surah's last line may be centred.
  page(p, [...lines, ...Array.from({ length: 12 - lines.length }, (_, i): StoredPage["lines"][number] => [20 + i, 2, 3, ""])]);

describe("toMushafPages", () => {
  it("splits a line into one group per ayah, ending each at its mark", () => {
    const [result] = toMushafPages([fullPage(1, [[1, 1, 1, "a|b|#1|c|#2"]])], AYAH_COUNTS);
    const line = result.lines[0];
    expect(line.kind).toBe("text");
    expect(line.groups.map((g) => [g.ayah, g.words.map((w) => w.text)])).toEqual([
      [1, ["a", "b", "1"]],
      [2, ["c", "2"]],
    ]);
    expect(line.groups[0].words[2].isEnd).toBe(true);
  });

  it("follows an ayah across lines: only its first line starts it", () => {
    const [result] = toMushafPages(
      [fullPage(1, [[1, 2, 1, "a|b"], [2, 2, 1, "c|#1|d"]])],
      AYAH_COUNTS
    );
    expect(result.lines[0].groups[0].startsAyah).toBe(true);
    expect(result.lines[1].groups[0]).toMatchObject({ ayah: 1, startsAyah: false });
    expect(result.lines[1].groups[1]).toMatchObject({ ayah: 2, startsAyah: true });
  });

  it("numbers an ayah's words across its lines, leaving out the end marks", () => {
    const [result] = toMushafPages([fullPage(1, [[1, 2, 1, "a|b"], [2, 2, 1, "c|#1|d"], [3, 2, 2, "e|f"]])], AYAH_COUNTS);
    const places = result.lines.slice(0, 3).map((l) => l.groups.map((g) => g.firstWord));
    expect(places).toEqual([[0], [2, 0], [1]]);
  });

  it("gives no place to words of an ayah the pages open in the middle of", () => {
    const [result] = toMushafPages([fullPage(1, [[1, 2, 2, "y|z|#2|a"]])], AYAH_COUNTS);
    expect(result.lines[0].groups.map((g) => g.firstWord)).toEqual([null, 0]);
  });

  it("reads a banner and the basmala from their ayah numbers", () => {
    const [result] = toMushafPages([fullPage(1, [[1, 2, 0, ""], [2, 2, -1, "bismi|llah"]])], AYAH_COUNTS);
    expect(result.lines[0]).toMatchObject({ kind: "name", groups: [] });
    expect(result.lines[1].kind).toBe("basmala");
    expect(result.lines[1].groups[0].words.map((w) => w.text)).toEqual(["bismi", "llah"]);
  });

  it("lets only the line that ends a surah sit centred on a full page", () => {
    const [result] = toMushafPages([fullPage(1, [[1, 1, 1, "a|#1"], [2, 1, 2, "b|#2"]])], AYAH_COUNTS);
    expect(result.lines[0].mayCentre).toBe(false);
    expect(result.lines[1].mayCentre).toBe(true);
  });

  it("lets every line of a short opening page sit centred", () => {
    const [result] = toMushafPages([page(1, [[1, 1, 1, "a|#1"]])], AYAH_COUNTS);
    expect(result.lines[0].mayCentre).toBe(true);
  });
});

describe("findMushafLayout", () => {
  it("finds a printed layout and none for the list", () => {
    expect(findMushafLayout("indopak15")?.script).toBe("indopak");
    expect(findMushafLayout("list")).toBeNull();
  });
});
