import { describe, expect, it, vi } from "vitest";
import { surahs } from "../../_main/config";
import {
  buildFlow,
  findAyah,
  firstPageOf,
  isOnScreen,
  linesOn,
  measureOf,
  pageAt,
  pageCount,
  pagesAround,
  placeAt,
  scrollTopFor,
  sourceOf,
  sourcesOf,
  isWithin,
  surahAt,
  surahBeingRead,
  yOf,
  type PageMetrics,
} from "./mushafFlow";
import { MUSHAF_LAYOUTS, toMushafPages, type MushafLayout, type StoredPage } from "./mushafLayouts";

// Typed here, since the app's own code has no Node types.
const { readFileSync } = await vi.importActual<{ readFileSync: (path: string, encoding: "utf8") => string }>("node:fs");

const AYAH_COUNTS = surahs.map((s) => s.numberOfAyats);
const VIEW = 500;
/** A 412px phone, as the app measures it. */
const PHONE: PageMetrics = { lead: 8, width: 412, sides: 32, head: 42, chrome: 140, leading: 41 };

const stored = (layout: MushafLayout, surah: number): StoredPage[] =>
  JSON.parse(readFileSync(`public/quran-text/pages/${layout}/${surah}.json`, "utf8"));
const pagesOf = (layout: MushafLayout, surah: number) => toMushafPages(stored(layout, surah), AYAH_COUNTS);

describe.each(MUSHAF_LAYOUTS.map((l) => l.id))("the page index of %s", (layout) => {
  it("agrees with the page files on every page, its lines and its surah", () => {
    const seen = new Set<number>();
    for (const { number } of surahs) {
      const pages = stored(layout, number);
      expect(firstPageOf(layout, number)).toBe(pages[0].p);
      for (const page of pages) {
        seen.add(page.p);
        expect(linesOn(layout, page.p)).toBe(page.lines.length);
        expect(measureOf(layout, page.p)).toBeGreaterThan(0);
      }
    }
    expect(seen.size).toBe(pageCount(layout));
  });

  it("reads every page from a file that holds it, the first surah printed on it", () => {
    const files = new Map(surahs.map(({ number }) => [number, new Set(stored(layout, number).map((p) => p.p))]));
    for (let page = 1; page <= pageCount(layout); page++) {
      const source = sourceOf(layout, page);
      expect(files.get(source)?.has(page)).toBe(true);
      expect(files.get(source - 1)?.has(page) ?? false).toBe(false);
    }
  });
});

describe("sourcesOf", () => {
  it("names the surahs to load for a run of pages, and stops at the covers", () => {
    expect(sourcesOf("madani15", -3, 2)).toEqual([1, 2]);
    expect(sourcesOf("madani15", 49, 50)).toEqual([2, 3]);
    expect(sourcesOf("madani15", 604, 609)).toEqual([112]);
  });
});

describe("buildFlow", () => {
  const flow = buildFlow("madani15", PHONE, 1);

  it("places each page under the one before it, a page with larger letters taking more room", () => {
    expect(flow.tops[0]).toBe(PHONE.lead);
    expect(flow.tops).toHaveLength(605);
    const heightOf = (page: number) => flow.tops[page] - flow.tops[page - 1];
    expect(heightOf(3)).toBeCloseTo(140 + 15 * flow.lineHeights[2]);
    expect(heightOf(1)).toBeLessThan(heightOf(3)); // eight lines, not fifteen
  });

  it("finds the page at any height, and the covers beyond them", () => {
    expect(pageAt(flow, -100)).toBe(1);
    expect(pageAt(flow, flow.tops[49])).toBe(50);
    expect(pageAt(flow, flow.tops[49] - 1)).toBe(49);
    expect(pageAt(flow, 1e9)).toBe(604);
  });

  it("finds the same words again at another size", () => {
    const zoomed = buildFlow("madani15", PHONE, 2);
    const place = placeAt(flow, flow.tops[299] + PHONE.head + 7.5 * flow.lineHeights[299]);
    expect(place.page).toBe(300);
    expect(place.line).toBeCloseTo(7.5);
    expect(placeAt(zoomed, yOf(zoomed, place)).line).toBeCloseTo(7.5);
    // A spot in a page's margin keeps its distance in px: the margin does not grow.
    const margin = placeAt(flow, flow.tops[299] + 10);
    expect(yOf(zoomed, margin)).toBeCloseTo(zoomed.tops[299] + 10);
  });

  it("draws only the pages near the screen, also in the longest surah and at the covers", () => {
    const [from, to] = pagesAround(flow, flow.tops[20], VIEW);
    expect(from).toBeLessThanOrEqual(20);
    expect(to).toBeGreaterThanOrEqual(22);
    expect(to - from).toBeLessThan(5);
    expect(pagesAround(flow, 0, VIEW)[0]).toBe(1);
    expect(pagesAround(flow, flow.tops[604], VIEW)[1]).toBe(604);
  });
});

