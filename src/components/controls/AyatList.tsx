import { useEffect, useRef } from "react";
import { useLocalStorage } from "usehooks-ts";
import type { TrackObject, TrackUrl } from "../../_main/types";
import type { MemorizationStatus } from "../hooks/useMemorization";
import { useSurahText, useSurahTranslation } from "../hooks/useSurahText";
import type { QuranScript, TextVariant, Translation } from "../quranText";
import AyahRow from "./AyahRow";
import type { PlayerMode } from "./RangeBar";

interface AyatListProps {
  surahNumber: number;
  numberOfAyats: number;
  ayatRange: [number, number];
  /** Tracks of the selected range, in order. Only these can be played. */
  tracksToPlay: TrackObject[];
  activeTrackUrl: TrackUrl;
  handleAyatClick: (track: TrackUrl) => void;
  mode: PlayerMode;
  revealed: Record<string, boolean>;
  onToggleReveal: (ayatNumber: number) => void;
  statuses: Record<string, MemorizationStatus>;
  onCycleStatus: (ayatNumber: number) => void;
  pendingStart: number | null;
  onPickNumber: (ayatNumber: number) => void;
  onCancelPick: () => void;
  /** An ayah outside the range was tapped; the parent confirms before leaving the range. */
  onPlayOutsideRange: (ayatNumber: number) => void;
  script: QuranScript;
  textVariant: TextVariant;
  /** Translation shown under each ayah, or null for Arabic only. */
  translation: Translation | null;
  /** Reader's text size, 1 = default. */
  textScale: number;
}

/**
 * Every ayah of the surah, with the selected range marked. The number on each
 * row starts a new range; a tap anywhere else on the row plays that ayah
 * (outside the range, after the parent confirms). While a range is being
 * picked, a bar at the top says so and a tap anywhere on a row ends the range.
 * Only this list scrolls.
 */
export const AyatList: React.FC<AyatListProps> = ({
  surahNumber,
  numberOfAyats,
  ayatRange,
  tracksToPlay,
  activeTrackUrl,
  handleAyatClick,
  mode,
  revealed,
  onToggleReveal,
  statuses,
  onCycleStatus,
  pendingStart,
  onPickNumber,
  onCancelPick,
  onPlayOutsideRange,
  script,
  textVariant,
  translation,
  textScale,
}) => {
  const surahText = useSurahText(surahNumber, textVariant);
  const surahTranslation = useSurahTranslation(surahNumber, translation?.id ?? null);
  const listRef = useRef<HTMLOListElement | null>(null);
  const [start, end] = ayatRange;
  const memorizing = mode === "memorize";
  const picking = pendingStart !== null;
  // Shown until the user has picked a range from the list once, or dismisses it.
  const [rangeTipSeen, setRangeTipSeen] = useLocalStorage<boolean>("rangeTipSeen", false);
  const pick = (n: number) => {
    setRangeTipSeen(true);
    onPickNumber(n);
  };

  // Bring the start of the range into view when it changes or the text arrives.
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-ayat="${start}"]`);
    if (!list || !row) return;
    const offset = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
    // Keep the row clear of the tip bar when it is pinned at the top.
    const pinned = list.querySelector<HTMLElement>(":scope > li.sticky")?.offsetHeight ?? 0;
    list.scrollTop += offset - 8 - pinned;
  }, [start, surahNumber, surahText]);

  return (
    <ol
      ref={listRef}
      data-ayat-list
      className="player-list min-h-0 flex-1 overflow-y-auto"
      style={{ "--ayah-scale": textScale } as React.CSSProperties}
      aria-label="Ayat"
    >
      {picking ? (
        <li className="sticky top-0 z-10 flex items-center gap-3 border-b border-indigo-200 bg-indigo-50 py-1.5 pl-4 pr-2 text-sm text-indigo-900" aria-live="polite">
          <span className="min-w-0 flex-1">
            New range from <b className="tabular-nums">{pendingStart}</b>. Now tap the ayah it should end on.
          </span>
          <button
            type="button"
            onClick={onCancelPick}
            className="min-h-11 shrink-0 rounded-lg px-3 font-semibold text-primary hover:bg-indigo-100"
          >
            Cancel
          </button>
        </li>
      ) : (
        !rangeTipSeen && (
          <li className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white py-1.5 pl-4 pr-2 text-sm text-slate-600">
            <span className="min-w-0 flex-1">
              Tap an ayah <b className="font-semibold text-slate-900">number</b> to start a new range.
            </span>
            <button
              type="button"
              onClick={() => setRangeTipSeen(true)}
              className="min-h-11 shrink-0 rounded-lg px-3 font-semibold text-primary hover:bg-slate-50"
            >
              Got it
            </button>
          </li>
        )
      )}
      {Array.from({ length: numberOfAyats }, (_, index) => {
        const n = index + 1;
        const selected = n >= start && n <= end;
        const track = selected ? tracksToPlay[n - start] : undefined;
        const isActive = Boolean(track && track.trackUrl === activeTrackUrl);
        const isPending = pendingStart === n;
        // While picking, the old range steps aside and only the new start is marked.
        const inRange = picking ? isPending : selected;
        const isEdge = !picking && inRange && start !== end && (n === start || n === end);
        const hidden = memorizing && !revealed[n];

        const isFrom = picking ? isPending : inRange && n === start;
        const isTo = !picking && inRange && n === end;
        const numberClass = isPending
          ? "bg-primary text-white"
          : picking
            ? // Every other number becomes a visible target for the end of the range.
              "bg-white text-primary ring-1 ring-inset ring-indigo-300"
            : isActive
              ? "bg-primary text-white"
              : isFrom || isTo
                ? "text-primary group-hover/num:bg-indigo-50"
                : inRange
                  ? "text-slate-700 group-hover/num:bg-indigo-50 group-hover/num:text-primary"
                  : "text-slate-400 group-hover/num:bg-indigo-50 group-hover/num:text-primary";

        return (
          <AyahRow
            key={n}
            n={n}
            index={index}
            arabic={surahText?.[index]}
            meaning={translation ? surahTranslation?.[index] : undefined}
            translation={translation}
            script={script}
            trackUrl={track?.trackUrl}
            isActive={isActive}
            inRange={inRange}
            dim={!(inRange || picking)}
            numberClass={numberClass}
            rangeEdge={[isFrom && "from", isTo && "to"].filter(Boolean).join(" ")}
            edgeLabel={isEdge || isPending ? (isFrom ? "From" : "To") : undefined}
            onNumber={() => pick(n)}
            numberLabel={picking ? `End the range at ayah ${n}` : `Start a new range at ayah ${n}`}
            // While picking, a tap anywhere on a row ends the range instead of playing.
            onPlay={() => (picking ? pick(n) : track ? handleAyatClick(track.trackUrl) : onPlayOutsideRange(n))}
            playLabel={
              picking ? `End the range at ayah ${n}` : track ? `Play ayah ${n}` : `Play from ayah ${n}, leaving the range`
            }
            memorizing={memorizing}
            hidden={hidden}
            status={statuses[n]}
            onCycleStatus={() => onCycleStatus(n)}
            onToggleReveal={() => onToggleReveal(n)}
          />
        );
      })}
    </ol>
  );
};

export default AyatList;
