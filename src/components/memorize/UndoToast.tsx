import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { UndoableMark } from "../hooks/useMemorization";

/** Long enough to read and reach. */
const SHOWN_MS = 7000;
/** A swipe this far sideways sends the toast away. */
const SWIPE_AWAY_PX = 60;

type UndoToastProps = { undoable: UndoableMark | null; onUndo: () => void; onDone: () => void };

/**
 * Says what a mark did beyond its own ayah's status (cleared its mistakes, or
 * marked a whole surah), and undoes it.
 * It goes after a few seconds, with × or with a swipe sideways.
 */
export const UndoToast = ({ undoable, onUndo, onDone }: UndoToastProps) => {
  const [drag, setDrag] = useState(0);
  const startX = useRef<number | null>(null);

  useEffect(() => {
    if (!undoable) return;
    const timer = window.setTimeout(onDone, SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [undoable, onDone]);

  const move = (e: PointerEvent) => {
    if (startX.current !== null) setDrag(e.clientX - startX.current);
  };
  const release = () => {
    if (startX.current === null) return;
    startX.current = null;
    if (Math.abs(drag) > SWIPE_AWAY_PX) onDone();
    setDrag(0);
  };

  return (
    <div className="player-toast" role="status">
      {undoable && (
        <div
          className="flex min-h-12 touch-pan-y items-center gap-1 rounded-xl bg-slate-900 py-0.5 pl-4 pr-1 text-sm text-surface shadow-xl animate-fade-in"
          style={{ transform: `translateX(${drag}px)`, opacity: 1 - Math.min(0.6, Math.abs(drag) / 200) }}
          onPointerDown={(e) => {
            startX.current = e.clientX;
          }}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <span className="min-w-0 flex-1">
            {undoable.message}
          </span>
          <button type="button" onClick={onUndo} className="min-h-11 rounded-lg px-3 font-bold underline underline-offset-2">
            Undo
          </button>
          <button
            type="button"
            onClick={onDone}
            aria-label="Dismiss"
            className="grid min-h-11 w-11 place-items-center rounded-lg text-lg leading-none text-slate-300 hover:text-surface"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default UndoToast;
