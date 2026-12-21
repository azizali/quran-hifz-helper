import BookmarkIcon from "../icons/BookmarkIcon";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import { EyeIcon, EyeOffIcon } from "../icons/ControlIcons";
import MemorizeSwitch from "../memorize/MemorizeSwitch";
import type { MemorizeTool } from "../memorize/memorizeTaps";
import { mistakesLabel } from "../memorize/mistakes";
import { selectFieldChevronClass, selectFieldClass, selectLabelClass } from "./selectStyles";

export type PlayerMode = "read" | "memorize";

export type MemorizationSummaryProps = {
  counts: { memorized: number; revise: number; fresh: number; mistakes: number };
  anyRevealed: boolean;
  onToggleRevealAll: () => void;
  tool: MemorizeTool;
  onToolChange: (tool: MemorizeTool) => void;
  layout: "pages" | "list";
};

/** Read / Memorize, shared by the range bar and the playlist bar. */
export const ModeToggle = ({ mode, onModeChange }: { mode: PlayerMode; onModeChange: (mode: PlayerMode) => void }) => (
  <div className="flex shrink-0 gap-0.5 rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Mode">
    {(["read", "memorize"] as const).map((value) => (
      <button
        key={value}
        type="button"
        onClick={() => onModeChange(value)}
        aria-pressed={mode === value}
        className={`min-h-9 flex-auto rounded-md px-2.5 text-xs font-semibold ${
          mode === value ? "bg-surface text-primary shadow-xs" : "text-slate-600"
        }`}
      >
        {value === "read" ? "Read" : "Memorize"}
      </button>
    ))}
  </div>
);

/** Memorize mode's counts for the surah or playlist shown, Show all / Hide all, and what a tap on the words does. */
export const MemorizationSummary = ({
  counts,
  anyRevealed,
  onToggleRevealAll,
  tool,
  onToolChange,
  layout,
}: MemorizationSummaryProps) => (
  <>
  <div className="mt-1.5 flex items-center justify-between gap-2 text-[13px] text-slate-600">
    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums">
      {(
        [
          ["memorized", counts.memorized, "memorized"],
          ["revise", counts.revise, "to revise"],
          ["new", counts.fresh, "new"],
        ] as const
      ).map(([status, count, label]) => (
        <span key={status} className="inline-flex items-center gap-1.5">
          <span className="status-mark" data-status={status} aria-hidden="true" />
          {count} {label}
        </span>
      ))}
      {counts.mistakes > 0 && (
        <span className="font-medium text-mistake-600">{mistakesLabel(counts.mistakes)}</span>
      )}
    </span>
    <button
      type="button"
      onClick={onToggleRevealAll}
      className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-surface px-3 text-sm font-semibold text-slate-700 hover:border-slate-400 hover:text-primary"
    >
      {anyRevealed ? <EyeOffIcon /> : <EyeIcon />}
      {anyRevealed ? "Hide all" : "Show all"}
    </button>
  </div>
  <MemorizeSwitch tool={tool} onToolChange={onToolChange} layout={layout} />
  </>
);

type RangeBarProps = {
  ayatRange: [number, number];
  numberOfAyats: number;
  onRangeChange: (range: [number, number]) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  bookmarkCount: number;
  onOpenBookmarks: () => void;
  mode: PlayerMode;
  onModeChange: (mode: PlayerMode) => void;
  memorization?: MemorizationSummaryProps;
};


const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

type AyahSelectProps = {
  id: string;
  label: string;
  value: number;
  options: number[];
  onChange: (value: number) => void;
};

/** Native select: one tap opens the system picker, which scrolls well even with 286 ayat. */
const AyahSelect = ({ id, label, value, options, onChange }: AyahSelectProps) => (
  <label className="flex flex-col gap-0.5" htmlFor={id}>
    <span className={selectLabelClass}>{label}</span>
    <span className="relative flex w-[4.5rem] items-center">
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
        className={`${selectFieldClass} !pl-2.5 !pr-7 tabular-nums`}
      >
        {options.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
      <ChevronDownIcon className={`${selectFieldChevronClass} !right-2`} />
    </span>
  </label>
);

/**
 * The range is picked from the From and To dropdowns, or by tapping two ayat
 * in the list. To only offers ayat from the start onward.
 */
export const RangeBar = ({
  ayatRange,
  numberOfAyats,
  onRangeChange,
  isBookmarked,
  onToggleBookmark,
  bookmarkCount,
  onOpenBookmarks,
  mode,
  onModeChange,
  memorization,
}: RangeBarProps) => {
  const [start, end] = ayatRange;
  const count = end - start + 1;
  const isWholeSurah = start === 1 && end === numberOfAyats;

  return (
    <div className="shrink-0 border-b border-slate-200 bg-surface px-3 pt-1 pb-2">
      <div className="flex items-end gap-1.5">
        <AyahSelect
          id="range-from"
          label="From"
          value={start}
          options={range(1, numberOfAyats)}
          // A start after the current end moves the end with it.
          onChange={(from) => onRangeChange([from, Math.max(from, end)])}
        />
        <span className="pb-2.5 text-slate-400" aria-hidden="true">
          –
        </span>
        <AyahSelect
          id="range-to"
          label="To"
          value={end}
          options={range(start, numberOfAyats)}
          onChange={(to) => onRangeChange([start, to])}
        />
        {/* One split button for both bookmark actions: save this range, or open the saved ones. */}
        <div className="ml-0.5 flex min-w-0 flex-1 flex-col gap-0.5" role="group" aria-label="Bookmark">
          <span className={selectLabelClass} aria-hidden="true">
            Bookmark
          </span>
          <div className="flex h-11 rounded-lg border border-slate-300 bg-surface">
            <button
              type="button"
              onClick={onToggleBookmark}
              aria-pressed={isBookmarked}
              aria-label={isBookmarked ? "Remove this range from bookmarks" : "Bookmark this range"}
              className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-l-[7px] last:rounded-r-[7px] px-1.5 text-sm font-semibold hover:bg-slate-50 hover:text-primary focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                isBookmarked ? "text-primary" : "text-slate-700"
              }`}
            >
              <BookmarkIcon filled={isBookmarked} className="shrink-0" />
              <span>{isBookmarked ? "Saved" : "Save"}</span>
            </button>
            {/* Nothing saved, nothing to open. */}
            {bookmarkCount > 0 && (
              <button
                type="button"
                onClick={onOpenBookmarks}
                aria-label={`Open bookmarks: ${bookmarkCount} saved`}
                title="Bookmarks"
                className="flex min-w-11 shrink-0 items-center justify-center gap-1 rounded-r-[7px] border-l border-slate-300 px-2 text-sm font-semibold tabular-nums text-slate-700 hover:bg-slate-50 hover:text-primary focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              >
                {bookmarkCount}
                <ChevronDownIcon />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-1 flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
          <span className="min-w-0 leading-4">
            {`${count} of ${numberOfAyats} ayahs${isWholeSurah ? " · whole surah" : ""}`}
          </span>
          {!isWholeSurah && (
            <button
              type="button"
              onClick={() => onRangeChange([1, numberOfAyats])}
              className="min-h-9 shrink-0 font-semibold text-primary"
            >
              Whole surah
            </button>
          )}
        </div>
        <ModeToggle mode={mode} onModeChange={onModeChange} />
      </div>

      {memorization && <MemorizationSummary {...memorization} />}
    </div>
  );
};

export default RangeBar;
