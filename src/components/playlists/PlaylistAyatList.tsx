import { useEffect, useMemo, useRef } from "react";
import { surahs } from "../../_main/config";
import type { TrackObject, TrackUrl } from "../../_main/types";
import AyahRow from "../controls/AyahRow";
import type { PlayerMode } from "../controls/RangeBar";
import type { Memorization } from "../hooks/useMemorization";
import { useSurahText, useSurahTranslation } from "../hooks/useSurahText";
import { PlayIcon } from "../icons/ControlIcons";
import type { MarkedPlace, MemorizeTap, MemorizeTool } from "../memorize/memorizeTaps";
import type { QuranScript, TextVariant, Translation } from "../quranText";
import { isWholeSurah, itemAyahCount, revealKey, scrollPassageIntoView, type PlaylistItem } from "./playlists";

type PlaylistAyatListProps = {
  items: PlaylistItem[];
  /** The playlist's whole queue, in order. */
  tracks: TrackObject[];
  /** Index in `tracks` where each passage starts. */
  itemStarts: number[];
  /** The passage playing (or last played). */
  currentItem: number;
  activeTrackUrl: TrackUrl;
  /** Play passage `itemIndex` from its ayah at `offset`: the passage heading. */
  onPlay: (itemIndex: number, offset: number) => void;
  /** A tap on an ayah: plays it while audio plays, otherwise marks where Play starts. */
  onTapAyah: (itemIndex: number, offset: number) => void;
  mode: PlayerMode;
  /** Shown ayahs in Memorize mode, keyed "passage:ayah". */
  revealed: Record<string, boolean>;
  onToggleReveal: (key: string) => void;
  memorization: Memorization;
  /** In Memorize mode, "mistake" makes a tap on a word mark it. */
  tool: MemorizeTool;
  /** The word open in the mistake panel. */
  marking: MarkedPlace | null;
  onMemorizeTap: (tap: MemorizeTap) => void;
  script: QuranScript;
  textVariant: TextVariant;
  translation: Translation | null;
  textScale: number;
};

type SectionProps = Omit<PlaylistAyatListProps, "items" | "tracks" | "itemStarts" | "currentItem" | "textScale"> & {
  item: PlaylistItem;
  itemIndex: number;
  itemCount: number;
  tracks: TrackObject[];
  isCurrent: boolean;
  /** Whether this passage's row carries the track's URL, for scrolling to it. */
  ownsTrack: (trackUrl: TrackUrl) => boolean;
};

