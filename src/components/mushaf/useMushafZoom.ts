import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from "react";

export const MIN_PAGE_ZOOM = 1;
export const MAX_PAGE_ZOOM = 3;
/** The Page size steps offered in the Text sheet; a pinch may land between them. */
export const PAGE_ZOOM_STEPS = [1, 1.25, 1.5, 1.75, 2, 2.5, 3];

export const clampZoom = (zoom: number) =>
  Math.round(Math.min(MAX_PAGE_ZOOM, Math.max(MIN_PAGE_ZOOM, zoom)) * 100) / 100;

/** Ends a pinch's preview: the sheet is drawn at its laid-out size again. */
const clearPreview = (sheet: HTMLElement | null) => {
  if (!sheet) return;
  sheet.style.transform = "";
  sheet.style.willChange = "";
};

/** The percentage shown while zooming, and where: fixed, at the top centre of the pages. */
export type ZoomBadgeState = { zoom: number; top: number; left: number };

/** How long the percentage stays on screen after a pinch ends. */
const BADGE_MS = 900;

type Focus = {
  /** The lines of the page under the fingers. They grow with the zoom; the margins round them do not. */
  lines: Element;
  /** The focal point in those lines, as shares of their width and height. */
  fx: number;
  fy: number;
  /** Where the focal point is on screen when the zoom ends. */
  x: number;
  y: number;
};

/** The lines of the page at height `y` on screen, or of the last page above it. */
const linesAt = (sheet: HTMLElement, y: number): Element => {
  const all = Array.from(sheet.querySelectorAll(".mushaf-lines"));
  return all.find((lines) => lines.getBoundingClientRect().bottom >= y) ?? all[all.length - 1] ?? sheet;
};

/**
 * Pinch to zoom the mushaf pages, as a printed page or a PDF is zoomed: the
 * lines keep their words, and the page grows past the screen to be panned.
 *
 * While the fingers move, the sheet of pages is only scaled by a transform, so
 * the gesture stays smooth on a long surah. When they lift, the zoom is saved
 * and the pages are laid out again at that size (sharp text, see --zoom on
 * .mushaf), then scrolled so the point under the fingers stays under them.
 * Ctrl + wheel (a trackpad pinch) zooms on a computer.
 *
 * `sheetRef` holds the pages; it must be a child of the scrolling `rootRef`.
 */
export const useMushafZoom = (
  rootRef: RefObject<HTMLElement | null>,
  sheetRef: RefObject<HTMLElement | null>,
  zoom: number,
  onZoomChange: (zoom: number) => void
) => {
  const [badge, setBadge] = useState<ZoomBadgeState | null>(null);
  // Read by the listeners, which are set up once, so they see the latest without re-subscribing.
  const currentZoom = useEffectEvent(() => zoom);
  const changeZoom = useEffectEvent((next: number) => onZoomChange(next));
  const focusRef = useRef<Focus | null>(null);
  const badgeTimer = useRef(0);

  // Placed from the pages' box now, in the event, so rendering it reads no layout.
  const showBadge = useEffectEvent((value: number, linger: boolean) => {
    const box = rootRef.current?.getBoundingClientRect();
    if (!box) return;
    window.clearTimeout(badgeTimer.current);
    setBadge({ zoom: value, top: box.top + 12, left: box.left + box.width / 2 });
    if (linger) badgeTimer.current = window.setTimeout(() => setBadge(null), BADGE_MS);
  });

  // Once the new size is laid out: drop the transform and bring the focal point back under the fingers.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const sheet = sheetRef.current;
    const focus = focusRef.current;
    if (!root || !sheet) return;
    clearPreview(sheet);
    if (!focus) return;
    focusRef.current = null;
    const box = focus.lines.getBoundingClientRect();
    root.scrollLeft += box.left + focus.fx * box.width - focus.x;
    root.scrollTop += box.top + focus.fy * box.height - focus.y;
  }, [zoom, rootRef, sheetRef]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    // Where a point on screen sits on the page under it.
    const focusAt = (x: number, y: number) => {
      const lines = linesAt(sheetRef.current!, y);
      const box = lines.getBoundingClientRect();
      return { lines, fx: (x - box.left) / (box.width || 1), fy: (y - box.top) / (box.height || 1) };
    };

    const commit = (focus: Focus, next: number) => {
      // No change, so no new layout follows to clear the preview.
      if (next === currentZoom()) {
        clearPreview(sheetRef.current);
        return;
      }
      focusRef.current = focus;
      changeZoom(next);
    };

    let pinch: (Focus & { distance: number; zoom: number }) | null = null;
    let last = { s: 1, x: 0, y: 0 };

    const centre = (t: TouchList) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
    const spread = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

    const onTouchStart = (e: TouchEvent) => {
      const sheet = sheetRef.current;
      if (e.touches.length !== 2 || !sheet) return;
      const { x, y } = centre(e.touches);
      const sheetBox = sheet.getBoundingClientRect();
      pinch = { distance: Math.max(1, spread(e.touches)), x, y, ...focusAt(x, y), zoom: currentZoom() };
      last = { s: 1, x, y };
      sheet.style.transformOrigin = `${x - sheetBox.left}px ${y - sheetBox.top}px`;
      sheet.style.willChange = "transform";
    };

    const onTouchMove = (e: TouchEvent) => {
      const sheet = sheetRef.current;
      if (!pinch || e.touches.length !== 2 || !sheet) return;
      // The pinch is ours: no page zoom and no scroll from the browser.
      e.preventDefault();
      const { x, y } = centre(e.touches);
      const next = clampZoom((pinch.zoom * spread(e.touches)) / pinch.distance);
      last = { s: next / pinch.zoom, x, y };
      sheet.style.transform = `translate(${x - pinch.x}px, ${y - pinch.y}px) scale(${last.s})`;
      showBadge(next, false);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!pinch || e.touches.length >= 2) return;
      const next = clampZoom(pinch.zoom * last.s);
      commit({ lines: pinch.lines, fx: pinch.fx, fy: pinch.fy, x: last.x, y: last.y }, next);
      showBadge(next, true);
      pinch = null;
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const from = currentZoom();
      const next = clampZoom(from * Math.exp(-e.deltaY * 0.01));
      commit({ ...focusAt(e.clientX, e.clientY), x: e.clientX, y: e.clientY }, next);
      showBadge(next, true);
    };

    // Safari's own pinch gesture, which would zoom the whole app.
    const stopGesture = (e: Event) => e.preventDefault();

    root.addEventListener("touchstart", onTouchStart, { passive: true });
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    root.addEventListener("touchend", onTouchEnd);
    root.addEventListener("touchcancel", onTouchEnd);
    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("gesturestart", stopGesture);
    return () => {
      root.removeEventListener("touchstart", onTouchStart);
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("touchend", onTouchEnd);
      root.removeEventListener("touchcancel", onTouchEnd);
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("gesturestart", stopGesture);
      window.clearTimeout(badgeTimer.current);
    };
  }, [rootRef, sheetRef]);

  return { badge };
};
