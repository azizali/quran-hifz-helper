import type { ZoomBadgeState } from "./useMushafZoom";

/**
 * The page zoom as a percentage, at the top of the pages while a pinch is
 * under way and for a moment after. Fixed in place, since the pages under it
 * scroll both ways when zoomed.
 */
const ZoomBadge = ({ badge }: { badge: ZoomBadgeState | null }) =>
  badge && (
    <div className="mushaf-zoom-badge" style={{ top: badge.top, left: badge.left }} role="status" aria-live="polite">
      {Math.round(badge.zoom * 100)}%
    </div>
  );

export default ZoomBadge;
