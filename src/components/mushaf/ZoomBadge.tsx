import type { RefObject } from "react";

/**
 * The page zoom as a percentage, at the top of the pages while a pinch is
 * under way and for a moment after. Fixed in place, since the pages under it
 * scroll both ways when zoomed.
 */
const ZoomBadge = ({ zoom, anchorRef }: { zoom: number | null; anchorRef: RefObject<HTMLElement> }) => {
  if (zoom === null) return null;
  const box = anchorRef.current?.getBoundingClientRect();
  if (!box) return null;
  return (
    <div
      className="mushaf-zoom-badge"
      style={{ top: box.top + 12, left: box.left + box.width / 2 }}
      role="status"
      aria-live="polite"
    >
      {Math.round(zoom * 100)}%
    </div>
  );
};

export default ZoomBadge;