/** One passage: a heading that stays in view while its ayahs scroll, then the ayahs. */
const PassageSection = ({
  item,
  itemIndex,
  itemCount,
  tracks,
  isCurrent,
  ownsTrack,
  activeTrackUrl,
  onPlay,
  onTapAyah,
  mode,
  revealed,
  onToggleReveal,
  memorization,
  tool,
  marking,
  onMemorizeTap,
  script,
  textVariant,
  translation,
}: SectionProps) => {
  const surah = surahs[item.surahNumber - 1];
  const surahText = useSurahText(item.surahNumber, textVariant);
  const surahTranslation = useSurahTranslation(item.surahNumber, translation?.id ?? null);
  const [from, to] = item.ayatRange;
  const count = itemAyahCount(item);
  const memorizing = mode === "memorize";
  const ayahs = isWholeSurah(item) ? `${count} ayahs` : from === to ? `Ayah ${from}` : `Ayahs ${from}–${to}`;

  return (
    <li data-passage={itemIndex} aria-label={`Passage ${itemIndex + 1}: ${surah.name}`}>
      <button
        type="button"
        onClick={() => onPlay(itemIndex, 0)}
        aria-label={`Play passage ${itemIndex + 1}, ${surah.name}, from the start`}
        aria-current={isCurrent ? "true" : undefined}
        className={`sticky top-0 z-10 flex w-full items-center gap-3 border-b px-3 py-2 text-left backdrop-blur ${
          isCurrent ? "border-indigo-200 bg-indigo-50/95" : "border-slate-200 bg-surface/95 hover:bg-slate-50"
        }`}
      >
        <span
          className={`grid h-8 min-w-8 shrink-0 place-items-center rounded-lg px-1 text-xs font-bold tabular-nums ${
            isCurrent ? "bg-primary text-on-primary" : "bg-slate-100 text-slate-600"
          }`}
        >
          {itemIndex + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-bold ${isCurrent ? "text-primary" : "text-slate-900"}`}>
            {surah.number}. {surah.name}
          </span>
          <span className="block truncate text-xs text-slate-500">
            {ayahs} · {surah.nameEnglish} · {itemIndex + 1} of {itemCount}
          </span>
        </span>
        <PlayIcon width={16} height={16} className={`shrink-0 ${isCurrent ? "text-primary" : "text-slate-400"}`} />
      </button>
      <ol>
        {Array.from({ length: count }, (_, offset) => {
          const n = from + offset;
          const index = n - 1;
          const track = tracks[offset];
          const isActive = isCurrent && Boolean(track && track.trackUrl === activeTrackUrl);
          const key = revealKey(itemIndex, n);
          const hidden = memorizing && !revealed[key];
          return (
            <AyahRow
              key={n}
              n={n}
              index={offset}
              arabic={surahText?.[index]}
              meaning={translation ? surahTranslation?.[index] : undefined}
              translation={translation}
              script={script}
              trackUrl={track && ownsTrack(track.trackUrl) ? track.trackUrl : undefined}
              isActive={isActive}
              inRange
              rangeEdge={[n === from && "from", n === to && "to"].filter(Boolean).join(" ")}
              onPlay={() => onTapAyah(itemIndex, offset)}
              playLabel={`Play ${surah.name} ayah ${n}`}
              memorizing={memorizing}
              hidden={hidden}
              status={memorization.statusOf(surah.number, n)}
              mistakes={memorization.mistakesOf(surah.number, n)}
              openWord={marking?.surah === surah.number && marking.ayah === n ? marking.word : undefined}
              onTapWord={
                memorizing && tool === "mistake"
                  ? (word) => onMemorizeTap({ surah: surah.number, ayah: n, revealKey: key, word })
                  : undefined
              }
              onCycleStatus={() => memorization.advance(surah.number, n)}
              onToggleReveal={() => onToggleReveal(key)}
            />
          );
        })}
      </ol>
    </li>
  );
};

/**
 * Every ayah of a playlist, passage by passage. Each passage has its own heading
 * (surah and ayahs) that stays at the top while you are in it. The text follows
 * the reader's script, tajweed, translation and size, like the surah list.
 */
export const PlaylistAyatList = ({
  items,
  tracks,
  itemStarts,
  currentItem,
  textScale,
  ...rest
}: PlaylistAyatListProps) => {
  // An ayah can be in two passages. Its URL marks one row only, so playback
  // scrolls to the copy in the passage playing (or else the first).
  const owners = useMemo(() => {
    const map = new Map<TrackUrl, number>();
    items.forEach((item, i) => {
      for (const t of tracks.slice(itemStarts[i], itemStarts[i] + itemAyahCount(item))) {
        if (!map.has(t.trackUrl)) map.set(t.trackUrl, i);
      }
    });
    const current = items[currentItem];
    if (current) {
      for (const t of tracks.slice(itemStarts[currentItem], itemStarts[currentItem] + itemAyahCount(current))) {
        map.set(t.trackUrl, currentItem);
      }
    }
    return map;
  }, [items, tracks, itemStarts, currentItem]);

  // Open on the passage playing.
  const scrolledRef = useRef(false);
  useEffect(() => {
    if (scrolledRef.current || items.length === 0) return;
    scrolledRef.current = true;
    if (currentItem > 0) scrollPassageIntoView(currentItem, false);
  }, [items.length, currentItem]);

  return (
    <ol
      data-ayat-list
      className="player-list min-h-0 flex-1 overflow-y-auto"
      style={{ "--ayah-scale": textScale } as React.CSSProperties}
      aria-label="Ayat of the playlist"
    >
      {items.map((item, i) => (
        <PassageSection
          key={`${i}-${item.surahNumber}-${item.ayatRange.join("-")}`}
          {...rest}
          item={item}
          itemIndex={i}
          itemCount={items.length}
          tracks={tracks.slice(itemStarts[i], itemStarts[i] + itemAyahCount(item))}
          isCurrent={i === currentItem}
          ownsTrack={(url) => owners.get(url) === i}
        />
      ))}
    </ol>
  );
};

export default PlaylistAyatList;
