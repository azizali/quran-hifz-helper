import { useRef, type MouseEvent, type PointerEvent } from "react";

/** How long a press lasts before it is a hold. */
export const HOLD_MS = 450;

/**
 * Props that tell a long press on an element from a tap. onHold gets the target
 * pressed; the click that ends the hold is swallowed, so a hold never also taps.
 * Runs on a timer, not an animation frame, so it works on a locked phone too.
 */
export const useHold = (onHold: (target: EventTarget) => void) => {
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const cancel = () => window.clearTimeout(timer.current);
  return {
    onPointerDown: (e: PointerEvent) => {
      cancel();
      held.current = false;
      const target = e.target;
      timer.current = window.setTimeout(() => {
        held.current = true;
        onHold(target);
      }, HOLD_MS);
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onClickCapture: (e: MouseEvent) => {
      if (!held.current) return;
      held.current = false;
      e.stopPropagation();
      e.preventDefault();
    },
    // A long press on a phone opens the browser's own menu; a hold is ours.
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  };
};
