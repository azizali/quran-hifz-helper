import { useEffect, useMemo, useRef } from "react";
import { surahs } from "../../_main/config";
import type { TrackUrl } from "../../_main/types";
import { scrollPassageIntoView } from "../ayatScroll";
import type { PlayerMode } from "../controls/RangeBar";
import { useMushafPagesOf } from "../hooks/useSurahText";
import { PlayIcon } from "../icons/ControlIcons";
import { itemAyahCount, itemLabel, type PlaylistItem } from "../playlists/playlists";
import type { PlaylistQueue, QueuePlace } from "../playlists/playlistQueue";
import { MEMORIZE_TIP, type MemorizeTap } from "../memorize/memorizeTaps";
import type { AyahPlace } from "../memorize/shownAyat";
import { MushafPage, type PageView } from "./MushafPage";
import { CHOOSE_TIP, type ChoosingWords } from "../words/wordChoice";
import { ayahKey, pageHasAyah } from "./mushafView";
import { findMushafLayout, type MushafLayout, type MushafPage as MushafPageData } from "./mushafLayouts";
import LoadingPages from "./LoadingPages";
import { useMushafFit } from "./useMushafFit";
import { useMushafTaps } from "./useMushafTaps";
import { useMushafZoom } from "./useMushafZoom";
import ZoomBadge from "./ZoomBadge";

type PlaylistMushafPagesProps = {
  layout: MushafLayout;
  /** The passages, and the tracks they play. */
  queue: PlaylistQueue;
  /** The passage playing (or last played). */
  currentItem: number;
  activeTrackUrl: TrackUrl;
  /** Play passage `itemIndex` from its ayah at `offset`: the passage heading. */
  onPlay: (itemIndex: number, offset: number) => void;
  /** A tap on an ayah: plays it while audio plays, otherwise marks where Play starts. */
  onTapAyah: (itemIndex: number, offset: number) => void;
  mode: PlayerMode;
  /** Whether an ayah is shown in Memorize mode. */
  isShown: (place: AyahPlace) => boolean;
  /** Set in Memorize mode: the marks shown on the pages. */
  memorize: PageView["memorize"];
  /** A tap on an ayah's words in Memorize mode. */
  onMemorizeTap: (tap: MemorizeTap) => void;
  /** Set while words are being chosen: a tap on another ayah moves that there. */
  choosing?: ChoosingWords;
  /** Page zoom, 1 = the page fits the screen. Pinching the pages changes it. */
  zoom: number;
  onZoomChange: (zoom: number) => void;
};

/**
 * A run of consecutive printed pages. Passages whose pages follow on, such as
 * the surahs of a juz, share a block, and a page they share is printed once.
 */
type Block = {
  pages: MushafPageData[];
  /** First and last passage in the block. */
  first: number;
  last: number;
  /** The ayat of the playlist printed in the block, by ayahKey(). */
  slots: Map<string, QueuePlace>;
};

/** Whether a line of the page belongs to the passage: one of its ayat, or its surah's banner when it starts at ayah 1. */
const pageHoldsItem = (page: MushafPageData, item: PlaylistItem) => {
  const [from, to] = item.ayatRange;
  return page.lines.some((line) => {
    if (line.surah !== item.surahNumber) return false;
    if (line.kind !== "text") return from === 1;
    return line.groups.some((g) => g.ayah >= from && g.ayah <= to);
  });
};

const buildBlocks = (items: PlaylistItem[], pagesBySurah: Map<number, MushafPageData[]>): Block[] => {
  const blocks: Block[] = [];
  items.forEach((item, i) => {
    const pages = (pagesBySurah.get(item.surahNumber) ?? []).filter((page) => pageHoldsItem(page, item));
    if (pages.length === 0) return;
    let block = blocks[blocks.length - 1];
    const lastPage = block?.pages[block.pages.length - 1]?.page;
    // Same page or the next one: the passage carries on in this block.
    if (!block || (pages[0].page !== lastPage && pages[0].page !== lastPage + 1)) {
      block = { pages: [], first: i, last: i, slots: new Map() };
      blocks.push(block);
    }
    block.last = i;
    for (const page of pages) if (page.page > (block.pages[block.pages.length - 1]?.page ?? 0)) block.pages.push(page);
    for (let offset = 0; offset < itemAyahCount(item); offset++) {
      block.slots.set(ayahKey(item.surahNumber, item.ayatRange[0] + offset), { passage: i, offset });
    }
  });
  return blocks;
};

/** "1 · Al-Mulk" for one passage, "1–37 · An-Naba to An-Nas" for several. */
const blockLabel = (block: Block, items: PlaylistItem[]) =>
  block.first === block.last
    ? `${block.first + 1} · ${itemLabel(items[block.first])}`
    : `${block.first + 1}–${block.last + 1} · ${itemLabel(items[block.first])} to ${itemLabel(items[block.last])}`;

/**
 * A playlist as the pages of a mushaf, as it reads in print. The pages of each
 * passage follow in playlist order; passages that run on from one another (the
 * surahs of a juz) read as one run of pages, and each run opens with a heading
 * that plays it. Ayat of the playlist are inked; the rest of a page is grey.
 * A tap on an ayah plays it from there (in Memorize mode: goes to onMemorizeTap).
 */
