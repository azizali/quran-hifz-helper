import { useLayoutEffect, useState, type RefObject } from "react";
import type { MushafPage } from "./mushafLayouts";

/** Font size the lines are measured at, before each page is scaled to its width. */
const MEASURE_PX = 20;
/** A closing line this much narrower than its page's widest is centred instead of stretched. */
const SHORT_LINE = 0.8;

export const ayahKey = (surah: number, ayah: number) => `${surah}:${ayah}`;

/** Whether the playing ayah is printed on this page. */
export const pageHasAyah = (page: MushafPage, surah: number, ayah: number) =>
  page.lines.some((l) => l.surah === surah && l.kind === "text" && l.groups.some((g) => g.ayah === ayah));

/**
 * Fits the pages under `rootRef` to its width: every line is laid out at one
 * size and measured once, then CSS scales each page so its widest line fills
 * the width (see .mushaf-line). Runs again when `content` changes and once the
 * mushaf font arrives. Returns a count of fits, since each changes line heights.
 */
export const useMushafFit = (rootRef: RefObject<HTMLElement>, content: unknown) => {
  const [fits, setFits] = useState(0);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !content) return;
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      root.dataset.fit = "measuring";
      const measured = Array.from(root.querySelectorAll<HTMLElement>(".mushaf-page"), (pageEl) => {
        const lines = Array.from(pageEl.querySelectorAll<HTMLElement>('.mushaf-line:not([data-kind="name"])'));
        return { pageEl, lines, widths: lines.map((line) => line.offsetWidth) };
      });
      for (const { pageEl, lines, widths } of measured) {
        const widest = Math.max(1, ...widths);
        pageEl.style.setProperty("--natural", String(widest));
        lines.forEach((line, i) =>
          line.toggleAttribute("data-short", line.hasAttribute("data-may-centre") && widths[i] < widest * SHORT_LINE)
        );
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
