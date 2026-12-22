import { App } from "@capacitor/app";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useLocalStorage } from "usehooks-ts";
import { surahs } from "../_main/config";
import { isNativePlatform } from "../_main/platform";
import AyatList from "./controls/AyatList";
import MushafPages from "./mushaf/MushafPages";
import type { AyahRef } from "./mushaf/mushafFlow";
import { hasRevealed, withSurahRevealed } from "./mushaf/revealedAyahs";
import { findMushafLayout, type PageLayout } from "./mushaf/mushafLayouts";
import ControlsRail from "./controls/ControlsRail";
import { describeProgress, describeRepeat } from "./hooks/quranPlayer/repeatSettings";
import { FocusIcon, TextStyleIcon } from "./icons/ControlIcons";
import TextSettingsSheet from "./controls/TextSettingsSheet";
import { defaultTranslationId, findTranslation, textVariantFor, type QuranScript } from "./quranText";
import { scrollTrackIntoView } from "./utils";
import type { TrackUrl } from "../_main/types";
import PlaylistBar from "./playlists/PlaylistBar";
import PlaylistsSheet from "./playlists/PlaylistsSheet";
import PlaylistAyatList from "./playlists/PlaylistAyatList";
import PlaylistMushafPages from "./mushaf/PlaylistMushafPages";
import {
  itemLabel,
  itemStartIndexes,
  passageHolding,
  playbackKey,
  playlistsForToday,
  revealKey,
  scrollPassageIntoView,
  validItems,
  type Playlist,
  type PlaylistItem,
} from "./playlists/playlists";
import { usePlaylists } from "./playlists/usePlaylists";
import { RECOMMENDED_PLAYLISTS } from "./playlists/recommendedPlaylists";
import PlaylistIcon from "./icons/PlaylistIcon";
import BookmarksSheet from "./controls/BookmarksSheet";
import SourceSwitch from "./controls/SourceSwitch";
import PlaybackBar from "./controls/PlaybackBar";
import OfflineStatus from "./controls/OfflineStatus";
import { buttonFieldClass, buttonLabelClass } from "./controls/selectStyles";
import PlayerActionBar from "./controls/PlayerActionBar";
import { ReciterButton, ReciterSheet } from "./controls/QariSelector";
import RangeBar, { type PlayerMode } from "./controls/RangeBar";
import { RepeatSheet } from "./controls/RepeatControl";
import { SpeedSheet } from "./controls/PlaybackSpeedControl";
import SurahSelector from "./controls/SurahSelector";
import useQuranPlayer from "./hooks/useQuranPlayer";
import { useMemorization, type MemorizationStatus } from "./hooks/useMemorization";
import ClearedToast from "./memorize/ClearedToast";
import MarkBar from "./memorize/MarkBar";
import { nextInMushaf, nextInPlaylist } from "./memorize/nextAyah";
import MistakePanel from "./memorize/MistakePanel";
import type { FocusedAyah, MarkedPlace, MemorizeTap } from "./memorize/memorizeTaps";
import { useAppearance } from "./hooks/useAppearance";
import { useAyahSelection } from "./hooks/useAyahSelection";
import { useSurahVisit } from "./hooks/useSurahVisit";
import ChevronDownIcon from "./icons/ChevronDownIcon";
import { closeTopSheet } from "./ui/openSheets";

/**
 * Layout, top to bottom, in the order it is used:
 * 1. Surah or Playlist, with Text and Focus; then the surah with the offline button.
 * 2. The range: From and To, Save, and Read / Memorize.
 * 3. The ayat, ayah by ayah or as mushaf pages. Only this list scrolls.
 * 4. Playback, always in reach, with the reciter. The progress bar joins it
 *    only once playback has started, so a reader gets the room.
 *
 * Reading and listening: nothing about audio happens until Play. A tap on an
 * ayah (its words or its number, the same) changes the audio only while it
 * plays. Otherwise it selects: the first tap marks where Play starts, a second
 * makes a range, a tap on the marked ayah clears it. A chip above Play says
 * what is selected, and its × undoes it.
 */
