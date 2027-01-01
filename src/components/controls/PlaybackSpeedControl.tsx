import CornerBadge from "../ui/CornerBadge";
import { Sheet, SheetBody, SheetHeader } from "../ui/Sheet";

/** Speeds offered as one tap. All within the players' 1×–3× range, in 0.1 steps. */
const PRESETS = [1, 1.1, 1.2, 1.3, 1.5, 2, 2.5, 3];

const formatRate = (rate: number) => {
  const fixed = rate.toFixed(2);
  return fixed.endsWith(".00") ? fixed.slice(0, -3) : fixed.endsWith("0") ? fixed.slice(0, -1) : fixed;
};

const sameRate = (a: number, b: number) => Math.abs(a - b) < 0.001;

/** A speedometer: "how fast". */
const SpeedIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4.5 17.5a9 9 0 1 1 15 0" />
    <path d="M12 13.5l4-4" />
    <circle cx="12" cy="13.5" r="1.2" fill="currentColor" />
  </svg>
);

/**
 * The speed in the player bar: a full-size button that says what it is and
 * the speed now. Tinted when faster than normal, like the repeat button.
 */
export const SpeedPill = ({ playbackRate, onClick }: { playbackRate: number; onClick: () => void }) => {
  const changed = !sameRate(playbackRate, 1);
  return (
    <button
      type="button"
      data-tour="speed"
      onClick={onClick}
      aria-label={`Playback speed: ${formatRate(playbackRate)} times. Change speed.`}
      title={`Speed ${formatRate(playbackRate)}×`}
      className={`relative grid min-h-11 w-11 shrink-0 place-items-center rounded-lg border ${
        changed ? "border-indigo-200 bg-indigo-50 text-primary" : "border-slate-200 bg-surface text-slate-700"
      }`}
    >
      {/* Icon only, to leave Play the room for its range; a speed other than 1× shows on its corner. */}
      <SpeedIcon />
      {changed && <CornerBadge>{formatRate(playbackRate)}×</CornerBadge>}
    </button>
  );
};

type SpeedSheetProps = {
  open: boolean;
  onClose: () => void;
  playbackRate: number;
  onChange: (rate: number) => void;
  onDecrease: () => void;
  onIncrease: () => void;
  canDecrease: boolean;
  canIncrease: boolean;
};

const bigStep =
  "grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-slate-300 bg-surface text-3xl font-medium leading-none text-slate-800 hover:bg-indigo-50 hover:text-primary disabled:border-slate-200 disabled:text-slate-300 disabled:hover:bg-surface";

/** Bottom sheet for the speed: large one-tap choices, and − / + for small steps. */
export const SpeedSheet = ({
  open,
  onClose,
  playbackRate,
  onChange,
  onDecrease,
  onIncrease,
  canDecrease,
  canIncrease,
}: SpeedSheetProps) => (
  <Sheet open={open} onClose={onClose}>
    <SheetHeader title="Playback speed" />
    <SheetBody>
      <div className="flex items-center justify-between gap-3" role="group" aria-label="Fine-tune speed">
        <button type="button" className={bigStep} onClick={onDecrease} disabled={!canDecrease} aria-label="Slower, by 0.1">
          −
        </button>
        <div className="min-w-0 text-center">
          <output className="block text-4xl font-bold tabular-nums text-slate-900" aria-live="polite">
            {formatRate(playbackRate)}×
          </output>
          <span className="block text-sm text-slate-500">
            {sameRate(playbackRate, 1) ? "Normal speed" : `${Math.round((playbackRate - 1) * 100)}% faster than normal`}
          </span>
        </div>
        <button type="button" className={bigStep} onClick={onIncrease} disabled={!canIncrease} aria-label="Faster, by 0.1">
          +
        </button>
      </div>

      <div className="mt-5 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Speed">
        {PRESETS.map((rate) => {
          const selected = sameRate(rate, playbackRate);
          return (
            <button
              key={rate}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(rate)}
              className={`flex min-h-14 flex-col items-center justify-center rounded-xl border text-lg font-semibold tabular-nums ${
                selected
                  ? "border-primary bg-primary text-on-primary"
                  : "border-slate-200 bg-surface text-slate-800 hover:border-indigo-300 hover:bg-indigo-50"
              }`}
            >
              {formatRate(rate)}×
              {rate === 1 && (
                <span className={`text-[11px] font-medium ${selected ? "text-indigo-100" : "text-slate-500"}`}>Normal</span>
              )}
            </button>
          );
        })}
      </div>
    </SheetBody>
  </Sheet>
);
