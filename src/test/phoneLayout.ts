import { vi } from "vitest";
import { surahs } from "../_main/config";
import { buildFlow, findAyah, linesOn, measureOf, yOf, type PageMetrics } from "../components/mushaf/mushafFlow";
import { toMushafPages } from "../components/mushaf/mushafLayouts";

/**
 * A 412 by 500px phone for mushaf pages, which jsdom does not lay out: every
 * page is as tall as useMushafFlow expects (margins and frame round lines
 * whose height follows from the page's measure), the scroll keeps its place,
 * and page files are read from public/. Call in beforeEach; vitest's
 * restoreMocks undoes it.
 */

// Typed here, since the app's own code has no Node types.
const { readFileSync } = await vi.importActual<{ readFileSync: (path: string, encoding: "utf8") => string }>("node:fs");

export const PHONE: PageMetrics = { lead: 0, width: 412, sides: 32, head: 42, chrome: 128, leading: 41 };
export const VIEW_HEIGHT = 500;
const LINES_WIDTH = PHONE.width - PHONE.sides;

const linesHeight = (page: number) => (linesOn("madani15", page) * PHONE.leading * LINES_WIDTH) / measureOf("madani15", page);
const box = (top: number, width: number, height: number) =>
  ({ top, left: 0, width, height, right: width, bottom: top + height, x: 0, y: top }) as DOMRect;

export const stubPhoneLayout = () => {
  const scrollTops = new WeakMap<Element, number>();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const page = Number(this.closest<HTMLElement>(".mushaf-page")?.dataset.page);
    if (this.classList.contains("mushaf-page")) return box(0, PHONE.width, PHONE.chrome + linesHeight(page));
    if (this.classList.contains("mushaf-lines")) return box(PHONE.head, LINES_WIDTH, linesHeight(page));
    return box(0, 0, 0);
  });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this.classList.contains("mushaf") ? VIEW_HEIGHT : 0;
  });
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(1e7);
  vi.spyOn(Element.prototype, "scrollTop", "get").mockImplementation(function (this: Element) {
    return scrollTops.get(this) ?? 0;
  });
  vi.spyOn(Element.prototype, "scrollTop", "set").mockImplementation(function (this: Element, top: number) {
    scrollTops.set(this, top);
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({
      ok: true,
      json: async () => JSON.parse(readFileSync(`public/${url.replace(/^\//, "")}`, "utf8")),
    }))
  );
};

const FLOW = buildFlow("madani15", PHONE, 1);
const AYAH_COUNTS = surahs.map((s) => s.numberOfAyats);

/** Where an ayah's first line is in the scroll of the stubbed phone. */
export const yOfAyah = (surah: number, ayah: number) => {
  const file = readFileSync(`public/quran-text/pages/madani15/${surah}.json`, "utf8");
  return yOf(FLOW, findAyah(toMushafPages(JSON.parse(file), AYAH_COUNTS), { surah, ayah })!.first);
};