describe("finding an ayah", () => {
  const flow = buildFlow("madani15", PHONE, 1);

  it("opens a surah on its banner, part-way down a shared page", () => {
    const [page] = pagesOf("madani15", 77); // Al-Mursalat starts under the end of Al-Insan
    const banner = page.lines.findIndex((l) => l.surah === 77);
    expect(banner).toBeGreaterThan(0);
    expect(findAyah(pagesOf("madani15", 77), { surah: 77, ayah: 1 })?.first).toMatchObject({ page: page.page, line: banner });
  });

  it("shows the whole page when a surah starts at its top, and the first page from the very top", () => {
    const find = (surah: number) => findAyah(pagesOf("madani15", surah), { surah, ayah: 1 })!;
    expect(scrollTopFor(flow, find(1), 1, VIEW)).toBe(0);
    expect(scrollTopFor(flow, find(67), 1, VIEW)).toBe(flow.tops[561] - 12); // Al-Mulk, page 562
  });

  it("knows when an ayah that runs over several lines is on screen", () => {
    const span = findAyah(pagesOf("madani15", 2), { surah: 2, ayah: 282 })!; // the longest ayah, a page of its own
    const top = yOf(flow, span.first);
    expect(span.last.line - span.first.line).toBeGreaterThan(10);
    expect(isOnScreen(flow, span, top + 300, VIEW)).toBe(true);
    expect(isOnScreen(flow, span, top - VIEW - 1, VIEW)).toBe(false);
    expect(isOnScreen(flow, span, top + 2000, VIEW)).toBe(false);
  });

  it("has nothing for an ayah that is not there", () => {
    expect(findAyah(pagesOf("madani15", 114), { surah: 114, ayah: 9 })).toBeNull();
  });
});

describe("isWithin", () => {
  const flow = buildFlow("madani15", PHONE, 1);
  const span = { first: { page: 3, line: 2, rest: 0 }, last: { page: 3, line: 4, rest: 0 } };
  const [top, bottom] = [yOf(flow, span.first), yOf(flow, span.last) + flow.lineHeights[2]];

  it("holds an ayah that fits between the heights, and not one that sticks out of either end", () => {
    expect(isWithin(flow, span, top, bottom)).toBe(true);
    expect(isWithin(flow, span, top + 1, bottom)).toBe(false);
    expect(isWithin(flow, span, top, bottom - 1)).toBe(false);
  });
});

describe("the surah being read", () => {
  const flow = buildFlow("madani15", PHONE, 1);
  const [lastPage] = pagesOf("madani15", 112); // Al-Ikhlas, Al-Falaq and An-Nas share it

  it("is read off the line at that height, and unknown until the page has loaded", () => {
    const atLine = (line: number) => yOf(flow, { page: 604, line: line + 0.5, rest: 0 });
    const data = (page: number) => (page === 604 ? lastPage : undefined);
    expect(surahAt(flow, data, atLine(0))).toBe(112);
    expect(surahAt(flow, data, atLine(14))).toBe(114);
    expect(surahAt(flow, data, flow.tops[602])).toBeNull();
  });

  it("stays the same while it is still in the middle of the screen", () => {
    expect(surahBeingRead(2, 2, 3)).toBe(2); // the next one has come up from below
    expect(surahBeingRead(3, 2, 3)).toBe(3); // back up a little: no flicker
  });

  it("moves on once the surah has left, also past several short ones", () => {
    expect(surahBeingRead(2, 3, 3)).toBe(3);
    expect(surahBeingRead(3, 2, 2)).toBe(2);
    expect(surahBeingRead(104, 107, 109)).toBe(107);
    expect(surahBeingRead(112, 107, 109)).toBe(109);
  });
});
