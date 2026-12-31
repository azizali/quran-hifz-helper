import type { SURAH } from "../../_main/types";
import type { MemorizationCounts, MemorizationStatus } from "../hooks/useMemorization";
import { Sheet, SheetBody, SheetHeader } from "../ui/Sheet";

type WholeSurahSheetProps = {
  open: boolean;
  onClose: () => void;
  surah: SURAH;
  counts: MemorizationCounts;
  /** Marks every ayah; undefined clears its marks and mistakes. */
  onMark: (status: MemorizationStatus | undefined) => void;
};

/** One mark for every ayah of a surah, for one already known by heart. Opened from Memorize mode's counts. */
export const WholeSurahSheet = ({ open, onClose, surah, counts, onMark }: WholeSurahSheetProps) => {
  const total = surah.numberOfAyats;
  // Each is offered only when it would change something.
  const options = [
    { dot: "memorized", label: "Mark whole surah memorized", status: "memorized", done: counts.memorized === total && counts.mistakes === 0 },
    { dot: "revise", label: "Mark whole surah to revise", status: "revise", done: counts.revise === total },
    { dot: "new", label: "Clear all marks", status: undefined, done: counts.fresh === total && counts.mistakes === 0 },
  ] as const;

  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader title={`${surah.name}, ${total} ayahs`} />
      <SheetBody className="flex flex-col gap-2">
        {options.map(({ dot, label, status, done }) => (
          <button
            key={dot}
            type="button"
            disabled={done}
            onClick={() => {
              onMark(status);
              onClose();
            }}
            className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-slate-300 bg-surface px-3 text-left text-sm font-semibold text-slate-900 hover:border-slate-400 hover:bg-slate-50 disabled:border-slate-200 disabled:bg-surface disabled:text-slate-400"
          >
            <span className="status-mark" data-status={dot} aria-hidden="true" />
            {label}
          </button>
        ))}
      </SheetBody>
    </Sheet>
  );
};

export default WholeSurahSheet;
