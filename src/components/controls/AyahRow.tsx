import { nextStatusLabel, statusLabel, type MemorizationStatus } from "../hooks/useMemorization";
import type { AyahText, QuranScript, Translation } from "../quranText";

/** Plain text, or tajweed runs with each rule's letters coloured. */
const AyahWords = ({ text }: { text: AyahText }) =>
  typeof text === "string" ? (
    <>{text}</>
  ) : (
    <>
      {text.map((segment, i) =>
        typeof segment === "string" ? (
          segment
        ) : (
          <span key={i} className={`tj-${segment[0]}`}>
            {segment[1]}
          </span>
        )
      )}
    </>
  );

const STATUS_TEXT: Record<string, string> = {
  new: "text-slate-500",
  revise: "text-slate-700",
  memorized: "text-emerald-700",
};

export type AyahRowProps = {
  n: number;
  /** Position in its list, for the alternate-row tint. */
  index: number;
  arabic?: AyahText;
  meaning?: string;
  translation: Translation | null;
  script: QuranScript;
  trackUrl?: string;
  isActive: boolean;
  /** Part of what plays: marked by a bar in the gutter. */
  inRange: boolean;
  /** Greys the text. Defaults to rows outside the range. */
  dim?: boolean;
  /** Classes for the numeral (range picking colours it). */
  numberClass?: string;
  /** "from", "to" or "from to": where the range bar in the gutter starts and ends. */
  rangeEdge?: string;
  /** "From" or "To" under the numeral. */
  edgeLabel?: string;
  /** The numeral as a button (pick a range); without it, plain text. */
  onNumber?: () => void;
  numberLabel?: string;
  onPlay: () => void;
  playLabel: string;
  memorizing: boolean;
  hidden: boolean;
  status: MemorizationStatus | undefined;
  onCycleStatus: () => void;
  onToggleReveal: () => void;
};

/**
 * One ayah of a list: the number on the left, the Arabic and its translation on
 * the right, and in Memorize mode its status and Show/Hide. A tap on the row plays it.
 */
export const AyahRow = ({
  n,
  index,
  arabic,
  meaning,
  translation,
  script,
  trackUrl,
  isActive,
  inRange,
  dim = !inRange,
  numberClass,
  rangeEdge,
  edgeLabel,
  onNumber,
  numberLabel,
  onPlay,
  playLabel,
  memorizing,
  hidden,
  status,
  onCycleStatus,
  onToggleReveal,
}: AyahRowProps) => {
  const statusKey = status ?? "new";
  // Alternate rows get a faint tint so the eye can tell one ayah from the next.
  const rowClass = isActive
    ? "bg-indigo-50"
    : index % 2 === 1
      ? "bg-slate-50 hover:bg-slate-100"
      : "bg-white hover:bg-slate-100/70";
  const textClass = isActive ? "text-indigo-950" : dim ? "text-slate-500" : "text-slate-900";
  const numeral =
    numberClass ?? (isActive ? "bg-primary text-white" : dim ? "text-slate-400" : "text-slate-700");

  // A hidden ayah hides its translation too, so it can't prompt the recitation.
  const text = hidden ? (
    <div className={`ayat-hidden-line ${dim ? "opacity-50" : ""}`} aria-label="Hidden ayah" />
  ) : (
    <>
      {arabic ? (
        <p className={`ayat-arabic ${textClass}`} data-script={script} lang="ar">
          <AyahWords text={arabic} />
        </p>
      ) : (
        <p className="py-2 text-sm text-slate-500">Ayah {n}</p>
      )}
      {meaning && translation && (
        <p
          className={`ayat-translation ${isActive ? "text-indigo-900" : dim ? "text-slate-400" : "text-slate-600"}`}
          lang={translation.lang}
          dir={translation.dir}
        >
          {meaning}
        </p>
      )}
    </>
  );

  const numeralBox = (
    <span className={`block h-6 min-w-8 rounded-md px-1 text-[13px] font-semibold leading-6 tabular-nums ${numeral}`}>
      {n}
    </span>
  );

  return (
    <li
      data-ayat={n}
      data-track-url={trackUrl}
      // The whole row plays; its own buttons (number, status, show/hide) keep their actions.
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        onPlay();
      }}
      data-in-range={inRange || undefined}
      data-range-edge={rangeEdge || undefined}
      data-active={isActive || undefined}
      className={`flex cursor-pointer border-b border-slate-200 last:border-b-0 ${rowClass}`}
    >
      <div className="ayat-gutter flex w-14 shrink-0 flex-col items-center pt-1.5">
        {onNumber ? (
          // A 44px tap target around a small numeral; no circle.
          <button
            type="button"
            onClick={onNumber}
            aria-label={numberLabel}
            title={numberLabel}
            className="group/num grid h-11 min-w-11 place-items-start justify-center pt-1.5"
          >
            {numeralBox}
          </button>
        ) : (
          <span className="grid h-11 min-w-11 place-items-start justify-center pt-1.5" aria-hidden="true">
            {numeralBox}
          </span>
        )}
        {edgeLabel && <span className="-mt-3 text-[10px] font-semibold text-primary">{edgeLabel}</span>}
      </div>
      <div className="min-w-0 flex-1 py-1.5 pr-3">
        {/* Keyboard target for the row; mouse and touch taps reach the row's onClick. */}
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onPlay();
            }
          }}
          aria-label={playLabel}
          aria-current={isActive ? "true" : undefined}
          className="rounded"
        >
          {text}
        </div>
        {memorizing && (
          <div className="flex items-center justify-end gap-3 text-xs">
            <button
              type="button"
              onClick={onCycleStatus}
              aria-label={`Ayah ${n}: ${statusLabel(status)}. Tap to mark ${nextStatusLabel(status)}.`}
              className={`flex min-h-9 items-center gap-1.5 px-1 ${STATUS_TEXT[statusKey]}`}
            >
              <span className="status-mark" data-status={statusKey} aria-hidden="true" />
              {statusLabel(status)}
            </button>
            <button
              type="button"
              onClick={onToggleReveal}
              className="min-h-9 px-1 font-semibold text-primary hover:text-indigo-700"
            >
              {hidden ? "Show" : "Hide"}
            </button>
          </div>
        )}
      </div>
    </li>
  );
};

export default AyahRow;
