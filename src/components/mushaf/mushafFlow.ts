import mushafIndex from "./mushafIndex.json";
import type { MushafLayout, MushafPage } from "./mushafLayouts";

/**
 * Where every page of a mushaf sits when all of them follow in one scroll,
 * worked out without drawing them. Pages differ in height (a page with fewer
 * letters is set larger), but a page's height follows from its measure, which
 * mushafIndex.json holds. So a page takes its place before it has loaded, and
 * nothing moves when it arrives.
 */

type PageIndex = {
  /** Lines on a page, and the pages that hold another number of them. */
  lines: number;
  unevenPages: Record<string, number>;
  /** First and last page of each surah. */
  surahs: number[][];
  /** Per page, the width its lines are fitted to at 20px. */
  measures: number[];
};

const INDEX: Record<MushafLayout, PageIndex> = mushafIndex;

/** An ayah, by its surah. */
export type AyahRef = { surah: number; ayah: number };

/** Sizes read from one page on screen, in px. The height of every other page follows from them. */
export type PageMetrics = {
  /** Space above the first page. */
  lead: number;
  /** A page's width at zoom 1. */
  width: number;
  /** The frame and margins on both sides of the lines. The zoom leaves them alone. */
  sides: number;
  /** From a page's top to its first line. */
  head: number;
  /** All of a page that is not lines, and the gap to the next page. */
  chrome: number;
  /** A line's height, as a multiple of the lines' width over the page's measure. */
  leading: number;
};

export type MushafFlow = {
  layout: MushafLayout;
  head: number;
  /** Where each page starts, from the top of the scroll, then where the last one ends. */
  tops: number[];
  /** The height of a line, per page. */
  lineHeights: number[];
};

/** A spot on a page that stays the same spot at any size: so many lines down, plus px outside the lines. */
export type Place = { page: number; line: number; rest: number };

export const pageCount = (layout: MushafLayout) => INDEX[layout].measures.length;
export const measureOf = (layout: MushafLayout, page: number) => INDEX[layout].measures[page - 1];
export const linesOn = (layout: MushafLayout, page: number) =>
  INDEX[layout].unevenPages[page] ?? INDEX[layout].lines;
export const firstPageOf = (layout: MushafLayout, surah: number) => INDEX[layout].surahs[surah - 1][0];

/**
 * The surah whose file a page is read from: the first one printed on it. A page
 * two surahs share is in both files, but only that one's knows whether the
 * page's first word begins an ayah.
 */
export const sourceOf = (layout: MushafLayout, page: number) =>
  INDEX[layout].surahs.findIndex(([, last]) => last >= page) + 1;

/** The surahs whose files hold pages `from` to `to`; pages outside the mushaf are left out. */
export const sourcesOf = (layout: MushafLayout, from: number, to: number) => {
  const sources = new Set<number>();
  for (let page = Math.max(1, from); page <= Math.min(pageCount(layout), to); page++) sources.add(sourceOf(layout, page));
  return [...sources];
};

export const buildFlow = (layout: MushafLayout, metrics: PageMetrics, zoom: number): MushafFlow => {
  const { lead, width, sides, head, chrome, leading } = metrics;
  const linesWidth = width * zoom - sides;
  const lineHeights = INDEX[layout].measures.map((measure) => (leading * linesWidth) / measure);
  const tops = [lead];
  lineHeights.forEach((height, i) => tops.push(tops[i] + chrome + height * linesOn(layout, i + 1)));
  return { layout, head, tops, lineHeights };
};

/** The page at a height in the scroll. Above the first it is the first, below the last the last. */
export const pageAt = ({ tops }: MushafFlow, y: number) => {
  let low = 1;
  let high = tops.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (tops[middle - 1] <= y) low = middle;
    else high = middle - 1;
  }
  return low;
};

export const placeAt = (flow: MushafFlow, y: number): Place => {
  const page = pageAt(flow, y);
  const lineHeight = flow.lineHeights[page - 1];
  const intoLines = y - flow.tops[page - 1] - flow.head;
  const line = Math.min(linesOn(flow.layout, page), Math.max(0, intoLines / lineHeight));
  return { page, line, rest: intoLines - line * lineHeight };
};

export const yOf = (flow: MushafFlow, { page, line, rest }: Place) =>
  flow.tops[page - 1] + flow.head + line * flow.lineHeights[page - 1] + rest;

/** The first and last page to draw: those on screen, and enough around them that a fast scroll meets no gap. */
export const pagesAround = (flow: MushafFlow, scrollTop: number, viewHeight: number): [number, number] => {
  const margin = Math.max(800, viewHeight * 1.5);
  return [pageAt(flow, scrollTop - margin), pageAt(flow, scrollTop + viewHeight + margin)];
};

// ─── Finding ayat and surahs on the pages ───

/** Where an ayah's words are, as the first line they are on and the last. For ayah 1, the surah's banner is the first. */
export type AyahSpan = { first: Place; last: Place };

/** Looks an ayah up in the pages of its surah. */
export const findAyah = (pages: MushafPage[], { surah, ayah }: AyahRef): AyahSpan | null => {
  let first: Place | null = null;
  let last: Place | null = null;
  for (const { page, lines } of pages) {
    lines.forEach((line, i) => {
      const holds = line.surah === surah && (line.kind === "text" ? line.groups.some((g) => g.ayah === ayah) : ayah === 1);
      if (!holds) return;
      last = { page, line: i, rest: 0 };
      first ??= last;
    });
  }
  return first && last ? { first, last } : null;
};

/** Where to scroll to show an ayah, or a surah from its banner when the ayah is its first. */
export const scrollTopFor = (flow: MushafFlow, { first }: AyahSpan, ayah: number, viewHeight: number) => {
  const y = yOf(flow, first);
  const pageTop = flow.tops[first.page - 1];
  // A surah that starts near the top of a page shows that page from its margin down.
  const showsPage = ayah === 1 && y - pageTop < viewHeight * 0.4;
  return Math.max(0, showsPage ? pageTop - 12 : y - 40);
};

/** Whether any line of the ayah is on screen. */
export const isOnScreen = (flow: MushafFlow, { first, last }: AyahSpan, scrollTop: number, viewHeight: number) =>
  yOf(flow, last) + flow.lineHeights[last.page - 1] > scrollTop && yOf(flow, first) < scrollTop + viewHeight;

/** Whether an ayah lies wholly between two heights of the scroll. */
export const isWithin = (flow: MushafFlow, { first, last }: AyahSpan, top: number, bottom: number) =>
  yOf(flow, first) >= top && yOf(flow, last) + flow.lineHeights[last.page - 1] <= bottom;

/** The surah printed at a height in the scroll, or null while its page loads. */
export const surahAt = (flow: MushafFlow, pageData: (page: number) => MushafPage | undefined, y: number) => {
  const { page, line } = placeAt(flow, y);
  const lines = pageData(page)?.lines;
  return lines?.[Math.min(lines.length - 1, Math.floor(line))]?.surah ?? null;
};

/**
 * The surah being read. It stays the same until it has left the middle of the
 * screen, so a page shared by two surahs does not flick between them: going
 * down it changes once the old surah is above the upper mark, going up once it
 * is below the lower one.
 */
export const surahBeingRead = (current: number, upper: number, lower: number) =>
  Math.min(Math.max(current, upper), lower);
