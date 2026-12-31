import { Fragment } from "react";
import type { MemorizationStatus } from "../hooks/useMemorization";
import { EyeIcon, EyeOffIcon } from "../icons/ControlIcons";
import { moveBetweenWords, wordAt } from "../memorize/memorizeTaps";
import { wordsOfAyah } from "../memorize/letters";
import MarkedWord from "../memorize/MarkedWord";
import { useHold } from "../memorize/useHold";
import { countMistakes, mistakesLabel, type AyahMistakes } from "../memorize/mistakes";
import { chosenAs, choosingStep, type ChoosingWords } from "../words/wordChoice";
import type { AyahText, QuranScript, TajweedSegment, Translation } from "../quranText";

const Runs = ({ runs }: { runs: TajweedSegment[] }) =>
  runs.map((run, i) =>
    typeof run === "string" ? (
      run
    ) : (
      <span key={i} className={`tj-${run[0]}`}>
        {run[1]}
      </span>
    )
  );

/** Plain text, or tajweed runs with each rule's letters coloured. */
const AyahWords = ({ text }: { text: AyahText }) => (typeof text === "string" ? text : <Runs runs={text} />);

/** The ayah word by word, with its mistakes in red and the words chosen to repeat coloured. A marked word gives up its tajweed colours for the red. */
const MarkableWords = ({ text, mistakes, openWord, canTap, choosing }: {
  text: AyahText;
  mistakes: AyahMistakes | undefined;
  openWord: number | undefined;
  canTap: boolean;
  choosing?: ChoosingWords;
}) =>
  wordsOfAyah(text).map((word, i) => {
    const mistake = mistakes?.[i];
    const isOpen = openWord === i;
    const chosen = choosing && chosenAs(choosing.choice, i);
    return (
      <Fragment key={i}>
        {/* The space between two chosen words is coloured with them. */}
        {i > 0 && (chosen && chosenAs(choosing.choice, i - 1) ? <span data-chosen={chosen}> </span> : " ")}
        <span
          data-word={i}
          data-chosen={chosen}
          {...(canTap ? { role: "button", tabIndex: -1, "aria-pressed": choosing && Boolean(chosen) } : null)}
        >
          {mistake || isOpen ? <MarkedWord text={word.text} mistake={mistake} selected={isOpen} /> : <Runs runs={word.runs} />}
        </span>
      </Fragment>
    );
  });

/**
 * The ayah marker's states (drawn in global.css, .ayah-mark):
 * in / out of the range, playing, the range's From or To, and the ayah the reader selected.
 */
export type AyahMarkState = "in" | "out" | "active" | "edge" | "pending";

/** An eight-pointed rosette, the shape of the ayah-end marker in a printed mushaf. */
const ROSETTE =
  "M12 1L15.22 4.22H19.78V8.78L23 12L19.78 15.22V19.78H15.22L12 23L8.78 19.78H4.22V15.22L1 12L4.22 8.78V4.22H8.78Z";

/** A status button takes its status's colour once pressed, so the row's tint and its button agree. */
const MARK_BUTTONS: { status: MemorizationStatus; glyph: string; label: string; on: string }[] = [
  { status: "memorized", glyph: "✓", label: "Memorized", on: "border-memorized-500 bg-memorized-500/10 text-memorized-700" },
  { status: "revise", glyph: "↻", label: "Revise", on: "border-revise-500 bg-revise-500/10 text-revise-700" },
];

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
  /** "from", "to" or "from to": the range's rules go above From and below To. */
  rangeEdge?: string;
  /** "From" or "To" under the numeral. */
  edgeLabel?: string;
  onPlay: () => void;
  playLabel: string;
  memorizing: boolean;
  hidden: boolean;
  status: MemorizationStatus | undefined;
  /** The ayah's mistakes, shown in Memorize mode. */
  mistakes?: AyahMistakes;
  /** The word open in the mistake panel, by its place in the ayah. */
  openWord?: number;
  /** In Memorize mode: a tap on a word marks it wrong, a hold opens it; a tap on a hidden ayah shows it. */
  onTapWord?: (word: { index: number; text: string }, hold?: boolean) => void;
  /** Set on the ayah whose words are being chosen: its words take the taps, and mark no mistake. */
  choosing?: ChoosingWords;
  /** Sets the ayah's status, or back to new when it has it already. */
  onMark: (status: MemorizationStatus) => void;
  onToggleReveal: () => void;
};

