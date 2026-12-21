import { useLayoutEffect, useState, type RefObject } from "react";
import type { MushafPage } from "./mushafLayouts";

/** Font size the lines are measured at, before each page is scaled to its width. */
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

export const ayahKey = (surah: number, ayah: number) => `${surah}:${ayah}`;

/** Whether the playing ayah is printed on this page. */
export const pageHasAyah = (page: MushafPage, surah: number, ayah: number) =>
  page.lines.some((l) => l.surah === surah && l.kind === "text" && l.groups.some((g) => g.ayah === ayah));

/** A word as these pages print it, by its place in its ayah. */
export const findWord = (pages: MushafPage[], surah: number, ayah: number, place: number): string | undefined => {
  for (const page of pages)
    for (const line of page.lines) {
      if (line.surah !== surah || line.kind !== "text") continue;
      for (const { ayah: n, firstWord, words } of line.groups) {
        const word = n === ayah && firstWord !== null ? words[place - firstWord] : undefined;
        if (word && !word.isEnd) return word.text;
      }
    }
};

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
 * Fits the pages under `rootRef` to its width: every line is laid out at one
 * size and measured once. A page's measure is its typical line (the median),
 * not its widest, so most lines need little space added between words: CSS
 * scales the page so a line of that measure fills the width (see .mushaf-line),
 * and each line's letters take up some of the difference (--fit-x; see
 * fitPage). Runs again when `content` changes and once the mushaf font arrives. Returns a count of fits, since each changes line heights.
 */
export const useMushafFit = (rootRef: RefObject<HTMLElement | null>, content: unknown) => {
  const [fits, setFits] = useState(0);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !content) return;
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      root.dataset.fit = "measuring";
      root.querySelectorAll<HTMLElement>(".mushaf-line").forEach((line) => line.style.removeProperty("--fit-x"));
      // Measure every page before changing any, so the layout is read once.
      const measured = Array.from(root.querySelectorAll<HTMLElement>(".mushaf-page"), (pageEl) => {
        const lines = Array.from(pageEl.querySelectorAll<HTMLElement>('.mushaf-line:not([data-kind="name"])'));
        const fit = fitPage(
          lines.map((line) => ({
            width: line.offsetWidth,
            isText: line.dataset.kind === "text",
            mayCentre: line.hasAttribute("data-may-centre"),
          }))
        );
        return { pageEl, lines, fit };
      });
      for (const { pageEl, lines, fit } of measured) {
        pageEl.style.setProperty("--natural", String(fit.measure));
        lines.forEach((line, i) => {
          const { short, fitX } = fit.lines[i];
          line.toggleAttribute("data-short", short);
          if (Math.abs(fitX - 1) > 0.002) line.style.setProperty("--fit-x", fitX.toFixed(4));
        });
      }
      root.dataset.fit = "done";
      setFits((n) => n + 1);
    };
    measure();
    // The mushaf font may still be on its way; its letters have other widths.
    const family = getComputedStyle(root).getPropertyValue("--mushaf-font").trim();
    if (family && document.fonts?.load) {
      document.fonts.load(`${MEASURE_PX}px ${family}`).then(measure, () => {});
    }
    document.fonts?.ready.then(measure, () => {});
    return () => {
      cancelled = true;
    };
  }, [rootRef, content]);
  return fits;
};

/** The ayah a tap or key press landed on, or null. */
export const ayahAt = (target: EventTarget): { surah: number; ayah: number; el: HTMLElement } | null => {
  const el = (target as HTMLElement).closest<HTMLElement>("[data-ayah]");
  if (!el) return null;
  return { surah: Number(el.dataset.surah), ayah: Number(el.dataset.ayah), el };
};
