import { useMemo, useRef } from "react";
import { surahs } from "../../_main/config";
import type { TrackObject, TrackUrl } from "../../_main/types";
import type { PlayerMode } from "../controls/RangeBar";
import { describeAyahTap } from "../hooks/useAyahSelection";
import { MEMORIZE_TIP, moveBetweenWords, wordAt, type MemorizeTap } from "../memorize/memorizeTaps";
import { useHold } from "../memorize/useHold";
import { getActiveAyatNumber, getTrackSurahNumber } from "../utils";
import BackToAyah from "./BackToAyah";
import { MushafPage, type PageView } from "./MushafPage";
import { ayahAt, ayahKey, findWord, pageHasAyah } from "./mushafView";
import type { AyahRef } from "./mushafFlow";
import { findMushafLayout, type MushafLayout } from "./mushafLayouts";
import { useMushafFlow } from "./useMushafFlow";
import { useMushafZoom } from "./useMushafZoom";
import ZoomBadge from "./ZoomBadge";

type MushafPagesProps = {
  layout: MushafLayout;
  /** What Play plays. The pages go on past it, into the surahs before and after. */
  surahNumber: number;
  ayatRange: [number, number];
  /** Where the reader asked to go, outside the pages. A new object is a new request. */
  destination: AyahRef;
  /** The reader scrolled on to another surah. */
  onRead: (surahNumber: number) => void;
  /** An ayah to keep in sight while marking moves on through them (see useMushafFlow). */
  lookAt: AyahRef | null;
  /** How many times the reader has cleared the chip above Play (see useMushafFlow). */
  cleared: number;
  /** Tracks of the selected range, in order. Only these can be played. */
  tracksToPlay: TrackObject[];
  /** The ayah playing; empty while nothing has played, so no ayah is marked. */
  activeTrackUrl: TrackUrl;
  /** The ayah the reader tapped: where Play starts, and the first end of a range. */
  selected: AyahRef | null;
  /** A tap on an ayah of any surah, its words or its end mark alike. */
  onTapAyah: (ayatNumber: number, surahNumber: number) => void;
  mode: PlayerMode;
  /** Shown ayahs in Memorize mode, keyed by ayahKey(). */
  revealed: Record<string, boolean>;
  /** Set in Memorize mode: the marks shown on the pages. */
  memorize: PageView["memorize"];
  /** A tap on an ayah's words in Memorize mode. */
  onMemorizeTap: (tap: MemorizeTap) => void;
  /** Page zoom, 1 = the page fits the screen. Pinching the pages changes it. */
  zoom: number;
  onZoomChange: (zoom: number) => void;
};

const NO_TRACKS = new Map<number, TrackUrl>();

/**
 * The mushaf as it is printed, open at the surah: each line holds the words it
 * holds in print and is stretched to the page's width. Memorizing from a page
 * fixes where an ayah sits on it, which a list of rows cannot give.
 *
 * The pages run on in both directions, through the surahs before and after
 * (see useMushafFlow). Reading on to another surah is told to onRead.
 *
 * A tap on an ayah, words or end mark, goes to onTapAyah: it plays while audio
 * plays, and otherwise selects. In Memorize mode a tap on the words goes to
 * onMemorizeTap (show or hide, status, mistake), so there the end mark alone
 * selects. A range is shown by ink: the rest of its surah is grey. Other surahs
 * stay in full ink, to be read on into.
 *
 * Fitting: a line's words are laid out at a fixed size and measured once; each
 * page is then scaled so a line of its measure fills the width (see .mushaf-line).
 */
