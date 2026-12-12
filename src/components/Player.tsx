import { App } from "@capacitor/app";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocalStorage } from "usehooks-ts";
import { surahs } from "../_main/config";
import { isNativePlatform } from "../_main/platform";
import AyatList from "./controls/AyatList";
import MushafPages from "./mushaf/MushafPages";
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
import LeaveRangeSheet from "./controls/LeaveRangeSheet";
import BookmarksSheet from "./controls/BookmarksSheet";
import SourceSwitch from "./controls/SourceSwitch";
import NativeProgressBar from "./controls/NativeProgressBar";
import OfflineStatus from "./controls/OfflineStatus";
import { buttonFieldClass, buttonLabelClass } from "./controls/selectStyles";
import PlayerActionBar from "./controls/PlayerActionBar";
import { ReciterButton, ReciterSheet } from "./controls/QariSelector";
import RangeBar, { type PlayerMode } from "./controls/RangeBar";
import { RepeatSheet } from "./controls/RepeatControl";
import { SpeedSheet } from "./controls/PlaybackSpeedControl";
import SurahSelector from "./controls/SurahSelector";
import useQuranPlayer from "./hooks/useQuranPlayer";
import { useMemorization } from "./hooks/useMemorization";
import { useAppearance } from "./hooks/useAppearance";
import ChevronDownIcon from "./icons/ChevronDownIcon";

