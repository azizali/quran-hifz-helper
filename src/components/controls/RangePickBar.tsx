import { useRangeTipSeen } from "../hooks/useRangeTipSeen";

type RangePickBarProps = {
  /** "li" inside the ayah list, "div" above the mushaf pages. */
  as: "li" | "div";
  /** First ayah tapped while choosing a range; waiting for the last. */
  pendingStart: number | null;
  onCancel: () => void;
  /** Mushaf pages bleed the bar past their padding. */
  className?: string;
};

/**
 * Pinned at the top of the ayat while a range is being picked: says what the
 * next tap does, with Cancel. Otherwise, until dismissed, a one-time tip that
 * tapping an ayah number starts a new range. Shared by both layouts.
 */
export const RangePickBar = ({ as: Tag, pendingStart, onCancel, className = "" }: RangePickBarProps) => {
  const [tipSeen, setTipSeen] = useRangeTipSeen();

  if (pendingStart !== null) {
    return (
      <Tag
        className={`sticky top-0 z-10 flex items-center gap-3 border-b border-indigo-200 bg-indigo-50 py-1.5 pl-4 pr-2 text-sm text-indigo-900 ${className}`}
        aria-live="polite"
      >
        <span className="min-w-0 flex-1">
          New range from <b className="tabular-nums">{pendingStart}</b>. Now tap the ayah it should end on.
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 shrink-0 rounded-lg px-3 font-semibold text-primary hover:bg-indigo-100"
        >
          Cancel
        </button>
      </Tag>
    );
  }

  if (tipSeen) return null;
  return (
    <Tag
      className={`sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-surface py-1.5 pl-4 pr-2 text-sm text-slate-600 ${className}`}
    >
      <span className="min-w-0 flex-1">
        Tap an ayah <b className="font-semibold text-slate-900">number</b> to start a new range.
      </span>
      <button
        type="button"
        onClick={() => setTipSeen(true)}
        className="min-h-11 shrink-0 rounded-lg px-3 font-semibold text-primary hover:bg-slate-50"
      >
        Got it
      </button>
    </Tag>
  );
};

export default RangePickBar;