export const MushafPages = ({
  layout,
  surahNumber,
  ayatRange,
  destination,
  onRead,
  lookAt,
  cleared,
  tracksToPlay,
  activeTrackUrl,
  selected,
  onTapAyah,
  mode,
  revealed,
  memorize,
  onMemorizeTap,
  zoom,
  onZoomChange,
}: MushafPagesProps) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [start, end] = ayatRange;
  const isWholeSurah = start === 1 && end === surahs[surahNumber - 1].numberOfAyats;
  const memorizing = mode === "memorize";
  const script = findMushafLayout(layout)?.script ?? "uthmani";

  const isListening = activeTrackUrl !== "";
  const trackOf = useMemo(() => {
    // Only playback looks tracks up. Without them, reading on to the next surah redraws no page.
    if (!isListening) return NO_TRACKS;
    const map = new Map<number, TrackUrl>();
    for (const track of tracksToPlay) if (track.surahNumber === surahNumber) map.set(track.ayatNumber, track.trackUrl);
    return map;
  }, [tracksToPlay, surahNumber, isListening]);

  // Read off the track, since on a phone the recitation can go on into the next surah.
  const playing = useMemo<AyahRef | null>(
    () =>
      activeTrackUrl ? { surah: getTrackSurahNumber(activeTrackUrl), ayah: getActiveAyatNumber(activeTrackUrl) } : null,
    [activeTrackUrl]
  );

  const flow = useMushafFlow({
    rootRef,
    layout,
    zoom,
    surahNumber,
    start,
    destination,
    playing,
    marked: selected,
    lookAt,
    onRead,
    cleared,
  });
  // After the flow, so a pinch has the last word on where the pages stand.
  const { badge } = useMushafZoom(rootRef, sheetRef, zoom, onZoomChange);

  // Null for a whole surah: then reading on to the next one changes no ink, and redraws no page.
  const range = useMemo(
    () => (isWholeSurah ? null : { surah: surahNumber, start, end }),
    [isWholeSurah, surahNumber, start, end]
  );
  const loadedPages = useMemo(() => flow.pages.flatMap((p) => (p.data ? [p.data] : [])), [flow.pages]);

  const view = useMemo<PageView>(
    () => ({
      stateOf: (surah, ayah) => {
        if (ayah === 0) return "in";
        // A hidden ayah stays hidden when selected; the chip above Play shows the selection.
        if (memorizing && !revealed[ayahKey(surah, ayah)]) return "concealed";
        if (surah === selected?.surah && ayah === selected.ayah) return "pending";
        return range?.surah === surah && (ayah < range.start || ayah > range.end) ? "out" : "in";
      },
      trackUrlOf: (surah, ayah) => {
        const url = trackOf.get(ayah);
        return url && getTrackSurahNumber(url) === surah ? url : undefined;
      },
      inRange: range ? (surah, ayah) => surah === range.surah && ayah >= range.start && ayah <= range.end : undefined,
      script,
      markLabel: (ayah, surah) => describeAyahTap(ayah, surah === selected?.surah ? selected.ayah : null, false),
      memorize,
    }),
    [range, memorizing, revealed, trackOf, selected, script, memorize]
  );

  const act = (target: EventTarget, hold = false) => {
    const hit = ayahAt(target);
    if (!hit) return false;
    const { surah, ayah } = hit;
    // In Memorize mode the words have their own actions, so only the end mark selects.
    const onMark = Boolean((target as HTMLElement).closest(".w.e"));
    if (memorizing && !onMark) {
      const index = wordAt(target);
      const text = index === undefined ? undefined : findWord(loadedPages, surah, ayah, index);
      onMemorizeTap({
        surah,
        ayah,
        revealKey: ayahKey(surah, ayah),
        word: index !== undefined && text ? { index, text } : undefined,
        hold,
      });
    } else if (!hold) {
      flow.readHere(surah);
      onTapAyah(ayah, surah);
    }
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
      data-flow
      data-follow={flow.isFollowing ? "on" : "off"}
      className="player-list mushaf min-h-0 flex-1 overflow-y-auto"
      style={{ "--zoom": zoom } as React.CSSProperties}
      {...(memorizing ? holding : null)}
      onClick={(e) => act(e.target)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && act(e.target)) e.preventDefault();
        else if (memorizing) moveBetweenWords(e);
      }}
    >
      {memorizing && memorize && flow.ready && (
        <div className="mushaf-float" data-at="top">
          <p className="mushaf-tip">{MEMORIZE_TIP}</p>
        </div>
      )}
      {flow.ready ? (
        <>
          <div style={{ height: flow.above }} />
          <div ref={sheetRef} className="mushaf-sheet">
            {flow.pages.map(({ page, data, height }) =>
              data ? (
                <MushafPage
                  key={page}
                  page={data}
                  view={view}
                  active={playing && pageHasAyah(data, playing.surah, playing.ayah) ? ayahKey(playing.surah, playing.ayah) : ""}
                />
              ) : (
                <div key={`blank-${page}`} className="mushaf-page-blank" style={{ height }} />
              )
            )}
          </div>
          <div style={{ height: flow.below }} />
        </>
      ) : (
        <p className="px-4 py-6 text-sm text-slate-500">Loading the pages…</p>
      )}
      {flow.awayFrom && <BackToAyah to={flow.awayFrom} isAbove={flow.homeIsAbove} onBack={flow.comeBack} />}
      <ZoomBadge badge={badge} />
    </div>
  );
};

export default MushafPages;
