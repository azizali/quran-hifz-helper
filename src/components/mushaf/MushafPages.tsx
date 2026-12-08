import { useEffect, useMemo, useRef } from "react";
import type { TrackObject, TrackUrl } from "../../_main/types";
import type { PlayerMode } from "../controls/RangeBar";
import { useMushafPages } from "../hooks/useSurahText";
import { MushafPage, type PageView } from "./MushafPage";
import { ayahAt, ayahKey, pageHasAyah, useMushafFit } from "./mushafView";
import { findMushafLayout, type MushafLayout } from "./mushafLayouts";

type MushafPagesProps = {
  layout: MushafLayout;
  surahNumber: number;
  ayatRange: [number, number];
  /** Tracks of the selected range, in order. Only these can be played. */
  tracksToPlay: TrackObject[];
  activeTrackUrl: TrackUrl;
  onPlayTrack: (track: TrackUrl) => void;
  /** An ayah outside the range was tapped; the parent confirms before leaving the range. */
  onPlayOutsideRange: (ayatNumber: number) => void;
  mode: PlayerMode;
  revealed: Record<string, boolean>;
  onToggleReveal: (ayatNumber: number) => void;
  /** Reader's text size, 1 = default. Here it sets how wide a page may grow. */
  textScale: number;
};

/**
 * The surah as it is printed: the pages of a mushaf, each line holding the
 * words it holds in print and stretched to the page's width. Memorizing from a
 * page fixes where an ayah sits on it, which a list of rows cannot give.
 *
 * A tap on an ayah plays it (in Memorize mode: shows or hides it). The range
 * is shown by ink: ayat outside it are grey. Lines of the surah before or after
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
  onPlayTrack,
  onPlayOutsideRange,
  mode,
  revealed,
  onToggleReveal,
  textScale,
}: MushafPagesProps) => {
  const pages = useMushafPages(surahNumber, layout);
  const rootRef = useRef<HTMLDivElement | null>(null);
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
        if (memorizing && !revealed[ayah]) return "concealed";
        return ayah >= start && ayah <= end ? "in" : "out";
      },
      trackUrlOf: (surah, ayah) => (surah === surahNumber ? trackOf.get(ayah) : undefined),
    }),
    [surahNumber, memorizing, revealed, start, end, trackOf]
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
    const offset = target.getBoundingClientRect().top - root.getBoundingClientRect().top;
    root.scrollTop += offset - 40;
  }, [start, surahNumber, pages, layout, fits]);

  const act = (target: EventTarget) => {
    const hit = ayahAt(target);
    if (!hit || hit.surah !== surahNumber) return false;
    const { ayah } = hit;
    if (memorizing) onToggleReveal(ayah);
    else {
      const track = trackOf.get(ayah);
      if (track) onPlayTrack(track);
      else onPlayOutsideRange(ayah);
    }
    return true;
  };

  return (
    <div
      ref={rootRef}
      data-ayat-list
      data-script={script}
      data-layout={layout}
      className="player-list mushaf min-h-0 flex-1 overflow-y-auto"
      style={{ "--ayah-scale": textScale } as React.CSSProperties}
      onClick={(e) => act(e.target)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && act(e.target)) e.preventDefault();
      }}
    >
      {memorizing && pages && (
        <p className="mushaf-tip">Tap an ayah to show it. Tap it again to hide it.</p>
      )}
      {pages ? (
        pages.map((page) => (
          <MushafPage
            key={page.page}
            page={page}
            view={view}
            active={activeAyah && pageHasAyah(page, surahNumber, activeAyah) ? ayahKey(surahNumber, activeAyah) : ""}
          />
        ))
      ) : (
        <p className="px-4 py-6 text-sm text-slate-500">Loading the pages…</p>
      )}
    </div>
  );
};

export default MushafPages;
