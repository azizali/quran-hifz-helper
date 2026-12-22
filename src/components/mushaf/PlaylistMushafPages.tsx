import { useEffect, useMemo, useRef } from "react";
import { surahs } from "../../_main/config";
import type { TrackObject, TrackUrl } from "../../_main/types";
import type { PlayerMode } from "../controls/RangeBar";
import { useMushafPagesOf } from "../hooks/useSurahText";
import { PlayIcon } from "../icons/ControlIcons";
import { itemAyahCount, itemLabel, revealKey, scrollPassageIntoView, type PlaylistItem } from "../playlists/playlists";
import { MEMORIZE_TIP, moveBetweenWords, wordAt, type MemorizeTap } from "../memorize/memorizeTaps";
import { useHold } from "../memorize/useHold";
import { MushafPage, type PageView } from "./MushafPage";
import { ayahAt, ayahKey, findWord, pageHasAyah, useMushafFit } from "./mushafView";
import { findMushafLayout, type MushafLayout, type MushafPage as MushafPageData } from "./mushafLayouts";
import { useMushafZoom } from "./useMushafZoom";
import ZoomBadge from "./ZoomBadge";

type PlaylistMushafPagesProps = {
  layout: MushafLayout;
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
  /** Set in Memorize mode: the marks shown on the pages. */
  memorize: PageView["memorize"];
  /** A tap on an ayah's words in Memorize mode. */
  onMemorizeTap: (tap: MemorizeTap) => void;
  /** Page zoom, 1 = the page fits the screen. Pinching the pages changes it. */
  zoom: number;
  onZoomChange: (zoom: number) => void;
};

/** An ayah of the playlist printed in a block: which passage it belongs to, and where in it. */
type Slot = { item: number; offset: number };

/**
 * A run of consecutive printed pages. Passages whose pages follow on, such as
 * the surahs of a juz, share a block, and a page they share is printed once.
 */
