import type { MushafLayout } from "./mushafLayouts";
import { measureOf, linesOn, type PageMetrics } from "./mushafFlow";
import { fitPage } from "./mushafView";

const MEASURING = "measuring";

/**
 * Fits pages to their width as useMushafFit does, but only the ones given and
 * to their known measure, so a page entering the scroll is as tall as the room
 * kept for it and the pages around it are left alone.
 */
export const fitPageElements = (pages: HTMLElement[], layout: MushafLayout) => {
  const linesOf = (page: HTMLElement) => page.querySelectorAll<HTMLElement>('.mushaf-line:not([data-kind="name"])');
  for (const page of pages) {
    page.style.setProperty("--natural", String(measureOf(layout, Number(page.dataset.page))));
    page.dataset.fit = MEASURING;
  }
  // Every line is measured before any is changed, so the layout is read once.
  const fits = pages.map((page) => {
    const lines = Array.from(linesOf(page), (line) => ({
      width: line.offsetWidth,
      isText: line.dataset.kind === "text",
      mayCentre: line.hasAttribute("data-may-centre"),
    }));
    return fitPage(lines, measureOf(layout, Number(page.dataset.page)));
  });
  pages.forEach((page, p) => {
    linesOf(page).forEach((line, i) => {
      const { short, fitX } = fits[p].lines[i];
      line.toggleAttribute("data-short", short);
      line.style.setProperty("--fit-x", fitX.toFixed(4));
    });
    page.dataset.fit = "done";
  });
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
