import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { ClearedMistakes } from "../hooks/useMemorization";
import { mistakesLabel } from "./mistakes";

/** Long enough to read and reach. */
const SHOWN_MS = 7000;
/** A swipe this far sideways sends the toast away. */
const SWIPE_AWAY_PX = 60;

type ClearedToastProps = { cleared: ClearedMistakes | null; onUndo: () => void; onDone: () => void };

/**
 * Says that marking an ayah memorized cleared its mistakes, and puts them back.
 * It goes after a few seconds, with × or with a swipe sideways.
 */
export const ClearedToast = ({ cleared, onUndo, onDone }: ClearedToastProps) => {
  const [drag, setDrag] = useState(0);
  const startX = useRef<number | null>(null);

  useEffect(() => {
    if (!cleared) return;
    const timer = window.setTimeout(onDone, SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [cleared, onDone]);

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
      {cleared && (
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
            Ayah {cleared.ayah}: {mistakesLabel(cleared.count)} cleared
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

export default ClearedToast;