const QuranApp = () => {
  const {
    isPlaying,
    activeTrackUrl,
    activeAyatNumber,
    qariKey,
    setQariKey,
    surah,
    surahNumber,
    setSurahNumber,
    ayatRange,
    setAyatRange,
    loadSelection,
    playlist,
    playPlaylist,
    updateActivePlaylist,
    bookmarks,
    addCurrentSelectionToBookmarks,
    removeBookmark,
    reorderBookmarks,
    repeat,
    repeatCounters,
    setEach,
    setWhole,
    tracksToPlay,
    audioPlayerRef,
    preloadProgress,
    isLoading,
    hasStarted,
    buildError,
    retryAudioBuild,
    playbackRate,
    changePlaybackRate,
    onIncreasePlaybackRate,
    onDecreasePlaybackRate,
    canIncreasePlaybackRate,
    canDecreasePlaybackRate,
    handlePlay,
    handlePause,
    handleReset,
    handleAyatClick,
    cancelLoading,
    subscribeToPosition,
    seekTo,
  } = useQuranPlayer();

  const [storedMode, setMode] = useLocalStorage<PlayerMode>("playerMode", "read");
  // Read was called Listen before; anything but Memorize is Read.
  const mode: PlayerMode = storedMode === "memorize" ? "memorize" : "read";
  const { appearance, setAppearance, mushafPalette, setMushafPalette } = useAppearance();
  // The controls can be hidden for more reading room: in landscape they slide
  // away to an icon rail, in portrait they fold into a one-line bar.
  const [controlsHidden, setControlsHidden] = useLocalStorage<boolean>("controlsHidden", false);
  const [quranScript, setQuranScript] = useLocalStorage<QuranScript>("quranScript", "naskh");
  const [tajweed, setTajweed] = useLocalStorage<boolean>("tajweedColours", false);
  // "list" is one ayah per row; the others print the surah as that mushaf's pages.
  const [pageLayout, setPageLayout] = useLocalStorage<PageLayout>("pageLayout", "list");
  const mushafLayout = findMushafLayout(pageLayout);
  const [showTextSettings, setShowTextSettings] = useState(false);
  const [textScale, setTextScale] = useLocalStorage<number>("ayahTextScale", 1);
  // Mushaf pages keep their printed lines, so they zoom instead (pinch, or Page size in the Text sheet).
  const [mushafZoom, setMushafZoom] = useLocalStorage<number>("mushafZoom", 1);
  // On from the first launch, so the feature is seen. Null = Arabic only, once
  // the reader turns it off. An id no longer bundled falls back to none.
  const [translationId, setTranslationId] = useLocalStorage<number | null>("translationId", defaultTranslationId);
  const translation = findTranslation(translationId);

  // Hiding or showing the drawer changes the list's width, so the text reflows and
  // the scroll offset no longer matches. Bring the current ayah back once the slide ends.
  const scrollToPlaying = useEffectEvent(() => {
    if (activeTrackUrl) scrollTrackIntoView(activeTrackUrl);
  });
  useEffect(() => {
    const timer = window.setTimeout(scrollToPlaying, 280);
    return () => window.clearTimeout(timer);
  }, [controlsHidden]);
  const { playlists, savePlaylist, deletePlaylist } = usePlaylists();
  const [showPlaylists, setShowPlaylists] = useState(false);
  const todayCount = playlistsForToday([...playlists, ...RECOMMENDED_PLAYLISTS]).length;
  // Opens the panel on the playing playlist's passages rather than the list.
  const [playlistsPanelFor, setPlaylistsPanelFor] = useState<string | null>(null);

  // ─── What the list shows ───
  // Normally the selected surah and range. While a playlist plays, the passage
  // that is playing: the list follows the queue from one passage to the next.
  const playlistItems = useMemo(() => (playlist ? validItems(playlist.items) : []), [playlist]);
  const itemStarts = useMemo(() => (playlist ? itemStartIndexes(playlist) : []), [playlist]);
  const [viewItemIndex, setViewItemIndex] = useState(0);
  // The list follows the queue to the passage that holds the ayah playing,
  // checked during render whenever the ayah or the passages change.
  const [followed, setFollowed] = useState({ activeTrackUrl, tracksToPlay });
  if (followed.activeTrackUrl !== activeTrackUrl || followed.tracksToPlay !== tracksToPlay) {
    setFollowed({ activeTrackUrl, tracksToPlay });
    if (playlist && activeTrackUrl) {
      setViewItemIndex((shown) => passageHolding(shown, playlistItems, itemStarts, tracksToPlay, activeTrackUrl));
    }
  }

  const viewItem: PlaylistItem | undefined = playlist ? playlistItems[viewItemIndex] : undefined;
  const viewSurahNumber = viewItem?.surahNumber ?? surahNumber;
  const viewRange: [number, number] = viewItem?.ayatRange ?? ayatRange;

  /** Plays a passage of the playing playlist from its first ayah, or from one of its ayahs. */
  const playPlaylistItem = (itemIndex: number, ayatOffset = 0) => {
    if (!playlist || itemIndex < 0 || itemIndex >= playlistItems.length) return;
    setViewItemIndex(itemIndex);
    playPlaylist(playlist, itemStarts[itemIndex] + ayatOffset);
  };

  // Previous / next passage: the list moves to the passage's heading.
  const stepToPlaylistItem = (itemIndex: number) => {
    playPlaylistItem(itemIndex);
    window.setTimeout(() => scrollPassageIntoView(itemIndex), 0);
  };

  const startPlaylist = (next: Playlist, startIndex: number) => {
    const starts = itemStartIndexes(next);
    let item = 0;
    while (item + 1 < starts.length && starts[item + 1] <= startIndex) item++;
    setViewItemIndex(item);
    playPlaylist(next, startIndex);
    setShowPlaylists(false);
    window.setTimeout(() => scrollPassageIntoView(item, false), 0);
  };

  // Leaving keeps the passage on screen as the selection, so nothing jumps.
  const leavePlaylist = () => {
    loadSelection({ surahNumber: viewSurahNumber, ayatRange: viewRange });
  };

  // Shown ayahs in Memorize mode: keyed by ayah number, or "passage:ayah" in a playlist.
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const marks = useMemorization();
  // The word open in the mistake panel, and the ayah last tapped, which the mark bar speaks for.
  const [marking, setMarking] = useState<MarkedPlace | null>(null);
  const [focus, setFocus] = useState<FocusedAyah | null>(null);
  // Asks the surah pages to keep the ayah marking has moved on to in sight.
  const [lookAt, setLookAt] = useState<AyahRef | null>(null);

  // Opening a surah, as opposed to reading on into it on the mushaf pages.
  const visit = useSurahVisit(surahNumber, ayatRange[0]);

  // A newly opened surah, playlist or mode hides everything again, during render.
  const listKey = `${playlist ? `playlist:${playbackKey(playlist)}` : `surah:${visit.id}`}:${mode}`;
  const [revealedFor, setRevealedFor] = useState(listKey);
  if (revealedFor !== listKey) {
    setRevealedFor(listKey);
    setRevealed({});
  }
  // So does the mistake panel close, and with another layout or script.
  const markingKey = `${listKey}:${pageLayout}:${quranScript}`;
  const [markingFor, setMarkingFor] = useState(markingKey);
  if (markingFor !== markingKey) {
    setMarkingFor(markingKey);
    setMarking(null);
    setFocus(null);
  }
  const toggleReveal = (key: string | number) => setRevealed((current) => ({ ...current, [key]: !current[key] }));

  /**
   * A tap on an ayah's words in Memorize mode: a hidden ayah is shown; on a shown one, a word is
   * marked wrong, or put right when it was marked. A hold opens the word to narrow to a letter or haraka.
   */
  const onMemorizeTap = ({ surah, ayah, revealKey: key, word, hold }: MemorizeTap) => {
    setFocus({ surah, ayah, revealKey: key });
    if (!revealed[key]) return toggleReveal(key);
    if (!word) return;
    const marked = marks.mistakesOf(surah, ayah)?.[word.index];
    if (hold) {
      if (!marked) marks.setMistake(surah, ayah, word.index, "word");
      return setMarking({ surah, ayah, word: word.index, text: word.text });
    }
    marks.setMistake(surah, ayah, word.index, marked ? null : "word");
    setMarking(null);
  };
  const { statusOf, mistakesOf } = marks;

  // The mark bar is for the ayah last tapped, else the first one being read.
  const here = useMemo<FocusedAyah | null>(() => {
    if (focus) return focus;
    const first = playlist ? playlistItems[0] : { surahNumber, ayatRange };
    if (!first) return null;
    const [surah, ayah] = [first.surahNumber, first.ayatRange[0]];
    return { surah, ayah, revealKey: `${playlist ? 0 : surah}:${ayah}` };
  }, [focus, playlist, playlistItems, surahNumber, ayatRange]);
  const pageMarks = useMemo(
    () => (mode === "memorize" ? { statusOf, mistakesOf, marking, focus: here } : undefined),
    [mode, statusOf, mistakesOf, marking, here]
  );

  /** Marks the ayah the bar is on, shown or not, and moves the bar on to the next. */
  const markAndAdvance = (status: MemorizationStatus) => {
    if (!here) return;
    marks.mark(here.surah, here.ayah, status);
    const next = playlist ? nextInPlaylist(here, playlistItems) : nextInMushaf(here);
    if (!next) return;
    setFocus(next);
    if (playlist) followFocus.current = true;
    else setLookAt({ surah: next.surah, ayah: next.ayah });
  };
  // In a playlist, after moving on, bring the new ayah into view if it is near or past the edge of the pages.
  const followFocus = useRef(false);
  useEffect(() => {
    if (!followFocus.current || !focus) return;
    followFocus.current = false;
    const list = document.querySelector<HTMLElement>("[data-ayat-list]");
    // An ayah has no box of its own (its parts are laid out in the lines), so its first word is the target.
    const word = list?.querySelector<HTMLElement>(`.mushaf-ayah[data-surah="${focus.surah}"][data-ayah="${focus.ayah}"] .w`);
    if (!list || !word) return;
    const [box, at] = [list.getBoundingClientRect(), word.getBoundingClientRect()];
    if (at.top > box.top + 48 && at.bottom < box.bottom - 48) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    word.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
  }, [focus]);

  const startingAyatNumber = tracksToPlay[0]?.ayatNumber ?? ayatRange[0];

  const currentBookmark = bookmarks.find(
    (b) =>
      b.surahNumber === surahNumber &&
      b.ayatRange[0] === ayatRange[0] &&
      b.ayatRange[1] === ayatRange[1]
  );
  const isBookmarked = Boolean(currentBookmark);

  const toggleCurrentSelectionBookmark = () => {
    if (currentBookmark) {
      removeBookmark(currentBookmark.id);
    } else {
      addCurrentSelectionToBookmarks();
    }
  };

  // Mushaf pages show several surahs, so there Show all and Hide all are about the one being read.
  const onMushafPages = mushafLayout !== null && !playlist;
  const anyRevealed = onMushafPages ? hasRevealed(revealed, surahNumber) : Object.keys(revealed).length > 0;
  const toggleRevealAll = () => {
    if (onMushafPages) {
      setRevealed(withSurahRevealed(revealed, surah, !anyRevealed));
      return;
    }
    if (anyRevealed) {
      setRevealed({});
      return;
    }
    const all: Record<string, boolean> = {};
    if (playlist) {
      playlistItems.forEach((item, i) => {
        for (let n = item.ayatRange[0]; n <= item.ayatRange[1]; n++) all[revealKey(i, n)] = true;
      });
    } else {
      for (let n = 1; n <= surah.numberOfAyats; n++) all[n] = true;
    }
    setRevealed(all);
  };

  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showRepeat, setShowRepeat] = useState(false);
  const [showSpeed, setShowSpeed] = useState(false);
  const [showReciter, setShowReciter] = useState(false);
  const [showDownloads, setShowDownloads] = useState(false);

  // ─── Reading or listening ───
  // Reading on into a neighbouring surah takes the surah fields along, so Play
  // plays what is being read. Not while they hold something to keep: a chosen
  // range, or audio that is playing, loading or paused part-way.
  const enterSurah = (n: number) => {
    const audioInUse = isPlaying || isLoading || (hasStarted && !audioPlayerRef.current?.ended);
    const rangeChosen = ayatRange[0] !== 1 || ayatRange[1] !== surah.numberOfAyats;
    if (audioInUse || rangeChosen) return;
    visit.readOnTo(n);
    setSurahNumber(n);
    setAyatRange([1, surahs[n - 1].numberOfAyats]);
  };

  // Nothing about audio happens until Play; taps select (see useAyahSelection).
  const selection = useAyahSelection({
    isPlaying,
    surah,
    ayatRange,
    tracksToPlay,
    setAyatRange,
    // The ayat were tapped on the pages shown, so they stay where they are.
    loadSelection: (next) => {
      visit.readOnTo(next.surahNumber);
      loadSelection(next);
    },
    handleAyatClick,
    onEnterSurah: enterSurah,
    playlist: playlist
      ? { items: playlistItems, itemStarts, playItem: playPlaylistItem, showItem: setViewItemIndex }
      : null,
    resetKey: listKey,
  });
  // Clearing the chip above Play lets go of the surah it kept: on mushaf pages
  // the surah fields then take the surah being read (see useMushafFlow).
  const [cleared, setCleared] = useState(0);
  const { chip: selectionChip } = selection;
  const chip = selectionChip && {
    ...selectionChip,
    onClear: () => {
      selectionChip.onClear();
      setCleared((n) => n + 1);
    },
  };

  const listening = hasStarted || isPlaying;
  // Before any playback, no ayah is marked as playing: the page is for reading.
  const shownTrackUrl = (selection.markedTrackUrl ?? (listening ? activeTrackUrl : "")) as TrackUrl;

  // Android back: close the top sheet or drop a selection, otherwise background
  // the app so a relaunch doesn't restart the JS layer and stop playback.
  const onBack = useEffectEvent(() => {
    if (closeTopSheet()) return;
    // As the chip's ×, so the surah is let go the same way.
    if (selection.hasSelection) (chip?.onClear ?? selection.clear)();
    else App.minimizeApp();
  });
  useEffect(() => {
    if (!isNativePlatform()) return;
    const handle = App.addListener("backButton", onBack);
    return () => {
      handle.then((h) => h.remove());
    };
  }, []);

  const openPlaylists = (playlistId: string | null = null) => {
    setPlaylistsPanelFor(playlistId);
    setShowPlaylists(true);
  };

  const memorization =
    mode === "memorize"
      ? {
          counts: marks.countsOf(
            playlist ? playlistItems : [{ surahNumber, ayatRange: [1, surah.numberOfAyats] }]
          ),
          anyRevealed,
          onToggleRevealAll: toggleRevealAll,
        }
      : undefined;

  return (
    <div
      className="app-shell player-shell mx-auto w-full max-w-md md:max-w-4xl xl:max-w-6xl bg-surface md:shadow-xs"
      data-controls={controlsHidden ? "hidden" : "shown"}
    >
      <div className="player-controls shrink-0">
      <div className="shrink-0 px-3 pt-2 pb-1">
        <div className="flex items-end gap-1.5">
          <div className="min-w-0 flex-1">
            <SourceSwitch
              source={playlist ? "playlist" : "surah"}
              onSurah={leavePlaylist}
              onPlaylist={() => openPlaylists(playlist?.id ?? null)}
              todayCount={todayCount}
            />
          </div>
          <div className="flex shrink-0 flex-col gap-0.5">
            <span className={buttonLabelClass} aria-hidden="true">
              Text
            </span>
            <button
              type="button"
              onClick={() => setShowTextSettings(true)}
              aria-label="Text and appearance: size, layout, page colour, light or dark, script and translation"
              title="Text and layout"
              className={buttonFieldClass}
            >
              <TextStyleIcon />
            </button>
          </div>
          <div className="flex shrink-0 flex-col gap-0.5">
            <span className={buttonLabelClass} aria-hidden="true">
              Focus
            </span>
            <button
              type="button"
              onClick={() => setControlsHidden(true)}
              aria-label="Focus: hide the controls"
              title="Hide the controls"
              className={buttonFieldClass}
            >
              <FocusIcon />
            </button>
          </div>
        </div>
        {!playlist && (
          <div className="mt-1 flex items-end gap-2">
            <SurahSelector
              id="surah"
              label="Surah"
              surahNumber={surahNumber}
              onSurahChange={(n) => {
                setSurahNumber(n);
                setAyatRange([1, surahs[n - 1].numberOfAyats]);
              }}
            />
            <OfflineStatus
              surah={surah}
              qariKey={qariKey}
              ayatRange={ayatRange}
              open={showDownloads}
              onOpenChange={setShowDownloads}
            />
          </div>
        )}
      </div>

      {playlist ? (
        <PlaylistBar
          playlist={{ ...playlist, items: playlistItems }}
          itemIndex={viewItemIndex}
          onPlayItem={stepToPlaylistItem}
          onOpenPlaylist={() => openPlaylists(playlist.id)}
          mode={mode}
          onModeChange={setMode}
          memorization={memorization}
        />
      ) : (
        <RangeBar
          ayatRange={ayatRange}
          numberOfAyats={surah.numberOfAyats}
          onRangeChange={(range) => {
            // A new start is shown; going back to the whole surah leaves the page where it is.
            const isWhole = range[0] === 1 && range[1] === surah.numberOfAyats;
            if (range[0] !== ayatRange[0] && !isWhole) visit.goTo(range[0]);
            selection.changeRange(range);
          }}
          isBookmarked={isBookmarked}
          onToggleBookmark={toggleCurrentSelectionBookmark}
          bookmarkCount={bookmarks.length}
          onOpenBookmarks={() => setShowBookmarks(true)}
          mode={mode}
          onModeChange={setMode}
          memorization={memorization}
        />
      )}
      </div>

      {/* Portrait with the controls hidden: one line to bring them back (see .player-compact). */}
      <div className="player-compact shrink-0 items-center gap-1 border-b border-slate-200 px-2 py-1">
        <button
          type="button"
          onClick={() => setControlsHidden(false)}
          aria-label="Show controls"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left hover:bg-slate-50"
        >
          {playlist && viewItem ? (
            <>
              <PlaylistIcon width={18} height={18} className="shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate text-base font-semibold text-slate-900">{itemLabel(viewItem)}</span>
              <span className="shrink-0 text-sm tabular-nums text-slate-500">
                {viewItemIndex + 1}/{playlistItems.length}
              </span>
            </>
          ) : (
            <>
              <span className="truncate text-base font-semibold text-slate-900">
                {surah.number}. {surah.name}
              </span>
              <span className="shrink-0 text-sm tabular-nums text-slate-500">
                {ayatRange[0] === ayatRange[1] ? ayatRange[0] : `${ayatRange[0]}–${ayatRange[1]}`}
              </span>
            </>
          )}
          <ChevronDownIcon className="ml-auto shrink-0 text-slate-400" />
        </button>
        <button
          type="button"
          onClick={() => setShowTextSettings(true)}
          aria-label="Text and appearance: size, layout, page colour, light or dark, script and translation"
          className="grid min-h-11 w-10 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-50 hover:text-primary"
        >
          <TextStyleIcon />
        </button>
      </div>

      {playlist && mushafLayout ? (
        <PlaylistMushafPages
          key={`${playlist.id}-${mushafLayout.id}`}
          layout={mushafLayout.id}
          items={playlistItems}
          tracks={tracksToPlay}
          itemStarts={itemStarts}
          currentItem={viewItemIndex}
          activeTrackUrl={shownTrackUrl}
          onPlay={playPlaylistItem}
          onTapAyah={selection.tapPlaylistAyah}
          mode={mode}
          revealed={revealed}
          memorize={pageMarks}
          onMemorizeTap={onMemorizeTap}
          zoom={mushafZoom}
          onZoomChange={setMushafZoom}
        />
      ) : playlist ? (
        <PlaylistAyatList
          key={playlist.id}
          items={playlistItems}
          tracks={tracksToPlay}
          itemStarts={itemStarts}
          currentItem={viewItemIndex}
          activeTrackUrl={shownTrackUrl}
          onPlay={playPlaylistItem}
          onTapAyah={selection.tapPlaylistAyah}
          mode={mode}
          revealed={revealed}
          onToggleReveal={toggleReveal}
          memorization={marks}
          marking={marking}
          onMemorizeTap={onMemorizeTap}
          script={quranScript}
          textVariant={textVariantFor(quranScript, tajweed)}
          translation={translation}
          textScale={textScale}
        />
      ) : mushafLayout ? (
        <MushafPages
          key={mushafLayout.id}
          layout={mushafLayout.id}
          surahNumber={surahNumber}
          ayatRange={ayatRange}
          destination={visit.destination}
          // A marked start is something to keep too.
          onRead={(n) => !selection.hasSelection && enterSurah(n)}
          lookAt={lookAt}
          cleared={cleared}
          tracksToPlay={tracksToPlay}
          activeTrackUrl={shownTrackUrl}
          selected={selection.selected}
          onTapAyah={selection.tapAyah}
          mode={mode}
          revealed={revealed}
          memorize={pageMarks}
          onMemorizeTap={onMemorizeTap}
          zoom={mushafZoom}
          onZoomChange={setMushafZoom}
        />
      ) : (
        <AyatList
          textScale={textScale}
          surahNumber={surahNumber}
          numberOfAyats={surah.numberOfAyats}
          ayatRange={ayatRange}
          tracksToPlay={tracksToPlay}
          activeTrackUrl={shownTrackUrl}
          selectedAyah={selection.selectedAyah}
          isPlaying={isPlaying}
          onTapAyah={selection.tapAyah}
          mode={mode}
          revealed={revealed}
          onToggleReveal={toggleReveal}
          memorization={marks}
          marking={marking}
          onMemorizeTap={onMemorizeTap}
          script={quranScript}
          textVariant={textVariantFor(quranScript, tajweed)}
          translation={translation}
        />
      )}
      {/* Floats up from here, so it covers the foot of the pages and never the mark bar below. */}
      <ClearedToast cleared={marks.cleared} onUndo={marks.undoCleared} onDone={marks.forgetCleared} />
      {/* On the pages an ayah has no room for buttons, so one bar sets the status of the ayah being read. */}
      {mode === "memorize" && mushafLayout && here && (
        <MarkBar
          focus={here}
          shown={Boolean(revealed[here.revealKey])}
          status={statusOf(here.surah, here.ayah)}
          onShow={() => setRevealed((current) => ({ ...current, [here.revealKey]: true }))}
          onHide={() => toggleReveal(here.revealKey)}
          onMark={markAndAdvance}
        />
      )}
      {controlsHidden && (
        <ControlsRail
          isPlaying={isPlaying}
          isLoading={isLoading}
          onPlay={selection.playTarget?.play ?? (() => handlePlay({ activeTrackUrl }))}
          onCancelLoading={cancelLoading}
          playTarget={selection.playTarget}
          onPause={handlePause}
          onRestart={handleReset}
          onOpenRepeat={() => setShowRepeat(true)}
          onShowControls={() => setControlsHidden(false)}
          startingAyatNumber={startingAyatNumber}
          activeAyatNumber={activeAyatNumber}
          progressLabel={describeProgress(activeAyatNumber, repeat, repeatCounters)}
          repeatLabel={describeRepeat(repeat)}
        />
      )}
      <BookmarksSheet
        open={showBookmarks}
        onClose={() => setShowBookmarks(false)}
        bookmarks={bookmarks}
        onSelect={(b) => {
          loadSelection({ surahNumber: b.surahNumber, ayatRange: b.ayatRange, autoPlay: false });
          visit.open({ surah: b.surahNumber, ayah: b.ayatRange[0] });
          selection.clear();
          setShowBookmarks(false);
        }}
        removeBookmark={removeBookmark}
        reorderBookmarks={reorderBookmarks}
      />

      <PlaylistsSheet
        open={showPlaylists}
        onClose={() => setShowPlaylists(false)}
        playlists={playlists}
        activePlaylist={playlist}
        activeItemIndex={viewItemIndex}
        initialPlaylistId={playlistsPanelFor}
        currentSelection={{ surahNumber: viewSurahNumber, ayatRange: viewRange }}
        onPlay={startPlaylist}
        onSave={(draft) => {
          const saved = savePlaylist(draft);
          updateActivePlaylist(saved);
          return saved;
        }}
        onDelete={deletePlaylist}
        juzTradition={(mushafLayout?.script ?? quranScript) === "indopak" ? "indopak" : "madani"}
      />

      <div className="player-bottom shrink-0">
      {buildError && (
        <div className="px-4 py-2 bg-red-50 border border-red-300 text-red-800 text-sm">
          <div className="mb-1">{buildError}</div>
          <button
            onClick={retryAudioBuild}
            className="text-red-600 underline hover:text-red-800 font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {(hasStarted || isPlaying || isLoading) && (
        <PlaybackBar
          tracks={tracksToPlay}
          activeTrackUrl={activeTrackUrl}
          subscribeToPosition={subscribeToPosition}
          seekTo={seekTo}
          namesSurah={Boolean(playlist)}
        />
      )}
      {/* The web's sound, with no face of its own: PlaybackBar and Play are its controls.
          Always mounted, since the player holds on to it. */}
      {!isNativePlatform() && <audio ref={audioPlayerRef} hidden playsInline preload="auto" />}

      <PlayerActionBar
        isPlaying={isPlaying}
        isLoading={isLoading}
        loadProgress={preloadProgress}
        hasStarted={hasStarted}
        activeTrackUrl={activeTrackUrl}
        activeAyatNumber={activeAyatNumber}
        playbackRate={playbackRate}
        onOpenSpeed={() => setShowSpeed(true)}
        handlePlay={handlePlay}
        handlePause={handlePause}
        onCancelLoading={cancelLoading}
        repeat={repeat}
        repeatCounters={repeatCounters}
        onOpenRepeat={() => setShowRepeat(true)}
        playTarget={selection.playTarget}
        selection={chip}
        hint={
          selection.showTip && mode === "read"
            ? { text: "Tap an ayah to play from it, or two for a range.", onDismiss: selection.dismissTip }
            : undefined
        }
        reciter={<ReciterButton qariKey={qariKey} onClick={() => setShowReciter(true)} />}
      />
      </div>
      <TextSettingsSheet
        open={showTextSettings}
        onOpenChange={setShowTextSettings}
        pageLayout={pageLayout}
        onPageLayoutChange={setPageLayout}
        script={quranScript}
        onScriptChange={setQuranScript}
        tajweed={tajweed}
        onTajweedChange={setTajweed}
        textScale={textScale}
        onTextScaleChange={setTextScale}
        pageZoom={mushafZoom}
        onPageZoomChange={setMushafZoom}
        translationId={translation?.id ?? null}
        onTranslationChange={setTranslationId}
        appearance={appearance}
        onAppearanceChange={setAppearance}
        mushafPalette={mushafPalette}
        onMushafPaletteChange={setMushafPalette}
      />
      {marking && (
        <MistakePanel
          place={marking}
          mistake={mistakesOf(marking.surah, marking.ayah)?.[marking.word]}
          script={mushafLayout?.script ?? quranScript}
          onChange={(mistake) => marks.setMistake(marking.surah, marking.ayah, marking.word, mistake)}
          onClose={() => setMarking(null)}
        />
      )}
      <ReciterSheet
        open={showReciter}
        onClose={() => setShowReciter(false)}
        qariKey={qariKey}
        setQariKey={setQariKey}
      />
      <SpeedSheet
        open={showSpeed}
        onClose={() => setShowSpeed(false)}
        playbackRate={playbackRate}
        onChange={changePlaybackRate}
        onDecrease={onDecreasePlaybackRate}
        onIncrease={onIncreasePlaybackRate}
        canDecrease={canDecreasePlaybackRate}
        canIncrease={canIncreasePlaybackRate}
      />
      <RepeatSheet
        repeat={repeat}
        setEach={setEach}
        setWhole={setWhole}
        open={showRepeat}
        onOpenChange={setShowRepeat}
        wholeLabel={playlist ? "Whole playlist" : undefined}
      />
    </div>
  );
};

export default QuranApp;
