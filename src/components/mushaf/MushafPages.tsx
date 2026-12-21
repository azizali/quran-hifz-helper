import { useEffect, useMemo, useRef } from "react";
import type { TrackObject, TrackUrl } from "../../_main/types";
import type { PlayerMode } from "../controls/RangeBar";
import { useMushafPages } from "../hooks/useSurahText";
import { MEMORIZE_TIPS, moveBetweenWords, wordAt, type MemorizeTap } from "../memorize/memorizeTaps";
import { MushafPage, type PageView } from "./MushafPage";
import { ayahAt, ayahKey, findWord, pageHasAyah, useMushafFit } from "./mushafView";
import { findMushafLayout, type MushafLayout } from "./mushafLayouts";
import { useMushafZoom } from "./useMushafZoom";
import ZoomBadge from "./ZoomBadge";
import { describeAyahTap } from "../hooks/useAyahSelection";

type MushafPagesProps = {
  layout: MushafLayout;
  surahNumber: number;
  ayatRange: [number, number];
  /** Tracks of the selected range, in order. Only these can be played. */
  tracksToPlay: TrackObject[];
  /** The ayah playing; empty while nothing has played, so no ayah is marked. */
  activeTrackUrl: TrackUrl;
  /** The ayah the reader tapped: where Play starts, and the first end of a range. */
  selectedAyah: number | null;
  /** A tap on an ayah, its words or its end mark alike. */
  onTapAyah: (ayatNumber: number) => void;
  mode: PlayerMode;
  revealed: Record<string, boolean>;
  /** Set in Memorize mode: the marks shown on the pages. */
  memorize: PageView["memorize"];
  /** A tap on an ayah's words in Memorize mode. */
  onMemorizeTap: (tap: MemorizeTap) => void;
  /** Page zoom, 1 = the page fits the screen. Pinching the pages changes it. */
  zoom: number;
  onZoomChange: (zoom: number) => void;
};

/**
 * The surah as it is printed: the pages of a mushaf, each line holding the
 * words it holds in print and stretched to the page's width. Memorizing from a
 * page fixes where an ayah sits on it, which a list of rows cannot give.
 *
 * A tap on an ayah, words or end mark, goes to onTapAyah: it plays while audio
 * plays, and otherwise selects. In Memorize mode a tap on the words goes to
 * onMemorizeTap (show or hide, status, mistake), so there the end mark alone
 * selects. The range is shown by ink:
 * ayat outside it are grey. Lines of the surah before or after
 * that share a page are printed too, faded.
 *
 * Fitting: a line's words are laid out at a fixed size and measured once; each
 * page is then scaled so its widest line exactly fills the width (see .mushaf-line).
 */
export const MushafPages = ({
  layout,
  surahNumber,
  ayatRange,
  tracksToPlay,
  activeTrackUrl,
  selectedAyah,
  onTapAyah,
  mode,
  revealed,
  memorize,
  onMemorizeTap,
  zoom,
  onZoomChange,
}: MushafPagesProps) => {
  const pages = useMushafPages(surahNumber, layout);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const { badge } = useMushafZoom(rootRef, sheetRef, zoom, onZoomChange);
  const [start, end] = ayatRange;
  const memorizing = mode === "memorize";
  const script = findMushafLayout(layout)?.script ?? "uthmani";

  const trackOf = useMemo(() => {
    const map = new Map<number, TrackUrl>();
    for (const track of tracksToPlay) if (track.surahNumber === surahNumber) map.set(track.ayatNumber, track.trackUrl);
    return map;
  }, [tracksToPlay, surahNumber]);

  const activeAyah = useMemo(() => {
    for (const [ayah, url] of trackOf) if (url === activeTrackUrl) return ayah;
    return 0;
  }, [trackOf, activeTrackUrl]);

  const view = useMemo<PageView>(
    () => ({
      stateOf: (surah, ayah) => {
        if (surah !== surahNumber) return "foreign";
        if (ayah === 0) return "in";
        // A hidden ayah stays hidden when selected; the chip above Play shows the selection.
        if (memorizing && !revealed[ayah]) return "concealed";
        if (ayah === selectedAyah) return "pending";
        return ayah >= start && ayah <= end ? "in" : "out";
      },
      trackUrlOf: (surah, ayah) => (surah === surahNumber ? trackOf.get(ayah) : undefined),
      script,
      markLabel: (ayah) => describeAyahTap(ayah, selectedAyah, false),
      memorize,
    }),
    [surahNumber, memorizing, revealed, start, end, trackOf, selectedAyah, script, memorize]
  );

  // Counts the fits: a fit changes every line's height, so the scroll position is set again after it.
  const fits = useMushafFit(rootRef, pages);

  // Bring the start of the range into view when it changes or the pages arrive.
  // From ayah 1 that is the surah's banner, which may sit part-way down a page.
  useEffect(() => {
    const root = rootRef.current;
    const target =
      (start === 1 && root?.querySelector<HTMLElement>(`.mushaf-name[data-surah="${surahNumber}"]`)) ||
      root?.querySelector<HTMLElement>(`[data-ayah-start="${start}"]`);
    if (!root || !target) return;
    // A banner near the top of its page shows the whole page, margin and all.
    const page = target.classList.contains("mushaf-name") ? target.closest<HTMLElement>(".mushaf-page") : null;
    const nearTop =
      page && target.getBoundingClientRect().top - page.getBoundingClientRect().top < root.clientHeight * 0.4;
    // On the first page, start at the very top so the tip above it shows too.
    if (nearTop && page === root.querySelector(".mushaf-page")) {
      root.scrollTop = 0;
      return;
    }
    const anchor = nearTop ? page : target;
    const offset = anchor.getBoundingClientRect().top - root.getBoundingClientRect().top;
    root.scrollTop += offset - (nearTop ? 12 : 40);
  }, [start, surahNumber, pages, layout, fits]);

  const act = (target: EventTarget) => {
    const hit = ayahAt(target);
    if (!hit || hit.surah !== surahNumber) return false;
    const { ayah } = hit;
    // In Memorize mode the words have their own actions, so only the end mark selects.
    const onMark = Boolean((target as HTMLElement).closest(".w.e"));
    if (memorizing && !onMark) {
      const index = wordAt(target);
      const text = index === undefined ? undefined : findWord(pages ?? [], surahNumber, ayah, index);
      onMemorizeTap({
        surah: surahNumber,
        ayah,
        revealKey: String(ayah),
        word: index !== undefined && text ? { index, text } : undefined,
      });
    } else onTapAyah(ayah);
    return true;
  };

  return (
    <div
      ref={rootRef}
      data-ayat-list
      data-script={script}
      data-layout={layout}
      className="player-list mushaf min-h-0 flex-1 overflow-y-auto"
      style={{ "--zoom": zoom } as React.CSSProperties}
      onClick={(e) => act(e.target)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && act(e.target)) e.preventDefault();
        else if (memorize?.tool === "mistake") moveBetweenWords(e);
      }}
    >
      {memorize && pages && <p className="mushaf-tip">{MEMORIZE_TIPS[memorize.tool]}</p>}
      {pages ? (
        <div ref={sheetRef} className="mushaf-sheet">
          {pages.map((page) => (
            <MushafPage
              key={page.page}
              page={page}
              view={view}
              active={activeAyah && pageHasAyah(page, surahNumber, activeAyah) ? ayahKey(surahNumber, activeAyah) : ""}
            />
          ))}
        </div>
      ) : (
        <p className="px-4 py-6 text-sm text-slate-500">Loading the pages…</p>
      )}
      <ZoomBadge badge={badge} />
    </div>
  );
};

export default MushafPages;
