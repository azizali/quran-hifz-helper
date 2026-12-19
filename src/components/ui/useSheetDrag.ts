import { useRef, type PointerEvent, type RefObject } from "react";

const DISMISS_DISTANCE_PX = 96;
const DISMISS_SPEED_PX_PER_MS = 0.5;
const SETTLE_MS = 180;

type Drag = { pointerId: number; startY: number; lastY: number; lastTime: number; speed: number };

/** A drag ends the sheet when it went far enough down, or was flicked down. */
export const shouldDismiss = (distance: number, speed: number, panelHeight: number): boolean =>
  distance > Math.min(DISMISS_DISTANCE_PX, panelHeight / 3) || (distance > 0 && speed > DISMISS_SPEED_PX_PER_MS);

/**
 * Dragging the sheet's handle: the panel follows the finger down, then closes
 * if let go far or fast enough, or settles back. Returns the handle's pointer
 * handlers. The panel is moved directly, without rendering on every move.
 */
export const useSheetDrag = (panelRef: RefObject<HTMLDivElement | null>, onClose: () => void) => {
  const drag = useRef<Drag | null>(null);

  const movePanel = (offset: number, animated: boolean) => {
    const panel = panelRef.current;
    if (!panel) return;
    panel.style.transition = animated ? `transform ${SETTLE_MS}ms ease-out` : "none";
    panel.style.transform = offset === 0 ? "" : `translateY(${offset}px)`;
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { pointerId: e.pointerId, startY: e.clientY, lastY: e.clientY, lastTime: e.timeStamp, speed: 0 };
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== e.pointerId) return;
    const elapsed = e.timeStamp - current.lastTime;
    if (elapsed > 0) current.speed = (e.clientY - current.lastY) / elapsed;
    current.lastY = e.clientY;
    current.lastTime = e.timeStamp;
    movePanel(Math.max(0, e.clientY - current.startY), false);
  };

  const endDrag = (e: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const current = drag.current;
    if (!current || current.pointerId !== e.pointerId) return;
    drag.current = null;
    const panelHeight = panelRef.current?.offsetHeight ?? 0;
    const distance = current.lastY - current.startY;
    if (cancelled || !shouldDismiss(distance, current.speed, panelHeight)) {
      movePanel(0, true);
      return;
    }
    // Slide the rest of the way out, then close.
    movePanel(panelHeight, true);
    window.setTimeout(onClose, SETTLE_MS);
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (e: PointerEvent<HTMLElement>) => endDrag(e, false),
    onPointerCancel: (e: PointerEvent<HTMLElement>) => endDrag(e, true),
  };
};
