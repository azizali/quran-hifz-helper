import { useState } from "react";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import CornerBadge from "../ui/CornerBadge";
import { Sheet, SheetBody, SheetHeader } from "../ui/Sheet";
import {
  describeRepeatShort,
  describeRepeat,
  isPlayOnce,
  MAX_REPEAT,
  REPEAT_FOREVER,
  type RepeatSettings,
} from "../hooks/quranPlayer/repeatSettings";

type RepeatControlProps = {
  repeat: RepeatSettings;
  setEach: (value: number) => void;
  setWhole: (value: number) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What "whole" repeats: the range, or a playlist. */
  wholeLabel?: string;
  /** Goes on to choose part of an ayah to repeat. */
  onOpenWords: () => void;
};

const LoopIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3" />
  </svg>
);

type StepperProps = {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  display?: string;
  onChange: (value: number) => void;
};

const Stepper = ({ label, hint, value, min, max, disabled, display, onChange }: StepperProps) => (
  <div className="flex items-center justify-between gap-3">
    <div>
      <div className="font-semibold">{label}</div>
      <div className="text-xs text-slate-500">{hint}</div>
    </div>
    <div className="flex items-center overflow-hidden rounded-lg border border-slate-200">
      <button
        type="button"
        className="h-11 w-11 bg-slate-50 text-xl leading-none hover:bg-indigo-50 disabled:text-slate-300"
        onClick={() => onChange(value - 1)}
        disabled={disabled || value <= min}
        aria-label={`Fewer ${label.toLowerCase()}`}
      >
        −
      </button>
      <output className="w-12 text-center font-bold tabular-nums" aria-label={`${label} count`}>
        {display ?? `${value}×`}
      </output>
      <button
        type="button"
        className="h-11 w-11 bg-slate-50 text-xl leading-none hover:bg-indigo-50 disabled:text-slate-300"
        onClick={() => onChange(value + 1)}
        disabled={disabled || value >= max}
        aria-label={`More ${label.toLowerCase()}`}
      >
        +
      </button>
    </div>
  </div>
);

/** Pill for the player bar. Quiet ("Play once") until the user turns repeats on. */
export const RepeatPill = ({ repeat, onClick }: { repeat: RepeatSettings; onClick: () => void }) => {
  const active = !isPlayOnce(repeat);
  return (
    <button
      type="button"
      data-tour="repeat"
      onClick={onClick}
      aria-label={`Repeat settings: ${describeRepeat(repeat)}`}
      title={`Repeat: ${describeRepeat(repeat)}`}
      className={`relative grid min-h-11 w-11 shrink-0 place-items-center rounded-lg border ${
        active
          ? "border-indigo-200 bg-indigo-50 text-primary"
          : "border-slate-200 bg-surface text-slate-700"
      }`}
    >
      {/* Icon only, to leave Play the room for its range; the repeats show on its corner ("3×", "3×·∞"). */}
      <LoopIcon />
      {active && <CornerBadge>{describeRepeatShort(repeat).replaceAll(" ", "")}</CornerBadge>}
    </button>
  );
};

/** Bottom sheet with the repeat counts. */
export const RepeatSheet = ({
  repeat,
  setEach,
  setWhole,
  open,
  onOpenChange,
  wholeLabel = "Whole range",
  onOpenWords,
}: RepeatControlProps) => {
  const wholeNoun = wholeLabel.replace(/^Whole /, "");
  const loop = repeat.whole === REPEAT_FOREVER;
  // The count to come back to when leaving "Until I stop".
  // Kept in step during render, so no second render follows a change.
  const [lastCount, setLastCount] = useState(loop ? 1 : repeat.whole);
  if (!loop && repeat.whole !== lastCount) setLastCount(repeat.whole);

  const choice = (selected: boolean) =>
    `min-h-10 flex-1 rounded-md px-3 text-sm font-semibold ${
      selected ? "bg-surface text-primary shadow-xs" : "text-slate-600 hover:text-slate-900"
    }`;

  return (
    <Sheet open={open} onClose={() => onOpenChange(false)} name="repeat">
      <SheetHeader title="Repeat" />
      <SheetBody>
        <Stepper
          label="Each ayah"
          hint="Plays this many times in a row"
          value={repeat.each}
          min={1}
          max={MAX_REPEAT}
          onChange={setEach}
        />

        <fieldset className="mt-5 border-t border-slate-200 pt-4">
          <legend className="contents">
            <span className="block font-semibold">{wholeLabel}</span>
            <span className="block text-xs text-slate-500">
              {loop ? `Starts the ${wholeNoun} over until you stop it` : `Then starts the ${wholeNoun} over`}
            </span>
          </legend>
          <div className="mt-2 flex gap-0.5 rounded-lg bg-slate-100 p-0.5" role="radiogroup" aria-label={`How often the ${wholeNoun} plays`}>
            <button
              type="button"
              role="radio"
              aria-checked={!loop}
              className={choice(!loop)}
              onClick={() => loop && setWhole(lastCount)}
            >
              Set times
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={loop}
              className={choice(loop)}
              onClick={() => !loop && setWhole(REPEAT_FOREVER)}
            >
              Until I stop ∞
            </button>
          </div>
          {!loop && (
            <div className="mt-3">
              <Stepper
                label="Times"
                hint={`How often the ${wholeNoun} plays`}
                value={repeat.whole}
                min={1}
                max={MAX_REPEAT}
                onChange={setWhole}
              />
            </div>
          )}
        </fieldset>

        <button
          type="button"
          onClick={onOpenWords}
          className="mt-5 flex min-h-14 w-full items-center justify-between gap-3 border-t border-slate-200 pt-3 text-left hover:text-primary"
        >
          <span>
            <span className="block font-semibold">Repeat words</span>
            <span className="block text-xs text-slate-500">Choose part of an ayah to loop</span>
          </span>
          <ChevronDownIcon className="shrink-0 -rotate-90 text-slate-400" />
        </button>
      </SheetBody>
    </Sheet>
  );
};
