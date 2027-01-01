import type { ReactNode } from "react";
import type { MemorizationCounts } from "../hooks/useMemorization";
import BookmarkIcon from "../icons/BookmarkIcon";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import { EyeIcon, EyeOffIcon } from "../icons/ControlIcons";
import { mistakesLabel } from "../memorize/mistakes";
import { selectFieldChevronClass, selectFieldClass, selectLabelClass } from "./selectStyles";

export type PlayerMode = "read" | "memorize";

export type MemorizationSummaryProps = {
  counts: MemorizationCounts;
  /** Opens the marks for the whole surah; the counts are plain text without it (a playlist). */
  onOpenWhole?: () => void;
  anyRevealed: boolean;
  onToggleRevealAll: () => void;
  /** Ayat to revise in every surah, not only the one shown. */
  toReviseCount: number;
  onOpenRevise: () => void;
};

/** Read / Memorize, shared by the range bar and the playlist bar. */
export const ModeToggle = ({ mode, onModeChange }: { mode: PlayerMode; onModeChange: (mode: PlayerMode) => void }) => (
  <div className="flex shrink-0 gap-0.5 rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Mode" data-tour="mode" data-mode={mode}>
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

const summaryButton =
  "flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-surface px-3 text-sm font-semibold text-slate-700 hover:border-slate-400 hover:text-primary";

/** Memorize mode's counts for the surah or playlist shown, the list of all there is to revise, and Show all / Hide all. */
export const MemorizationSummary = ({
  counts,
  anyRevealed,
  onToggleRevealAll,
  toReviseCount,
  onOpenRevise,
  onOpenWhole,
}: MemorizationSummaryProps) => {
  // Inside the last count, so that it never wraps onto a line of its own.
  const arrow = onOpenWhole && <ChevronDownIcon />;
  const list = (
    <>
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
          {status === "new" && counts.mistakes === 0 && arrow}
        </span>
      ))}
      {counts.mistakes > 0 && (
        <span className="inline-flex items-center font-medium text-mistake-600">
          {mistakesLabel(counts.mistakes)}
          {arrow}
        </span>
      )}
    </>
  );
  return (
    <div data-tour="summary" className="mt-1.5 flex items-center justify-between gap-2 text-slate-600">
      {onOpenWhole ? (
        <button
          type="button"
          onClick={onOpenWhole}
          title="Mark the whole surah"
          aria-label={`Mark the whole surah: ${[
            `${counts.memorized} memorized`,
            `${counts.revise} to revise`,
            `${counts.fresh} new`,
            ...(counts.mistakes > 0 ? [mistakesLabel(counts.mistakes)] : []),
          ].join(", ")}`}
          className="-ml-1 flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 rounded-lg px-1 text-left text-xs tabular-nums hover:text-primary [&>span]:gap-1"
        >
          {list}
        </button>
      ) : (
        <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] tabular-nums">{list}</span>
      )}
      <span className="flex shrink-0 items-center gap-1.5">
        {/* Nothing marked, nothing to open. */}
        {toReviseCount > 0 && (
          <button
            type="button"
            onClick={onOpenRevise}
            aria-label={`To revise in all surahs: ${toReviseCount}`}
            title="To revise in all surahs"
            className={`${summaryButton} tabular-nums`}
          >
            <span aria-hidden="true">↻</span>
            {toReviseCount}
            <ChevronDownIcon />
          </button>
        )}
        <button type="button" data-tour="show-all" data-shown={anyRevealed || undefined} onClick={onToggleRevealAll} className={summaryButton}>
          {anyRevealed ? <EyeOffIcon /> : <EyeIcon />}
          {anyRevealed ? "Hide all" : "Show all"}
        </button>
      </span>
    </div>
  );
};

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
  /** The surah field, first on the From and To row. */
  surahField?: ReactNode;
  /** The offline button, first on the bookmark row. */
  offlineButton?: ReactNode;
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
    {/* Just wide enough for "286", so the surah keeps room beside From and To on a 360px phone. */}
    <span className="relative flex w-17 items-center">
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
        className={`${selectFieldClass} !pl-2.5 !pr-6 tabular-nums`}
      >
        {options.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
      <ChevronDownIcon className={`${selectFieldChevronClass} !right-1.5`} />
    </span>
  </label>
);

/**
 * Two rows: the surah and its From and To dropdowns, then offline, bookmark
 * and Read or Memorize. The range can also be picked by tapping
 * two ayat in the list. To only offers ayat from the start onward.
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
  surahField,
  offlineButton,
}: RangeBarProps) => {
  const [start, end] = ayatRange;

  return (
    <div className="shrink-0 border-b border-slate-200 bg-surface px-3 pt-1 pb-2">
      {/* One wrapping row, so the items pack into the width there is: on a phone the surah,
          From and To fill the first line and the rest the second; in the narrow landscape
          column the surah gets a line of its own, so its name isn't cut. */}
      <div className="flex flex-wrap items-end gap-x-1.5 gap-y-1.5">
        {surahField && <div data-tour="surah" className="flex min-w-40 flex-1">{surahField}</div>}
        <div data-tour="range" className="flex items-end gap-1">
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
        </div>
        {offlineButton}
        {/* One split button for both bookmark actions: save this range, or open the saved ones. */}
        <div className="flex h-11 shrink-0 rounded-lg border border-slate-300 bg-surface" role="group" aria-label="Bookmark" data-tour="bookmark">
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-pressed={isBookmarked}
            aria-label={isBookmarked ? "Remove this range from bookmarks" : "Bookmark this range"}
            title={isBookmarked ? "Bookmarked" : "Bookmark this range"}
            className={`grid w-11 place-items-center rounded-l-[7px] last:rounded-r-[7px] hover:bg-slate-50 hover:text-primary focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
              isBookmarked ? "text-primary" : "text-slate-700"
            }`}
          >
            <BookmarkIcon filled={isBookmarked} />
          </button>
          {/* Nothing saved, nothing to open. */}
          {bookmarkCount > 0 && (
            <button
              type="button"
              onClick={onOpenBookmarks}
              aria-label={`Open bookmarks: ${bookmarkCount} saved`}
              title="Bookmarks"
              className="flex min-w-11 items-center justify-center gap-1 rounded-r-[7px] border-l border-slate-300 px-2 text-sm font-semibold tabular-nums text-slate-700 hover:bg-slate-50 hover:text-primary focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            >
              {bookmarkCount}
              <ChevronDownIcon />
            </button>
          )}
        </div>
        <div className="ml-auto flex items-center gap-1.5 self-center">
          <ModeToggle mode={mode} onModeChange={onModeChange} />
        </div>
      </div>

      {memorization && mode === "memorize" && <MemorizationSummary {...memorization} />}
    </div>
  );
};

export default RangeBar;
