import { useLayoutEffect, useState, type RefObject } from "react";
import { fitPageElements, onMushafFont } from "./mushafPageFit";

/**
 * Fits every page under `rootRef` to its own typical line: when `content`
 * changes, and again once the mushaf font arrives. Returns a count of fits,
 * since each changes line heights.
 */
export const useMushafFit = (rootRef: RefObject<HTMLElement | null>, content: unknown) => {
  const [fits, setFits] = useState(0);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !content) return;
    const fit = () => {
      fitPageElements(Array.from(root.querySelectorAll<HTMLElement>(".mushaf-page")));
      setFits((n) => n + 1);
    };
    fit();
    return onMushafFont(root, fit);
  }, [rootRef, content]);
  return fits;
};
