import type { ReactNode } from "react";
import BinIcon from "../icons/BinIcon";
import { ArrowDownIcon, ArrowUpIcon } from "../icons/ControlIcons";
import { pinnedRowTint } from "./pins";

/**
 * The one list look, for surahs, reciters, bookmarks, playlists and passages:
 * rows from edge to edge of the sheet with a thin line between them, a number
 * in the left column where there is one, a large name over a small detail, and
 * the one in use tinted with its name in the accent.
 *
 * RowList draws whole lists whose rows can be tapped, moved up or down, removed
 * and carry a button on the right. Reordering uses up and down buttons
 * everywhere: they work the same with touch, mouse and keyboard. Lists that
 * pick one value (surah, reciter) have their own semantics, so they lay out
 * their rows with RowLead, RowText and RowArabic.
 *
 * A row is a `group/row`, with `data-current` on the one in use. A sheet
 * holding a RowList uses `rowListBody`, whose padding the list reaches across.
 */

/** The SheetBody padding that lines up headings and fields with the rows' text. */
export const rowListBody = "!px-4";
/** The same, for a list that starts right under the sheet's header. */
export const rowListBodyFlush = "!px-4 !pt-0";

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
  /** Shows 1, 2, 3… before each row: the order matters. */
  numbered?: boolean;
  /** A number of the item's own in that column, e.g. its surah's. */
  getLead?: (item: T) => ReactNode;
  ariaLabel?: string;
};

export const rowIconButton =
  "grid h-11 w-10 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-primary disabled:text-slate-300 disabled:hover:bg-transparent";

/** The left column: a number, lined up on its right edge. */
export const RowLead = ({ children }: { children: ReactNode }) => (
  <span className="w-8 shrink-0 text-right text-sm tabular-nums text-slate-500 group-data-current/row:font-bold group-data-current/row:text-primary">
    {children}
  </span>
);

/** Title and detail lines of a row. */
export const RowText = ({ title, detail, badge }: { title: ReactNode; detail?: ReactNode; badge?: ReactNode }) => (
  <span className="min-w-0 flex-1">
    <span className="flex items-center gap-2">
      <span className="truncate text-base font-semibold text-slate-900 group-data-current/row:text-primary">{title}</span>
      {badge}
    </span>
    {detail && <span className="block truncate text-xs text-slate-500">{detail}</span>}
  </span>
);

/** The name in Arabic, at the right of a row. */
export const RowArabic = ({ children }: { children: ReactNode }) => (
  <span className="shrink-0 text-lg text-slate-700" lang="ar" dir="rtl" style={{ fontFamily: '"Amiri", "Geeza Pro", serif' }}>
    {children}
  </span>
);

/** A small label beside a row's title, e.g. "Playing". */
export const RowBadge = ({ children }: { children: ReactNode }) => (
  <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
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
  getLead,
  ariaLabel,
}: RowListProps<T>) {
  const List = numbered ? "ol" : "ul";
  return (
    <List aria-label={ariaLabel} className="-mx-4 divide-y divide-slate-100 border-y border-slate-100 first:border-t-0">
      {items.map((item, index) => {
        const current = isCurrent?.(item, index) ?? false;
        const content = (
          <>
            {numbered ? <RowLead>{index + 1}</RowLead> : getLead && <RowLead>{getLead(item)}</RowLead>}
            {renderItem(item, index)}
          </>
        );
        return (
          <li
            key={getKey(item, index)}
            data-current={current || undefined}
            className={`group/row flex min-h-14 items-center gap-0.5 pr-1 ${onSelect || current ? pinnedRowTint({ selected: current, pinned: false }) : ""}`}
          >
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(item, index)}
                aria-current={current ? "true" : undefined}
                aria-label={`${selectVerb} ${getLabel(item)}`}
                className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 pr-1 text-left"
              >
                {content}
              </button>
            ) : (
              <div className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 pr-1">{content}</div>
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

/** What a list says while it is empty. */
export const RowListEmpty = ({ children }: { children: ReactNode }) => (
  <p className="py-3 text-sm text-slate-600">{children}</p>
);

export default RowList;