/**
 * One ayah of a list: the number on the left, the Arabic and its translation on
 * the right, and in Memorize mode its status and Show/Hide. A tap on the row, number included, goes to onPlay.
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
  mark,
  rangeEdge,
  edgeLabel,
  onPlay,
  playLabel,
  memorizing,
  hidden,
  status,
  mistakes,
  openWord,
  onTapWord,
  choosing,
  onMark,
  onToggleReveal,
}: AyahRowProps) => {
  const statusKey = status ?? "new";
  const mistakeCount = memorizing ? countMistakes(mistakes) : 0;
  // Split into words only where a word can be marked or is.
  const showsWords = Boolean(choosing) || (memorizing && (mistakeCount > 0 || Boolean(onTapWord)));
  const wordsTakeTaps = Boolean(choosing ?? onTapWord);

  /** In Memorize mode, a tap on the words is for them; anywhere else on the row it plays or selects. */
  const actOn = (target: EventTarget, hold = false) => {
    const element = target as HTMLElement;
    if (choosing) {
      const index = wordAt(target);
      if (index !== undefined) choosing.onTapWord(index);
      return;
    }
    if (onTapWord && arabic && element.closest(".ayat-arabic")) {
      if (hidden) return hold ? undefined : onToggleReveal();
      const index = wordAt(target);
      if (index === undefined) return;
      return onTapWord({ index, text: wordsOfAyah(arabic)[index].text }, hold);
    }
    if (!hold) onPlay();
  };
  const holding = useHold((target) => actOn(target, true));
  // The rule between rows and the marker at each start separate the ayat, as in a mushaf.
  const rowClass = isActive ? "bg-indigo-50" : "bg-surface hover:bg-slate-50";
  const textClass = isActive ? "text-indigo-950" : dim ? "text-slate-500" : "text-slate-900";
  const markState: AyahMarkState = mark ?? (isActive ? "active" : dim ? "out" : "in");

  const words = (
    <>
      {arabic ? (
        <p className={`ayat-arabic ${textClass}`} data-script={script} lang="ar">
          {showsWords ? (
            <MarkableWords text={arabic} mistakes={memorizing ? mistakes : undefined} openWord={openWord} canTap={wordsTakeTaps && !hidden} choosing={choosing} />
          ) : (
            <AyahWords text={arabic} />
          )}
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

  // A hidden ayah keeps its place: every line is still there, drawn as a bar, so
  // showing it moves nothing on the screen. Its translation is covered too, so
  // it can't prompt the recitation.
  const text = hidden ? (
    <div className={`ayat-concealed ${dim ? "opacity-50" : ""}`}>
      <span className="sr-only">Hidden ayah</span>
      <div aria-hidden="true">{words}</div>
    </div>
  ) : (
    words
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
        actOn(e.target);
      }}
      data-in-range={inRange || undefined}
      data-range-edge={rangeEdge || undefined}
      data-active={isActive || undefined}
      data-choosing={choosing && choosingStep(choosing.choice)}
      // Memorize mode tints the row by status, a shade apart on alternate rows.
      data-status={memorizing ? statusKey : undefined}
      data-alt={memorizing && index % 2 === 1 ? "" : undefined}
      {...(onTapWord && !choosing ? holding : null)}
      className={`ayah-row flex cursor-pointer border-b border-slate-200 last:border-b-0 ${rowClass}`}
    >
      <div className="ayat-gutter flex w-14 shrink-0 flex-col items-center pt-1.5">
        {/* Part of the row's tap target, as the words are. */}
        <span className="grid h-11 min-w-11 place-items-center" aria-hidden="true">
          {numeralBox}
        </span>
        {edgeLabel && <span className="range-tag">{edgeLabel}</span>}
      </div>
      <div className="min-w-0 flex-1 py-1.5 pr-3">
        {/* Keyboard target for the row; mouse and touch taps reach the row's onClick. */}
        <div
          // While words are chosen, and in Memorize mode, each word is a button of its own.
          role={wordsTakeTaps ? "group" : "button"}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              actOn(e.target);
            } else if (wordsTakeTaps) moveBetweenWords(e);
          }}
          aria-label={wordsTakeTaps ? `Ayah ${n}. Left and right arrows move between its words.` : playLabel}
          aria-current={isActive ? "true" : undefined}
          className="rounded"
        >
          {text}
        </div>
        {memorizing && (
          <div className="flex items-center justify-end gap-2 pb-1 pt-1.5">
            {MARK_BUTTONS.map(({ status: value, glyph, label, on }) => (
              <button
                key={value}
                type="button"
                onClick={() => onMark(value)}
                aria-pressed={status === value}
                aria-label={`Ayah ${n}: mark ${label.toLowerCase()}${mistakeCount ? `, ${mistakesLabel(mistakeCount)}` : ""}`}
                className={`flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold ${
                  status === value ? on : "border-slate-300 bg-surface text-slate-700 hover:border-slate-400"
                }`}
              >
                <span aria-hidden="true">{glyph}</span>
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={onToggleReveal}
              aria-pressed={!hidden}
              className="flex min-h-11 min-w-[5.5rem] items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-surface px-3 text-sm font-semibold text-primary hover:border-primary hover:bg-indigo-50"
            >
              {hidden ? <EyeIcon /> : <EyeOffIcon />}
              {hidden ? "Show" : "Hide"}
            </button>
          </div>
        )}
      </div>
    </li>
  );
};

export default AyahRow;
