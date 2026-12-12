import { useEffect, useMemo, useRef } from "react";
import type { TrackObject, TrackUrl } from "../../_main/types";
import type { PlayerMode } from "../controls/RangeBar";
import RangePickBar from "../controls/RangePickBar";
import { useRangeTipSeen } from "../hooks/useRangeTipSeen";
import { useMushafPages } from "../hooks/useSurahText";
import { MushafPage, type PageView } from "./MushafPage";
import { ayahAt, ayahKey, pageHasAyah, useMushafFit } from "./mushafView";
import { findMushafLayout, type MushafLayout } from "./mushafLayouts";
import { useMushafZoom } from "./useMushafZoom";
import ZoomBadge from "./ZoomBadge";

type MushafPagesProps = {
  layout: MushafLayout;
  surahNumber: number;
  ayatRange: [number, number];
  /** Tracks of the selected range, in order. Only these can be played. */
  tracksToPlay: TrackObject[];
  /** The ayah playing; empty while nothing has played, so no ayah is marked. */
  activeTrackUrl: TrackUrl;
  /** The ayah the reader tapped to play from; marked in place of the one playing. */
  selectedAyah: number | null;
  /** A tap on an ayah outside a range pick. `track` is missing outside the range. */
  onTapAyah: (ayatNumber: number, track: TrackUrl | undefined) => void;
  mode: PlayerMode;
  revealed: Record<string, boolean>;
  onToggleReveal: (ayatNumber: number) => void;
  /** First ayah tapped while choosing a range; waiting for the last. */
  pendingStart: number | null;
  onPickNumber: (ayatNumber: number) => void;
  onCancelPick: () => void;
  /** Page zoom, 1 = the page fits the screen. Pinching the pages changes it. */
  zoom: number;
  onZoomChange: (zoom: number) => void;
};

/**
 * The surah as it is printed: the pages of a mushaf, each line holding the
 * words it holds in print and stretched to the page's width. Memorizing from a
 * page fixes where an ayah sits on it, which a list of rows cannot give.
 *
 * A tap on an ayah goes to onTapAyah: it plays while audio plays, and
 * otherwise only marks where Play starts (in Memorize mode: shows or hides it). A tap on its
 * end mark starts a new range, as the number does in the ayah by ayah layout;
 * while a range is picked, a tap anywhere on an ayah ends it. The range is
 * shown by ink: ayat outside it are grey. Lines of the surah before or after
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
  onToggleReveal,
  pendingStart,
  onPickNumber,
  onCancelPick,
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
  const picking = pendingStart !== null;
  const [, setRangeTipSeen] = useRangeTipSeen();
  const pick = (n: number) => {
    setRangeTipSeen(true);
    onPickNumber(n);
  };

  const trackOf = useMemo(() => {
    const map = new Map<number, TrackUrl>();
    for (const track of tracksToPlay) if (track.surahNumber === surahNumber) map.set(track.ayatNumber, track.trackUrl);
    return map;
  }, [tracksToPlay, surahNumber]);

  const activeAyah = useMemo(() => {
    if (selectedAyah !== null) return selectedAyah;
    for (const [ayah, url] of trackOf) if (url === activeTrackUrl) return ayah;
    return 0;
  }, [trackOf, activeTrackUrl, selectedAyah]);

  const view = useMemo<PageView>(
    () => ({
      stateOf: (surah, ayah) => {
        if (surah !== surahNumber) return "foreign";
        if (ayah === 0) return "in";
        if (ayah === pendingStart) return "pending";
        if (memorizing && !revealed[ayah]) return "concealed";
        // While picking, the old range steps aside: every ayah is a target for the end.
        if (picking) return "in";
        return ayah >= start && ayah <= end ? "in" : "out";
      },
      trackUrlOf: (surah, ayah) => (surah === surahNumber ? trackOf.get(ayah) : undefined),
      script,
      markLabel: (ayah) => (picking ? `End the range at ayah ${ayah}` : `Start a new range at ayah ${ayah}`),
    }),
    [surahNumber, memorizing, revealed, start, end, trackOf, pendingStart, picking, script]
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
    // Keep the ayah clear of the pick bar when it is pinned at the top.
    const pinned = root.querySelector<HTMLElement>(":scope > .sticky")?.offsetHeight ?? 0;
    root.scrollTop += offset - (nearTop ? 12 : 40) - pinned;
  }, [start, surahNumber, pages, layout, fits]);

  const act = (target: EventTarget) => {
    const hit = ayahAt(target);
    if (!hit || hit.surah !== surahNumber) return false;
    const { ayah } = hit;
    // The end mark is the ayah's number: it picks a range. While picking, any tap ends it.
    const onMark = Boolean((target as HTMLElement).closest(".w.e"));
    if (onMark || picking) pick(ayah);
    else if (memorizing) onToggleReveal(ayah);
    else onTapAyah(ayah, trackOf.get(ayah));
    return true;
  };

  return (
    <div
      ref={rootRef}
      data-ayat-list
      data-script={script}
      data-layout={layout}
      data-picking={picking || undefined}
      className="player-list mushaf min-h-0 flex-1 overflow-y-auto"
      style={{ "--zoom": zoom } as React.CSSProperties}
      onClick={(e) => act(e.target)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && act(e.target)) e.preventDefault();
      }}
    >
      {pages && (
        <RangePickBar as="div" pendingStart={pendingStart} onCancel={onCancelPick} className="-mx-2 -mt-2 mb-2" />
      )}
      {memorizing && pages && !picking && (
        <p className="mushaf-tip">Tap an ayah to show it. Tap it again to hide it.</p>
      )}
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
      <ZoomBadge zoom={badge} anchorRef={rootRef} />
    </div>
  );
};

export default MushafPages;