export const PlaylistMushafPages = ({
  layout,
  queue,
  currentItem,
  activeTrackUrl,
  onPlay,
  onTapAyah,
  mode,
  isShown,
  memorize,
  onMemorizeTap,
  choosing,
  zoom,
  onZoomChange,
}: PlaylistMushafPagesProps) => {
  const { items } = queue;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const { badge } = useMushafZoom(rootRef, sheetRef, zoom, onZoomChange);
  const memorizing = mode === "memorize";
  const script = findMushafLayout(layout)?.script ?? "uthmani";
  const pagesBySurah = useMushafPagesOf(
    items.map((item) => item.surahNumber),
    layout
  );
  const blocks = useMemo(() => (pagesBySurah ? buildBlocks(items, pagesBySurah) : null), [items, pagesBySurah]);

  const active = activeTrackUrl ? queue.placeOf(activeTrackUrl, currentItem) : undefined;
  const activeItem = active && items[active.passage];
  const activeAyah = activeItem && active ? activeItem.ayatRange[0] + active.offset : 0;

  // The choice alone, which stays the same object until a tap changes it.
  const choice = choosing?.choice;
  const views = useMemo(
    () =>
      (blocks ?? []).map((block): PageView => {
        const shownSurahs = new Set([...block.slots.keys()].map((k) => Number(k.split(":")[0])));
        return {
          stateOf: (surah, ayah) => {
            const slot = block.slots.get(ayahKey(surah, Math.max(ayah, 1)));
            if (ayah === 0) return slot ? "in" : "foreign";
            if (!slot) return shownSurahs.has(surah) ? "out" : "foreign";
            return memorizing && !isShown({ surah, ayah, passage: slot.passage }) ? "concealed" : "in";
          },
          script,
          memorize,
          // Only in the passage it was opened in.
          choice:
            choice && block.slots.get(ayahKey(choice.surah, choice.ayah))?.passage === choice.passage ? choice : undefined,
          trackUrlOf: (surah, ayah) => {
            const slot = block.slots.get(ayahKey(surah, ayah));
            return slot && queue.ownTrackUrlAt(slot, currentItem);
          },
          passageStartAt: (surah, ayah) => {
            const slot = block.slots.get(ayahKey(surah, ayah));
            return slot && slot.offset === 0 && slot.passage !== block.first ? slot.passage : undefined;
          },
        };
      }),
    [blocks, memorizing, memorize, choice, isShown, queue, currentItem, script]
  );

  const fits = useMushafFit(rootRef, blocks);

  // Open on the passage playing, once the pages are fitted. Each fit moves the
  // lines, so follow it until the reader scrolls for themselves.
  const touchedRef = useRef(false);
  useEffect(() => {
    if (touchedRef.current || !blocks || fits === 0) return;
    if (currentItem > 0) scrollPassageIntoView(currentItem, false);
  }, [blocks, fits, currentItem]);

  const taps = useMushafTaps({
    memorizing,
    find: (surah, ayah, el) => {
      const block = blocks?.[Number(el.closest<HTMLElement>("[data-block]")?.dataset.block)];
      const slot = block?.slots.get(ayahKey(surah, ayah));
      if (!block || !slot) return null;
      return { pages: block.pages, passage: slot.passage, select: () => onTapAyah(slot.passage, slot.offset) };
    },
    onMemorizeTap,
    choosing,
  });

  return (
    <div
      ref={rootRef}
      data-ayat-list
      data-choosing-words={choosing ? "" : undefined}
      data-script={script}
      data-layout={layout}
      data-memorizing={memorizing || undefined}
      className="player-list mushaf min-h-0 flex-1 overflow-y-auto"
      style={{ "--zoom": zoom } as React.CSSProperties}
      aria-label="Pages of the playlist"
      onPointerDownCapture={() => (touchedRef.current = true)}
      onWheel={() => (touchedRef.current = true)}
      {...taps}
    >
      {memorizing && blocks && <p className="mushaf-tip">{choosing ? CHOOSE_TIP : MEMORIZE_TIP}</p>}
      {blocks ? (
        <div ref={sheetRef} className="mushaf-sheet">
        {blocks.map((block, b) => {
          const isCurrent = currentItem >= block.first && currentItem <= block.last;
          const surah = surahs[items[block.first].surahNumber - 1];
          return (
            <div key={`${b}-${block.first}`} data-block={b} className="mushaf-block">
              <button
                type="button"
                data-passage={block.first}
                onClick={(e) => {
                  e.stopPropagation();
                  onPlay(block.first, 0);
                }}
                aria-label={`Play passage ${block.first + 1}, ${surah.name}, from the start`}
                aria-current={isCurrent ? "true" : undefined}
                className={`mushaf-block-head ${isCurrent ? "text-primary" : "text-slate-700"}`}
              >
                <span className="min-w-0 flex-1 truncate">{blockLabel(block, items)}</span>
                <PlayIcon width={14} height={14} className="shrink-0" />
              </button>
              {block.pages.map((page) => (
                <MushafPage
                  key={page.page}
                  page={page}
                  view={views[b]}
                  active={
                    active &&
                    activeItem &&
                    active.passage >= block.first &&
                    active.passage <= block.last &&
                    pageHasAyah(page, activeItem.surahNumber, activeAyah)
                      ? ayahKey(activeItem.surahNumber, activeAyah)
                      : ""
                  }
                />
              ))}
            </div>
          );
        })}
        </div>
      ) : (
        <LoadingPages />
      )}
      <ZoomBadge badge={badge} />
    </div>
  );
};

export default PlaylistMushafPages;