/**
 * Layout, top to bottom, in the order it is used:
 * 1. Surah or Playlist, with Text and Focus; then the surah with the offline button.
 * 2. The range: From and To, Save, and Read / Memorize.
 * 3. The ayat, ayah by ayah or as mushaf pages. Only this list scrolls.
 * 4. Playback, always in reach, with the reciter. The progress bar joins it
 *    only once playback has started, so a reader gets the room.
 *
 * Reading and listening: nothing about audio happens until Play. A tap on an
 * ayah changes the audio only while it plays; otherwise the reader is reading,
 * so the tap marks the ayah and Play becomes "Play from" it.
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
  const activeTrackUrlRef = useRef(activeTrackUrl);
  activeTrackUrlRef.current = activeTrackUrl;
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (activeTrackUrlRef.current) scrollTrackIntoView(activeTrackUrlRef.current);
    }, 280);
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
  useEffect(() => {
    if (!playlist || !activeTrackUrl) return;
    setViewItemIndex((current) => {
      // The same ayah can be in two passages: prefer the one shown, then the next ones.
      const contains = (i: number) => {
        const start = itemStarts[i];
        const end = start + (playlistItems[i].ayatRange[1] - playlistItems[i].ayatRange[0]);
        return tracksToPlay.slice(start, end + 1).some((t) => t.trackUrl === activeTrackUrl);
      };
      if (current < playlistItems.length && contains(current)) return current;
      for (let i = current + 1; i < playlistItems.length; i++) if (contains(i)) return i;
      for (let i = 0; i < Math.min(current, playlistItems.length); i++) if (contains(i)) return i;
      return Math.min(current, Math.max(playlistItems.length - 1, 0));
    });
  }, [playlist, playlistItems, itemStarts, tracksToPlay, activeTrackUrl]);

  const viewItem: PlaylistItem | undefined = playlist ? playlistItems[viewItemIndex] : undefined;
  const viewSurahNumber = viewItem?.surahNumber ?? surahNumber;
  const viewSurah = viewItem ? surahs[viewItem.surahNumber - 1] : surah;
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
  const [pendingStart, setPendingStart] = useState<number | null>(null);
  const { statuses, cycle: cycleStatus, counts: memorizationCounts } = useMemorization(
    viewSurahNumber,
    viewSurah.numberOfAyats
  );

  // A new surah, playlist or mode hides everything again and drops a half-picked range.
  const listKey = playlist ? `playlist:${playbackKey(playlist)}` : `surah:${surahNumber}`;
  useEffect(() => {
    setRevealed({});
    setPendingStart(null);
    setStartPoint(null);
  }, [listKey, mode]);

  const startingAyatNumber = tracksToPlay[0]?.ayatNumber ?? ayatRange[0];
  const atQueueStart = !tracksToPlay[0] || tracksToPlay[0].trackUrl === activeTrackUrl;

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

  // A new range picked in a playlist's passage leaves the playlist for that range.
  const changeRange = (range: [number, number]) => {
    setPendingStart(null);
    setStartPoint(null);
    if (playlist) loadSelection({ surahNumber: viewSurahNumber, ayatRange: range });
    else setAyatRange(range);
  };

  // First tap marks the start; the second sets the range. Nothing is rebuilt until then.
  const pickNumber = (ayatNumber: number) => {
    if (pendingStart === null) {
      setPendingStart(ayatNumber);
      return;
    }
    changeRange([Math.min(pendingStart, ayatNumber), Math.max(pendingStart, ayatNumber)]);
  };

  const anyRevealed = Object.keys(revealed).length > 0;
  const toggleRevealAll = () => {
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
  const [showSurahPicker, setShowSurahPicker] = useState(false);
  const [showRepeat, setShowRepeat] = useState(false);
  const [showSpeed, setShowSpeed] = useState(false);
  const [showReciter, setShowReciter] = useState(false);
  const [showDownloads, setShowDownloads] = useState(false);
  // An ayah tapped outside the range, waiting for the user to confirm leaving the range.
  const [leaveRangeFor, setLeaveRangeFor] = useState<number | null>(null);

  // ─── Reading or listening ───
  // Where Play starts when the reader has tapped an ayah while not listening.
  // It is marked as the playing ayah will be, so pressing Play changes nothing
  // on the page: the mark simply starts to follow the recitation.
  type StartPoint = {
    key: string;
    ayah: number;
    /** Set when the ayah is in what plays; a playlist's ayahs always are. */
    trackUrl?: TrackUrl;
    play: () => void;
  };
  const [startPoint, setStartPoint] = useState<StartPoint | null>(null);
  useEffect(() => {
    if (isPlaying) setStartPoint(null);
  }, [isPlaying]);
  // Tapping the marked ayah again clears the mark.
  const chooseStart = (next: StartPoint) => setStartPoint((current) => (current?.key === next.key ? null : next));
  const listening = hasStarted || isPlaying;
  // Before any playback, no ayah is marked as playing: the page is for reading.
  const shownTrackUrl = (startPoint ? startPoint.trackUrl ?? "" : listening ? activeTrackUrl : "") as TrackUrl;

  const tapAyah = (ayatNumber: number, track: TrackUrl | undefined) => {
    // Outside the range, the parent asks before leaving it, as before.
    const play = () => (track ? handleAyatClick(track) : setLeaveRangeFor(ayatNumber));
    if (isPlaying) play();
    else chooseStart({ key: `surah:${ayatNumber}`, ayah: ayatNumber, trackUrl: track, play });
  };

  const tapPlaylistAyah = (itemIndex: number, offset: number) => {
    if (isPlaying) {
      playPlaylistItem(itemIndex, offset);
      return;
    }
    const item = playlistItems[itemIndex];
    if (!item) return;
    // The mark follows the passage shown, since an ayah can be in two passages.
    setViewItemIndex(itemIndex);
    chooseStart({
      key: `playlist:${itemIndex}:${offset}`,
      ayah: item.ayatRange[0] + offset,
      trackUrl: tracksToPlay[itemStarts[itemIndex] + offset]?.trackUrl,
      play: () => playPlaylistItem(itemIndex, offset),
    });
  };

  // Confirmed: the range becomes this ayah to the end of the surah, and it plays.
  const playFromOutsideRange = (ayatNumber: number) => {
    setLeaveRangeFor(null);
    setPendingStart(null);
    loadSelection({
      surahNumber: viewSurahNumber,
      ayatRange: [ayatNumber, viewSurah.numberOfAyats],
      autoPlay: true,
    });
  };

  // Android back: close the panel or cancel a half-picked range, otherwise
  // background the app so a relaunch doesn't restart the JS layer and stop playback.
  useEffect(() => {
    if (!isNativePlatform()) return;
    const handle = App.addListener("backButton", () => {
      if (leaveRangeFor !== null) {
        setLeaveRangeFor(null);
      } else if (showSurahPicker) {
        setShowSurahPicker(false);
      } else if (showTextSettings) {
        setShowTextSettings(false);
      } else if (showDownloads) {
        setShowDownloads(false);
      } else if (showRepeat) {
        setShowRepeat(false);
      } else if (showSpeed) {
        setShowSpeed(false);
      } else if (showReciter) {
        setShowReciter(false);
      } else if (showBookmarks) {
        setShowBookmarks(false);
      } else if (showPlaylists) {
        setShowPlaylists(false);
      } else if (pendingStart !== null) {
        setPendingStart(null);
      } else {
        App.minimizeApp();
      }
    });
    return () => {
      handle.then((h) => h.remove());
    };
  }, [showBookmarks, showPlaylists, showRepeat, showSpeed, showDownloads, showTextSettings, showSurahPicker, showReciter, pendingStart, leaveRangeFor]);

  const openPlaylists = (playlistId: string | null = null) => {
    setPlaylistsPanelFor(playlistId);
    setShowPlaylists(true);
  };

  const memorization =
    mode === "memorize"
      ? { counts: memorizationCounts, anyRevealed, onToggleRevealAll: toggleRevealAll }
      : undefined;

  return (
    <div
      className="app-shell player-shell mx-auto w-full max-w-md md:max-w-4xl xl:max-w-6xl bg-surface md:shadow-sm"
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
              open={showSurahPicker}
              onOpenChange={setShowSurahPicker}
              surahNumber={surahNumber}
              onSurahChange={(n) => {
                setPendingStart(null);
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
          onRangeChange={changeRange}
          pendingStart={pendingStart}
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
          onTapAyah={tapPlaylistAyah}
          mode={mode}
          revealed={revealed}
          onToggleReveal={(key) => setRevealed((current) => ({ ...current, [key]: !current[key] }))}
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
          onTapAyah={tapPlaylistAyah}
          mode={mode}
          revealed={revealed}
          onToggleReveal={(key) => setRevealed((current) => ({ ...current, [key]: !current[key] }))}
          script={quranScript}
          textVariant={textVariantFor(quranScript, tajweed)}
          translation={translation}
          textScale={textScale}
        />
      ) : mushafLayout ? (
        <MushafPages
          layout={mushafLayout.id}
          surahNumber={surahNumber}
          ayatRange={ayatRange}
          tracksToPlay={tracksToPlay}
          activeTrackUrl={shownTrackUrl}
          selectedAyah={startPoint && !playlist ? startPoint.ayah : null}
          onTapAyah={tapAyah}
          mode={mode}
          revealed={revealed}
          onToggleReveal={(n) => setRevealed((current) => ({ ...current, [n]: !current[n] }))}
          pendingStart={pendingStart}
          onPickNumber={pickNumber}
          onCancelPick={() => setPendingStart(null)}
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
          selectedAyah={startPoint && !playlist ? startPoint.ayah : null}
          isPlaying={isPlaying}
          onTapAyah={tapAyah}
          mode={mode}
          revealed={revealed}
          onToggleReveal={(n) => setRevealed((current) => ({ ...current, [n]: !current[n] }))}
          statuses={statuses}
          onCycleStatus={cycleStatus}
          pendingStart={pendingStart}
          onPickNumber={pickNumber}
          onCancelPick={() => setPendingStart(null)}
          script={quranScript}
          textVariant={textVariantFor(quranScript, tajweed)}
          translation={translation}
        />
      )}
      {controlsHidden && (
        <ControlsRail
          isPlaying={isPlaying}
          isLoading={isLoading}
          onPlay={startPoint ? startPoint.play : () => handlePlay({ activeTrackUrl })}
          playFromAyah={startPoint?.ayah}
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
      <LeaveRangeSheet
        ayatNumber={leaveRangeFor}
        ayatRange={ayatRange}
        numberOfAyats={surah.numberOfAyats}
        onConfirm={playFromOutsideRange}
        onCancel={() => setLeaveRangeFor(null)}
      />

      <BookmarksSheet
        open={showBookmarks}
        onClose={() => setShowBookmarks(false)}
        bookmarks={bookmarks}
        onSelect={(b) => {
          loadSelection({ surahNumber: b.surahNumber, ayatRange: b.ayatRange, autoPlay: false });
          setPendingStart(null);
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

      {isNativePlatform() ? (
        (hasStarted || isPlaying) && <NativeProgressBar trackCount={tracksToPlay.length} />
      ) : (
        // Stays mounted, since the player holds on to it; shown once playback starts.
        <audio
          ref={audioPlayerRef}
          className="w-full px-4 pt-2"
          hidden={!(hasStarted || isPlaying)}
          controls
          playsInline
          webkit-playsinline="true"
          preload="auto"
        />
      )}

      <PlayerActionBar
        isPlaying={isPlaying}
        isLoading={isLoading}
        loadProgress={preloadProgress}
        hasStarted={hasStarted}
        activeTrackUrl={activeTrackUrl}
        activeAyatNumber={activeAyatNumber}
        startingAyatNumber={startingAyatNumber}
        playbackRate={playbackRate}
        onOpenSpeed={() => setShowSpeed(true)}
        handlePlay={handlePlay}
        handlePause={handlePause}
        handleReset={handleReset}
        repeat={repeat}
        repeatCounters={repeatCounters}
        onOpenRepeat={() => setShowRepeat(true)}
        atStart={playlist ? atQueueStart : undefined}
        restartLabel={playlist ? "Restart the playlist" : undefined}
        playFrom={startPoint ? { ayah: startPoint.ayah, play: startPoint.play } : undefined}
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
