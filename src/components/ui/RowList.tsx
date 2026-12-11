import type { ReactNode } from "react";
import BinIcon from "../icons/BinIcon";
import { ArrowDownIcon, ArrowUpIcon } from "../icons/ControlIcons";

/**
 * The one list look for everything the user keeps: bookmarks, playlists and a
 * playlist's passages. A bordered group of rows. A row can be tapped, moved up
 * or down, removed, and carry its own button on the right. Reordering uses up
 * and down buttons everywhere: they work the same with touch, mouse and keyboard.
 */

type RowListProps<T> = {
  items: T[];
  getKey: (item: T, index: number) => string;
  /** Spoken name of an item, for the move and remove buttons. */
  getLabel: (item: T) => string;
  /** The row's content: a title line and an optional detail line, see RowText. */
  renderItem: (item: T, index: number) => ReactNode;
  /** Tapping the row. Without it the row is plain text. */
  onSelect?: (item: T, index: number) => void;
  /** Spoken action of a row tap, e.g. "Play". */
  selectVerb?: string;
  /** Turns on the up and down buttons. */
  onMove?: (from: number, to: number) => void;
  onRemove?: (item: T, index: number) => void;
  /** Its own button at the right end of the row, e.g. Play. */
  renderTrailing?: (item: T, index: number) => ReactNode;
  /** Highlights a row (the one playing). */
  isCurrent?: (item: T, index: number) => boolean;
  /** Shows 1, 2, 3… before each row. */
  numbered?: boolean;
  ariaLabel?: string;
};

export const rowIconButton =
  "grid h-11 w-10 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-primary disabled:text-slate-300 disabled:hover:bg-transparent";

/** Title and detail lines of a row. */
export const RowText = ({ title, detail, badge }: { title: ReactNode; detail?: ReactNode; badge?: ReactNode }) => (
  <span className="min-w-0 flex-1">
    <span className="flex items-center gap-2">
      <span className="truncate text-sm font-semibold text-slate-900">{title}</span>
      {badge}
    </span>
    {detail && <span className="block truncate text-xs text-slate-500">{detail}</span>}
  </span>
);

/** A small label beside a row's title, e.g. "Playing". */
export const RowBadge = ({ children }: { children: ReactNode }) => (
  <span className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
    {children}
  </span>
);

export function RowList<T>({
  items,
  getKey,
  getLabel,
  renderItem,
  onSelect,
  selectVerb = "Open",
  onMove,
  onRemove,
  renderTrailing,
  isCurrent,
  numbered,
  ariaLabel,
}: RowListProps<T>) {
  const List = numbered ? "ol" : "ul";
  return (
    <List aria-label={ariaLabel} className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-surface">
      {items.map((item, index) => {
        const current = isCurrent?.(item, index) ?? false;
        const content = (
          <>
            {numbered && (
              <span className={`w-6 shrink-0 text-xs tabular-nums ${current ? "font-bold text-primary" : "text-slate-400"}`}>
                {index + 1}
              </span>
            )}
            {renderItem(item, index)}
          </>
        );
        return (
          <li key={getKey(item, index)} className={`flex min-h-14 items-center gap-0.5 pr-1 ${current ? "bg-indigo-50" : ""}`}>
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(item, index)}
                aria-current={current ? "true" : undefined}
                aria-label={`${selectVerb} ${getLabel(item)}`}
                className={`flex min-h-14 min-w-0 flex-1 items-center gap-2 py-2 pl-3 text-left ${current ? "" : "hover:bg-slate-50"}`}
              >
                {content}
              </button>
            ) : (
              <div className="flex min-h-14 min-w-0 flex-1 items-center gap-2 py-2 pl-3">{content}</div>
            )}
            {onMove && (
              <>
                <button
                  type="button"
                  className={rowIconButton}
                  disabled={index === 0}
                  onClick={() => onMove(index, index - 1)}
                  aria-label={`Move ${getLabel(item)} up`}
                >
                  <ArrowUpIcon />
                </button>
                <button
                  type="button"
                  className={rowIconButton}
                  disabled={index === items.length - 1}
                  onClick={() => onMove(index, index + 1)}
                  aria-label={`Move ${getLabel(item)} down`}
                >
                  <ArrowDownIcon />
                </button>
              </>
            )}
            {onRemove && (
              <button
                type="button"
                className={rowIconButton}
                onClick={() => onRemove(item, index)}
                aria-label={`Remove ${getLabel(item)}`}
              >
                <BinIcon width={18} height={18} />
              </button>
            )}
            {renderTrailing?.(item, index)}
          </li>
        );
      })}
    </List>
  );
}

/** Empty state in the same frame as a list. */
export const RowListEmpty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl border border-dashed border-slate-300 bg-surface p-3 text-sm text-slate-500">{children}</p>
);

export default RowList;