type Block = {
  pages: MushafPageData[];
  /** First and last passage in the block. */
  first: number;
  last: number;
  slots: Map<string, Slot>;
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
      block.slots.set(ayahKey(item.surahNumber, item.ayatRange[0] + offset), { item: i, offset });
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
/**
 * The ayah playing, looked for in the passage playing first: the same ayah can
 * be in two passages, and the one shown is the one meant.
 */
const findActiveAyah = (
  items: PlaylistItem[],
  tracks: TrackObject[],
  itemStarts: number[],
  currentItem: number,
  activeTrackUrl: TrackUrl
) => {
  if (!activeTrackUrl || !items[currentItem]) return null;
  const order = [currentItem, ...items.map((_, i) => i).filter((i) => i !== currentItem)];
  for (const i of order) {
    const offset = tracks
      .slice(itemStarts[i], itemStarts[i] + itemAyahCount(items[i]))
      .findIndex((t) => t.trackUrl === activeTrackUrl);
    if (offset >= 0) return { item: i, surah: items[i].surahNumber, ayah: items[i].ayatRange[0] + offset };
  }
  return null;
};

export const PlaylistMushafPages = ({
  layout,
  items,
  tracks,
  itemStarts,
  currentItem,
  activeTrackUrl,
  onPlay,
  onTapAyah,
  mode,
  revealed,
  memorize,
  onMemorizeTap,
  zoom,
  onZoomChange,
}: PlaylistMushafPagesProps) => {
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

  const active = useMemo(
    () => findActiveAyah(items, tracks, itemStarts, currentItem, activeTrackUrl),
    [items, tracks, itemStarts, currentItem, activeTrackUrl]
  );

  // Tracks of the passage playing. Playback scrolls to one copy of a repeated
  // ayah, so the other copies leave their URL off.
  const currentUrls = useMemo(() => {
    const item = items[currentItem];
    if (!item) return new Set<string>();
    return new Set(tracks.slice(itemStarts[currentItem], itemStarts[currentItem] + itemAyahCount(item)).map((t) => t.trackUrl));
  }, [items, tracks, itemStarts, currentItem]);

  const views = useMemo(
    () =>
      (blocks ?? []).map((block): PageView => {
        const shownSurahs = new Set([...block.slots.keys()].map((k) => Number(k.split(":")[0])));
        return {
          stateOf: (surah, ayah) => {
            const slot = block.slots.get(ayahKey(surah, Math.max(ayah, 1)));
            if (ayah === 0) return slot ? "in" : "foreign";
            if (!slot) return shownSurahs.has(surah) ? "out" : "foreign";
            return memorizing && !revealed[revealKey(slot.item, ayah)] ? "concealed" : "in";
          },
          script,
          memorize,
          trackUrlOf: (surah, ayah) => {
            const slot = block.slots.get(ayahKey(surah, ayah));
            if (!slot) return undefined;
            const url = tracks[itemStarts[slot.item] + slot.offset]?.trackUrl;
            return url && (slot.item === currentItem || !currentUrls.has(url)) ? url : undefined;
          },
          passageStartAt: (surah, ayah) => {
            const slot = block.slots.get(ayahKey(surah, ayah));
            return slot && slot.offset === 0 && slot.item !== block.first ? slot.item : undefined;
          },
        };
      }),
    [blocks, memorizing, memorize, revealed, tracks, itemStarts, currentItem, currentUrls, script]
  );

  const fits = useMushafFit(rootRef, blocks);

  // Open on the passage playing, once the pages are fitted. Each fit moves the
  // lines, so follow it until the reader scrolls for themselves.
  const touchedRef = useRef(false);
  useEffect(() => {
    if (touchedRef.current || !blocks || fits === 0) return;
    if (currentItem > 0) scrollPassageIntoView(currentItem, false);
  }, [blocks, fits, currentItem]);

  const act = (target: EventTarget, hold = false) => {
    const hit = ayahAt(target);
    const blockEl = hit?.el.closest<HTMLElement>("[data-block]");
    if (!hit || !blocks || !blockEl) return false;
    const { surah, ayah } = hit;
    const block = blocks[Number(blockEl.dataset.block)];
    const slot = block?.slots.get(ayahKey(surah, ayah));
    if (!slot) return false;
    // In Memorize mode the words have their own actions, so only the end mark selects.
    const onMark = Boolean((target as HTMLElement).closest(".w.e"));
    if (memorizing && !onMark) {
      const index = wordAt(target);
      const text = index === undefined ? undefined : findWord(block.pages, surah, ayah, index);
      onMemorizeTap({
        surah,
        ayah,
        revealKey: revealKey(slot.item, ayah),
        word: index !== undefined && text ? { index, text } : undefined,
        hold,
      });
    } else if (!hold) onTapAyah(slot.item, slot.offset);
    return true;
  };
  // Holding a word in Memorize mode opens it, to narrow its mark to a letter or a haraka.
  const holding = useHold((target) => act(target, true));

  return (
    <div
      ref={rootRef}
      data-ayat-list
      data-script={script}
      data-layout={layout}
      data-memorizing={memorizing || undefined}
      className="player-list mushaf min-h-0 flex-1 overflow-y-auto"
      style={{ "--zoom": zoom } as React.CSSProperties}
      aria-label="Pages of the playlist"
      {...(memorizing ? { ...holding, onPointerDown: undefined } : null)}
      onPointerDown={(e) => {
        touchedRef.current = true;
        if (memorizing) holding.onPointerDown(e);
      }}
      onWheel={() => (touchedRef.current = true)}
      onClick={(e) => act(e.target)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && act(e.target)) e.preventDefault();
        else if (memorizing) moveBetweenWords(e);
      }}
    >
      {memorizing && blocks && <p className="mushaf-tip">{MEMORIZE_TIP}</p>}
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
                    active && active.item >= block.first && active.item <= block.last && pageHasAyah(page, active.surah, active.ayah)
                      ? ayahKey(active.surah, active.ayah)
                      : ""
                  }
                />
              ))}
            </div>
          );
        })}
        </div>
      ) : (
        <p className="px-4 py-6 text-sm text-slate-500">Loading the pages…</p>
      )}
      <ZoomBadge badge={badge} />
    </div>
  );
};

export default PlaylistMushafPages;
