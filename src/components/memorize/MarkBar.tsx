import { statusLabel, type MemorizationStatus } from "../hooks/useMemorization";
import { EyeOffIcon } from "../icons/ControlIcons";
import type { AyahPlace } from "./shownAyat";

type MarkBarProps = {
  focus: AyahPlace;
  /** Whether the ayah's words are shown. */
  shown: boolean;
  status: MemorizationStatus | undefined;
  onShow: () => void;
  onHide: () => void;
  /** Sets the status; the caller moves on to the next ayah. */
  onMark: (status: MemorizationStatus) => void;
};

const BUTTONS = [
  { status: "memorized", glyph: "✓", label: "Memorized", on: "border-memorized-500 bg-memorized-500/10 text-memorized-700" },
  { status: "revise", glyph: "↻", label: "Revise", on: "border-revise-500 bg-revise-500/10 text-revise-700" },
] as const;

/**
 * On the pages, where an ayah has no room for buttons: one bar for the ayah the
 * reader is on. ✓ or ↻ marks it, shown or not (a right recitation needs no peek),
 * and the bar moves on to the next ayah. A status pressed again goes back to new.
 */
export const MarkBar = ({ focus, shown, status, onShow, onHide, onMark }: MarkBarProps) => (
  <div
    data-tour="markbar"
    data-shown={shown || undefined}
    className="flex shrink-0 items-center gap-1.5 border-t border-slate-200 bg-surface px-3 py-1.5"
    role="group"
    aria-label={`Ayah ${focus.ayah}: ${statusLabel(status).toLowerCase()}`}
  >
    <span className="min-w-0 flex-1 truncate text-sm font-semibold tabular-nums text-slate-700">Ayah {focus.ayah}</span>
    {shown ? (
      <button
        type="button"
        onClick={onHide}
        aria-label={`Hide ayah ${focus.ayah}`}
        className="grid min-h-11 w-11 place-items-center rounded-lg border border-slate-300 bg-surface text-slate-700 hover:border-slate-400"
      >
        <EyeOffIcon />
      </button>
    ) : (
      <button
        type="button"
        onClick={onShow}
        className="min-h-11 rounded-lg border border-primary bg-primary px-3 text-sm font-semibold text-white"
      >
        Show
      </button>
    )}
    {BUTTONS.map(({ status: value, glyph, label, on }) => (
      <button
        key={value}
        type="button"
        onClick={() => onMark(value)}
        aria-pressed={status === value}
        aria-label={`Mark ayah ${focus.ayah} ${label.toLowerCase()}, then go on to the next`}
        className={`flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold ${
          status === value ? on : "border-slate-300 bg-surface text-slate-700 hover:border-slate-400"
        }`}
      >
        <span aria-hidden="true">{glyph}</span>
        {label}
      </button>
    ))}
  </div>
);

export default MarkBar;
