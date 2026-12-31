import { useEffect, useEffectEvent, useRef } from "react";
import type { TrackObject, TrackUrl } from "../../_main/types";
import type { Memorization } from "../hooks/useMemorization";
import { useSurahText, useSurahTranslation } from "../hooks/useSurahText";
import type { MarkedPlace, MemorizeTap } from "../memorize/memorizeTaps";
import type { AyahPlace } from "../memorize/shownAyat";
import type { QuranScript, TextVariant, Translation } from "../quranText";
import AyahRow, { type AyahMarkState } from "./AyahRow";
import { describeAyahTap } from "../hooks/useAyahSelection";
import { isChoosingIn, type ChoosingWords } from "../words/wordChoice";
import type { PlayerMode } from "./RangeBar";

interface AyatListProps {
  surahNumber: number;
  numberOfAyats: number;
  ayatRange: [number, number];
  /** Tracks of the selected range, in order. Only these can be played. */
  tracksToPlay: TrackObject[];
  /** The ayah playing; empty while nothing has played, so no row is marked. */
  activeTrackUrl: TrackUrl;
  /** The ayah the reader tapped: where Play starts, and the first end of a range. */
  selectedAyah: number | null;
  /** Audio is playing: a tap moves playback. Otherwise a tap selects. */
  isPlaying: boolean;
  /** A tap on an ayah, its words or its number alike. */
  onTapAyah: (ayatNumber: number) => void;
  mode: PlayerMode;
  /** Whether an ayah is shown in Memorize mode. */
  isShown: (place: AyahPlace) => boolean;
  onToggleShown: (place: AyahPlace) => void;
  memorization: Memorization;
  /** The word open in the mistake panel. */
  marking: MarkedPlace | null;
  onMemorizeTap: (tap: MemorizeTap) => void;
  /** Set while words are being chosen: a tap on another ayah moves that there. */
  choosing?: ChoosingWords;
  script: QuranScript;
  textVariant: TextVariant;
  /** Translation shown under each ayah, or null for Arabic only. */
  translation: Translation | null;
  /** Reader's text size, 1 = default. */
  textScale: number;
  /** Changes when a place is opened, e.g. a bookmark, also when it is the one shown. */
  destination: object;
}

/**
 * Every ayah of the surah, with the selected range marked. A tap anywhere on a
 * row, number included, goes to onTapAyah: it plays the ayah while audio plays
 * and otherwise selects it. Only this list scrolls.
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
  isShown,
  onToggleShown,
  memorization,
  marking,
  onMemorizeTap,
  choosing,
  script,
  textVariant,
  translation,
  textScale,
  destination,
}) => {
  const surahText = useSurahText(surahNumber, textVariant);
  const surahTranslation = useSurahTranslation(surahNumber, translation?.id ?? null);
  const listRef = useRef<HTMLOListElement | null>(null);
  const [start, end] = ayatRange;
  const memorizing = mode === "memorize";

  const showStart = useEffectEvent(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-ayat="${start}"]`);
    if (!list || !row) return;
    const offset = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += offset - 8;
  });
  const showNewStart = useEffectEvent(() => {
    // Clearing a range leaves the reader where they are, not at the top of the surah.
    if (start !== 1 || end !== numberOfAyats) showStart();
  });
  // Bring the start of the range into view when a place is opened, the text arrives or a range is chosen.
  useEffect(() => showStart(), [surahNumber, surahText, destination]);
  useEffect(() => showNewStart(), [start]);

  return (
    <ol
      ref={listRef}
      data-ayat-list
      data-choosing-words={choosing ? "" : undefined}
      className="player-list min-h-0 flex-1 overflow-y-auto"
      style={{ "--ayah-scale": textScale } as React.CSSProperties}
      aria-label="Ayat"
    >
      {Array.from({ length: numberOfAyats }, (_, index) => {
        const n = index + 1;
        const place = { surah: surahNumber, ayah: n };
        const selected = n >= start && n <= end;
        const track = selected ? tracksToPlay[n - start] : undefined;
        const isChoosing = isChoosingIn(choosing?.choice, place);
        const isSelected = selectedAyah === n || isChoosing;
        // The playing ayah stays marked beside a start tapped while listening.
        const isActive = isSelected || Boolean(track && track.trackUrl === activeTrackUrl);
        const isEdge = selected && start !== end && (n === start || n === end);
        const hidden = memorizing && !isShown(place);
        const isFrom = selected && n === start;
        const isTo = selected && n === end;
        const mark: AyahMarkState = isSelected ? "pending" : isActive ? "active" : isFrom || isTo ? "edge" : selected ? "in" : "out";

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
            inRange={selected}
            mark={mark}
            rangeEdge={[isFrom && "from", isTo && "to"].filter(Boolean).join(" ")}
            edgeLabel={isEdge ? (isFrom ? "From" : "To") : undefined}
            onPlay={() => onTapAyah(n)}
            playLabel={choosing ? `Choose words of ayah ${n}` : describeAyahTap(n, selectedAyah, isPlaying && Boolean(track))}
            memorizing={memorizing}
            hidden={hidden}
            status={memorization.statusOf(surahNumber, n)}
            mistakes={memorization.mistakesOf(surahNumber, n)}
            openWord={marking?.ayah === n ? marking.word : undefined}
            choosing={isChoosing ? choosing : undefined}
            onTapWord={
              memorizing && !choosing
                ? (word, hold) => onMemorizeTap({ ...place, word, hold })
                : undefined
            }
            onMark={(status) => memorization.mark(surahNumber, n, status)}
            onToggleReveal={() => onToggleShown(place)}
          />
        );
      })}
    </ol>
  );
};

export default AyatList;
