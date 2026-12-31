import type { MushafLayout } from "./mushafLayouts";
import { measureOf, linesOn, type PageMetrics } from "./mushafFlow";

/** Font size the lines are measured at, before each page is scaled to its width (set in global.css). */
const MEASURE_PX = 20;
/** A closing line this much narrower than its page's widest is centred instead of stretched. */
const SHORT_LINE = 0.8;
/**
 * How far a line's letters may be drawn narrower or wider to meet the page's
 * width. A printed mushaf evens its lines in the writing; here a line wider
 * than the page's measure is drawn a little narrower, and a shorter one a
 * little wider before the rest of the gap goes between its words. Kept small,
 * so the script still looks like itself.
 */
const MAX_SQUEEZE = 0.9;
const MAX_STRETCH = 1.06;

/** A page's line as measured: its natural width, and what kind of line it is. */
export type MeasuredLine = { width: number; isText: boolean; mayCentre: boolean };

/** How a page is fitted: its measure, and per line whether it is centred and how its letters scale. */
export type PageFit = { measure: number; lines: { short: boolean; fitX: number }[] };

/**
 * Fits one page from its lines' natural widths. The measure is the median of
 * the lines stretched to the width, but never under the widest line squeezed
 * as far as it may go. Each text line's letters then scale towards the measure
 * (fitX: under 1 draws them narrower, over 1 wider), within the limits above.
 * A `knownMeasure` (see mushafFlow.ts) is used instead of the median.
 */
export const fitPage = (lines: MeasuredLine[], knownMeasure?: number): PageFit => {
  const widest = Math.max(1, ...lines.map((l) => l.width));
  const short = lines.map((l) => l.mayCentre && l.width < widest * SHORT_LINE);
  const full = lines
    .filter((l, i) => l.isText && !short[i])
    .map((l) => l.width)
    .sort((a, b) => a - b);
  const median = full.length ? full[Math.floor(full.length / 2)] : widest;
  const measure = knownMeasure ?? Math.max(median, widest * MAX_SQUEEZE);
  return {
    measure,
    lines: lines.map((l, i) => ({
      short: short[i],
      fitX: l.isText && !short[i] && l.width > 0 ? Math.min(MAX_STRETCH, measure / l.width) : 1,
    })),
  };
};

/**
 * Fits drawn pages to their width: every line is laid out at one size and
 * measured once. CSS then scales a page so a line of its measure fills the
 * width (--natural; see .mushaf-line), and each line's letters take up some of
 * the difference (--fit-x; see fitPage). Give `knownMeasure` where a page must
 * be as tall as the room already kept for it.
 */
export const fitPageElements = (pages: HTMLElement[], knownMeasure?: (pageNumber: number) => number) => {
  for (const page of pages) page.dataset.fit = "measuring";
  // Every line is measured before any is changed, so the layout is read once.
  const fits = pages.map((page) => {
    const lines = Array.from(page.querySelectorAll<HTMLElement>('.mushaf-line:not([data-kind="name"])'));
    const measured = lines.map((line) => ({
      width: line.offsetWidth,
      isText: line.dataset.kind === "text",
      mayCentre: line.hasAttribute("data-may-centre"),
    }));
    return { page, lines, fit: fitPage(measured, knownMeasure?.(Number(page.dataset.page))) };
  });
  for (const { page, lines, fit } of fits) {
    page.style.setProperty("--natural", String(fit.measure));
    lines.forEach((line, i) => {
      const { short, fitX } = fit.lines[i];
      line.toggleAttribute("data-short", short);
      line.style.setProperty("--fit-x", fitX.toFixed(4));
    });
    page.dataset.fit = "done";
  }
};

/**
 * Calls `refit` once the mushaf font under `root` has arrived: its letters have
 * other widths than the ones first measured. Returns a function that cancels it.
 */
export const onMushafFont = (root: HTMLElement, refit: () => void) => {
  let cancelled = false;
  const run = () => {
    if (!cancelled) refit();
  };
  const family = getComputedStyle(root).getPropertyValue("--mushaf-font").trim();
  if (family) document.fonts?.load?.(`${MEASURE_PX}px ${family}`).then(run, () => {});
  document.fonts?.ready.then(run, () => {});
  return () => {
    cancelled = true;
  };
};

/** Reads the sizes every page's height follows from off one fitted page. Null when nothing is laid out. */
export const readPageMetrics = (root: HTMLElement, layout: MushafLayout, zoom: number): PageMetrics | null => {
  const page = root.querySelector<HTMLElement>('.mushaf-page[data-fit="done"]');
  const lines = page?.querySelector<HTMLElement>(".mushaf-lines");
  if (!page || !lines) return null;
  const pageBox = page.getBoundingClientRect();
  const linesBox = lines.getBoundingClientRect();
  if (linesBox.width === 0) return null;
  const pageNumber = Number(page.dataset.page);
  return {
    lead: parseFloat(getComputedStyle(root).paddingTop) || 0,
    width: pageBox.width / zoom,
    sides: pageBox.width - linesBox.width,
    head: linesBox.top - pageBox.top,
    chrome: pageBox.height - linesBox.height + (parseFloat(getComputedStyle(page).marginBottom) || 0),
    leading: (linesBox.height * measureOf(layout, pageNumber)) / (linesOn(layout, pageNumber) * linesBox.width),
  };
};

/** Whether two readings are the same but for rounding, so the pages need not be placed again. */
export const sameMetrics = (a: PageMetrics, b: PageMetrics) =>
  Math.abs(a.width - b.width) < 0.05 &&
  Math.abs(a.sides - b.sides) < 0.05 &&
  Math.abs(a.head - b.head) < 0.05 &&
  Math.abs(a.chrome - b.chrome) < 0.25 &&
  Math.abs(a.leading / b.leading - 1) < 0.001;
