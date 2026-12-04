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

/**
 * The ayah marker's states (drawn in global.css, .ayah-mark):
 * in / out of the range, playing, the range's From or To, the start picked
 * for a new range, and the other ayat as targets for its end.
 */
export type AyahMarkState = "in" | "out" | "active" | "edge" | "pending" | "target";

/** An eight-pointed rosette, the shape of the ayah-end marker in a printed mushaf. */
const ROSETTE =
  "M12 1L15.22 4.22H19.78V8.78L23 12L19.78 15.22V19.78H15.22L12 23L8.78 19.78H4.22V15.22L1 12L4.22 8.78V4.22H8.78Z";

const STATUS_TEXT: Record<string, string> = {
  new: "text-slate-500",
  revise: "text-slate-700",
  memorized: "text-emerald-700",
};

export type AyahRowProps = {
  n: number;
  /** Position in its list. */
  index: number;
  arabic?: AyahText;
  meaning?: string;
  translation: Translation | null;
  script: QuranScript;
  trackUrl?: string;
  isActive: boolean;
  /** Part of what plays: its marker is drawn in gold. */
  inRange: boolean;
  /** Greys the text. Defaults to rows outside the range. */
  dim?: boolean;
  /** How the ayah marker is drawn. Defaults from isActive and dim. */
  mark?: AyahMarkState;
  /** "from", "to" or "from to": the range's gold rules go above From and below To. */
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
  arabic,
  meaning,
  translation,
  script,
  trackUrl,
  isActive,
  inRange,
  dim = !inRange,
  mark,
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
  // The rule between rows and the marker at each start separate the ayat, as in a mushaf.
  const rowClass = isActive ? "bg-indigo-50" : "bg-white hover:bg-slate-50";
  const textClass = isActive ? "text-indigo-950" : dim ? "text-slate-500" : "text-slate-900";
  const markState: AyahMarkState = mark ?? (isActive ? "active" : dim ? "out" : "in");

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
    <span className="ayah-mark" data-mark={markState} data-digits={String(n).length}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={ROSETTE} />
        <circle cx="12" cy="12" r="7.4" />
      </svg>
      <span className="relative">{n}</span>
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
            className="group/num grid h-11 min-w-11 place-items-center"
          >
            {numeralBox}
          </button>
        ) : (
          <span className="grid h-11 min-w-11 place-items-center" aria-hidden="true">
            {numeralBox}
          </span>
        )}
        {edgeLabel && <span className="range-tag">{edgeLabel}</span>}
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
