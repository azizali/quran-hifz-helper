import { useEffect, useRef } from "react";
import { surahs } from "../../_main/config";
import type { TrackUrl } from "../../_main/types";
import { scrollPassageIntoView } from "../ayatScroll";
import AyahRow from "../controls/AyahRow";
import type { PlayerMode } from "../controls/RangeBar";
import type { Memorization } from "../hooks/useMemorization";
import { useSurahText, useSurahTranslation } from "../hooks/useSurahText";
import { PlayIcon } from "../icons/ControlIcons";
import type { MarkedPlace, MemorizeTap } from "../memorize/memorizeTaps";
import type { AyahPlace } from "../memorize/shownAyat";
import type { QuranScript, TextVariant, Translation } from "../quranText";
import { isChoosingIn, type ChoosingWords } from "../words/wordChoice";
import { isWholeSurah, itemAyahCount, type PlaylistItem } from "./playlists";
import type { PlaylistQueue } from "./playlistQueue";

type PlaylistAyatListProps = {
  /** The passages, and the tracks they play. */
  queue: PlaylistQueue;
  /** The passage playing (or last played). */
  currentItem: number;
  activeTrackUrl: TrackUrl;
  /** Play passage `itemIndex` from its ayah at `offset`: the passage heading. */
  onPlay: (itemIndex: number, offset: number) => void;
  /** A tap on an ayah: plays it while audio plays, otherwise marks where Play starts. */
  onTapAyah: (itemIndex: number, offset: number) => void;
  /** Audio is playing: a tap moves playback. Otherwise it marks where Play starts. */
  isPlaying: boolean;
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
  translation: Translation | null;
  textScale: number;
};

type SectionProps = Omit<PlaylistAyatListProps, "textScale"> & {
  item: PlaylistItem;
  itemIndex: number;
};

/** One passage: a heading that stays in view while its ayahs scroll, then the ayahs. */
const PassageSection = ({
  item,
  itemIndex,
  queue,
  currentItem,
  activeTrackUrl,
  onPlay,
  onTapAyah,
  isPlaying,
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
}: SectionProps) => {
  const surah = surahs[item.surahNumber - 1];
  const surahText = useSurahText(item.surahNumber, textVariant);
  const surahTranslation = useSurahTranslation(item.surahNumber, translation?.id ?? null);
  const [from, to] = item.ayatRange;
  const count = itemAyahCount(item);
  const isCurrent = itemIndex === currentItem;
  const active = activeTrackUrl ? queue.placeOf(activeTrackUrl, currentItem) : undefined;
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
            {ayahs} · {surah.nameEnglish} · {itemIndex + 1} of {queue.items.length}
          </span>
        </span>
        <PlayIcon width={16} height={16} className={`shrink-0 ${isCurrent ? "text-primary" : "text-slate-400"}`} />
      </button>
      <ol>
        {Array.from({ length: count }, (_, offset) => {
          const n = from + offset;
          const index = n - 1;
          const place = { surah: surah.number, ayah: n, passage: itemIndex };
          const isChoosing = isChoosingIn(choosing?.choice, place);
          const isActive = isChoosing || (active?.passage === itemIndex && active.offset === offset);
          const hidden = memorizing && !isShown(place);
          return (
            <AyahRow
              key={n}
              n={n}
              index={offset}
              arabic={surahText?.[index]}
              meaning={translation ? surahTranslation?.[index] : undefined}
              translation={translation}
              script={script}
              trackUrl={queue.ownTrackUrlAt({ passage: itemIndex, offset }, currentItem)}
              isActive={isActive}
              inRange
              rangeEdge={[n === from && "from", n === to && "to"].filter(Boolean).join(" ")}
              onPlay={() => onTapAyah(itemIndex, offset)}
              playLabel={`${choosing ? "Choose words of" : isPlaying ? "Play" : "Start from"} ${surah.name} ayah ${n}`}
              memorizing={memorizing}
              hidden={hidden}
              status={memorization.statusOf(surah.number, n)}
              mistakes={memorization.mistakesOf(surah.number, n)}
              openWord={marking?.surah === surah.number && marking.ayah === n ? marking.word : undefined}
              choosing={isChoosing ? choosing : undefined}
              onTapWord={
                memorizing && !choosing
                  ? (word, hold) => onMemorizeTap({ ...place, word, hold })
                  : undefined
              }
              onMark={(status) => memorization.mark(surah.number, n, status)}
              onToggleReveal={() => onToggleShown(place)}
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
  textScale,
  ...rest
}: PlaylistAyatListProps) => {
  const { queue, currentItem } = rest;
  const { items } = queue;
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
      data-choosing-words={rest.choosing ? "" : undefined}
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
        />
      ))}
    </ol>
  );
};

export default PlaylistAyatList;
