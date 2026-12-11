import { useEffect, useRef } from "react";
import type { TrackObject, TrackUrl } from "../../_main/types";
import type { MemorizationStatus } from "../hooks/useMemorization";
import { useSurahText, useSurahTranslation } from "../hooks/useSurahText";
import type { QuranScript, TextVariant, Translation } from "../quranText";
import AyahRow, { type AyahMarkState } from "./AyahRow";
import type { PlayerMode } from "./RangeBar";
import RangePickBar from "./RangePickBar";
import { useRangeTipSeen } from "../hooks/useRangeTipSeen";

interface AyatListProps {
  surahNumber: number;
  numberOfAyats: number;
  ayatRange: [number, number];
  /** Tracks of the selected range, in order. Only these can be played. */
  tracksToPlay: TrackObject[];
  /** The ayah playing; empty while nothing has played, so no row is marked. */
  activeTrackUrl: TrackUrl;
  /** The ayah the reader tapped to play from; marked in place of the one playing. */
  selectedAyah: number | null;
  /** Audio is playing: a tap moves playback. Otherwise a tap only chooses where Play starts. */
  isPlaying: boolean;
  /** A tap on an ayah outside a range pick. `track` is missing outside the range. */
  onTapAyah: (ayatNumber: number, track: TrackUrl | undefined) => void;
  mode: PlayerMode;
  revealed: Record<string, boolean>;
  onToggleReveal: (ayatNumber: number) => void;
  statuses: Record<string, MemorizationStatus>;
  onCycleStatus: (ayatNumber: number) => void;
  pendingStart: number | null;
  onPickNumber: (ayatNumber: number) => void;
  onCancelPick: () => void;
  script: QuranScript;
  textVariant: TextVariant;
  /** Translation shown under each ayah, or null for Arabic only. */
  translation: Translation | null;
  /** Reader's text size, 1 = default. */
  textScale: number;
}

/**
 * Every ayah of the surah, with the selected range marked. The number on each
 * row starts a new range; a tap anywhere else on the row goes to onTapAyah,
 * which plays it while audio plays and otherwise only marks where Play starts. While a range is being
 * picked, a bar at the top says so and a tap anywhere on a row ends the range.
 * Only this list scrolls.
 */
export const AyatList: React.FC<AyatListProps> = ({
  surahNumber,
  numberOfAyats,
  ayatRange,
  tracksToPlay,
  activeTrackUrl,
  selectedAyah,
  isPlaying,
  onTapAyah,
  mode,
  revealed,
  onToggleReveal,
  statuses,
  onCycleStatus,
  pendingStart,
  onPickNumber,
  onCancelPick,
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
  // Picking a range once retires the first-use tip.
  const [, setRangeTipSeen] = useRangeTipSeen();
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
      <RangePickBar as="li" pendingStart={pendingStart} onCancel={onCancelPick} />
      {Array.from({ length: numberOfAyats }, (_, index) => {
        const n = index + 1;
        const selected = n >= start && n <= end;
        const track = selected ? tracksToPlay[n - start] : undefined;
        const isActive = selectedAyah !== null ? n === selectedAyah : Boolean(track && track.trackUrl === activeTrackUrl);
        const isPending = pendingStart === n;
        // While picking, the old range steps aside and only the new start is marked.
        const inRange = picking ? isPending : selected;
        const isEdge = !picking && inRange && start !== end && (n === start || n === end);
        const hidden = memorizing && !revealed[n];

        const isFrom = picking ? isPending : inRange && n === start;
        const isTo = !picking && inRange && n === end;
        const mark: AyahMarkState = isPending
          ? "pending"
          : picking
            ? // Every other number becomes a visible target for the end of the range.
              "target"
            : isActive
              ? "active"
              : isFrom || isTo
                ? "edge"
                : inRange
                  ? "in"
                  : "out";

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
            mark={mark}
            rangeEdge={[isFrom && "from", isTo && "to"].filter(Boolean).join(" ")}
            edgeLabel={isEdge || isPending ? (isFrom ? "From" : "To") : undefined}
            onNumber={() => pick(n)}
            numberLabel={picking ? `End the range at ayah ${n}` : `Start a new range at ayah ${n}`}
            // While picking, a tap anywhere on a row ends the range instead of playing.
            onPlay={() => (picking ? pick(n) : onTapAyah(n, track?.trackUrl))}
            playLabel={
              picking
                ? `End the range at ayah ${n}`
                : !isPlaying
                  ? `Ayah ${n}: play from here`
                  : track
                    ? `Play ayah ${n}`
                    : `Play from ayah ${n}, leaving the range`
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
