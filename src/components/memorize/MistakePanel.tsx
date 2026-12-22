import { useEffect, useEffectEvent, useLayoutEffect, useRef, type RefObject } from "react";
import type { QuranScript } from "../quranText";
import { isTopSheet, pushSheet } from "../ui/openSheets";
import { useSheetDrag } from "../ui/useSheetDrag";
import { splitWord } from "./letters";
import MarkedWord from "./MarkedWord";
import type { MarkedPlace } from "./memorizeTaps";
import { mistakeIn, toggleLetter, type Mistake } from "./mistakes";

const ROOM_ABOVE_PANEL = 16;

/** Gives the list room to scroll past the panel, and scrolls the marked word clear of it. */
const useWordAbovePanel = (panelRef: RefObject<HTMLElement | null>, place: string) => {
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const list = document.querySelector<HTMLElement>("[data-ayat-list]");
    const word = list?.querySelector<HTMLElement>("[data-word-selected]");
    if (!panel || !list || !word) return;
    const box = list.getBoundingClientRect();
    // offset sizes, since the panel is still sliding in; beside the list (landscape) it covers nothing.
    const top = panel.offsetParent!.getBoundingClientRect().top + panel.offsetTop;
    const isBeside = panel.offsetLeft + panel.offsetWidth <= list.offsetLeft + 1;
    const covered = isBeside ? 0 : Math.max(0, box.bottom - top);
    list.style.setProperty("--panel-room", `${covered}px`);
    const hiddenBy = word.getBoundingClientRect().bottom + ROOM_ABOVE_PANEL - (box.bottom - covered);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (hiddenBy > 0) list.scrollBy({ top: hiddenBy, behavior: reduced ? "auto" : "smooth" });
  }, [panelRef, place]);

  useEffect(
    () => () => {
      document.querySelector<HTMLElement>("[data-ayat-list]")?.style.removeProperty("--panel-room");
    },
    []
  );
};

const headerButton = "min-h-11 shrink-0 rounded-lg px-2 text-sm";

type ChipProps = {
  on: boolean;
  onClick: () => void;
  /** Spoken instead of the Arabic on it. */
  label?: string;
  className: string;
  children: string;
};

const Chip = ({ on, onClick, label, className, children }: ChipProps) => (
  <button
    type="button"
    aria-pressed={on}
    aria-label={label}
    onClick={onClick}
    className={`flex min-h-11 items-center justify-center rounded-lg border font-semibold focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary ${
      on ? "border-mistake-600 bg-mistake-50 text-mistake-600" : "border-slate-300 bg-surface text-slate-700 hover:border-slate-400"
    } ${className}`}
  >
    {children}
  </button>
);

type MistakePanelProps = {
  place: MarkedPlace;
  mistake: Mistake | undefined;
  script: QuranScript;
  onChange: (mistake: Mistake | null) => void;
  onClose: () => void;
};

/**
 * Says what was wrong in the word just tapped: all of it, a letter, or only a
 * haraka. It covers the playback controls and leaves the page in reach, so the
 * next word can be tapped with the panel still open.
 */
export const MistakePanel = ({ place, mistake, script, onChange, onClose }: MistakePanelProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const handleDrag = useSheetDrag(panelRef, onClose);
  useWordAbovePanel(panelRef, `${place.surah}:${place.ayah}:${place.word}`);

  const close = useEffectEvent(onClose);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus({ preventScroll: true });
    const closeThis = () => close();
    const removeSheet = pushSheet(closeThis);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !isTopSheet(closeThis)) return;
      e.stopPropagation();
      close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      removeSheet();
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  const shown = mistake && mistakeIn(place.text, mistake);
  const marked = shown === "word" ? undefined : shown;
  const letters = splitWord(place.text).filter((part) => part.isLetter);
  const toggle = (part: "letters" | "harakat", n: number) => onChange(toggleLetter(mistake, place.text, part, n));

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={`Mistake in ayah ${place.ayah}`}
      tabIndex={-1}
      className="mistake-panel animate-slide-in-up"
      data-script={script}
    >
      <div className="shrink-0 cursor-grab touch-none pb-1 pt-2.5 active:cursor-grabbing" aria-hidden="true" {...handleDrag}>
        <div className="mx-auto h-1 w-10 rounded-full bg-slate-300" />
      </div>
      <div className="flex items-center gap-1 pl-4 pr-2">
        <span className="mistake-word mr-auto" lang="ar" dir="rtl">
          <MarkedWord text={place.text} mistake={mistake} />
        </span>
        {mistake && (
          <button
            type="button"
            onClick={() => {
              onChange(null);
              onClose();
            }}
            className={`${headerButton} font-semibold text-slate-600 hover:bg-slate-50`}
          >
            Remove
          </button>
        )}
        <button type="button" onClick={onClose} className={`${headerButton} font-bold text-primary hover:bg-indigo-50`}>
          Done
        </button>
      </div>
      <div className="px-4 pb-4 pt-1">
        <div className="flex items-center gap-3">
          <Chip on={shown === "word"} onClick={() => onChange(shown === "word" ? null : "word")} className="shrink-0 px-3 text-sm">
            Whole word
          </Chip>
          <p className="text-[13px] leading-4 text-slate-600" id="mistake-letters">
            or a letter, or only its haraka
          </p>
        </div>
        {/* One row however long the word, so the panel never grows over the page. */}
        <div className="mt-2.5 flex gap-1" dir="rtl" lang="ar" role="group" aria-labelledby="mistake-letters">
          {letters.map((letter, n) => (
            <span key={n} className="flex min-w-0 max-w-12 flex-1 flex-col gap-1">
              <Chip
                className="mistake-letter"
                on={marked?.letters.includes(n) ?? false}
                label={`Letter ${letter.bare}`}
                onClick={() => toggle("letters", n)}
              >
                {letter.text}
              </Chip>
              {letter.harakat && (
                <Chip
                  className="mistake-letter"
                  on={marked?.harakat.includes(n) ?? false}
                  label={`Haraka of ${letter.text}`}
                  onClick={() => toggle("harakat", n)}
                >
                  {`ـ${letter.harakat}`}
                </Chip>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MistakePanel;
