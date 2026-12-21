import { useEffect } from "react";
import type { ClearedMistakes } from "../hooks/useMemorization";
import { mistakesLabel } from "./mistakes";

/** Long enough to read and reach. */
const SHOWN_MS = 7000;

type ClearedToastProps = { cleared: ClearedMistakes | null; onUndo: () => void; onDone: () => void };

/** Says that marking an ayah memorized cleared its mistakes, and puts them back. */
export const ClearedToast = ({ cleared, onUndo, onDone }: ClearedToastProps) => {
  useEffect(() => {
    if (!cleared) return;
    const timer = window.setTimeout(onDone, SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [cleared, onDone]);

  return (
    <div className="player-toast" role="status">
      {cleared && (
        <div className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-slate-900 py-0.5 pl-4 pr-1 text-sm text-surface shadow-xl animate-fade-in">
          <span>
            Ayah {cleared.ayah}: {mistakesLabel(cleared.count)} cleared
          </span>
          <button type="button" onClick={onUndo} className="min-h-11 rounded-lg px-3 font-bold underline underline-offset-2">
            Undo
          </button>
        </div>
      )}
    </div>
  );
};

export default ClearedToast;
