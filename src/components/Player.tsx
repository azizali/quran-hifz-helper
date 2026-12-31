import { App } from "@capacitor/app";
import { useEffect, useEffectEvent, useState } from "react";
import { isNativePlatform } from "../_main/platform";
import type { TrackUrl } from "../_main/types";
import BackupSheet from "./backup/BackupSheet";
import AyatList from "./controls/AyatList";
import BookmarksSheet from "./controls/BookmarksSheet";
import { CompactBar, ControlsHeader } from "./controls/ControlsHeader";
import ControlsRail from "./controls/ControlsRail";
import OfflineStatus from "./controls/OfflineStatus";
import PlaybackBar from "./controls/PlaybackBar";
import { SpeedSheet } from "./controls/PlaybackSpeedControl";
import PlayerActionBar from "./controls/PlayerActionBar";
import qaris from "./controls/qari";
import { ReciterButton, ReciterSheet } from "./controls/QariSelector";
import RangeBar, { type PlayerMode } from "./controls/RangeBar";
import { RepeatSheet } from "./controls/RepeatControl";
import SourceSwitch from "./controls/SourceSwitch";
import SurahSelector from "./controls/SurahSelector";
import TextSettingsSheet from "./controls/TextSettingsSheet";
import { describeProgress, describeRepeat } from "./hooks/quranPlayer/repeatSettings";
import { useAppearance } from "./hooks/useAppearance";
import { useBookmarks } from "./hooks/useBookmarks";
import useQuranPlayer from "./hooks/useQuranPlayer";
import { useReadingPlace } from "./hooks/useReadingPlace";
import { useReadingSettings } from "./hooks/useReadingSettings";
import { useStoredValue } from "./hooks/useStoredValue";
import MarkBar from "./memorize/MarkBar";
import MistakePanel from "./memorize/MistakePanel";
import UndoToast from "./memorize/UndoToast";
import WholeSurahSheet from "./memorize/WholeSurahSheet";
import ReviseSheet from "./memorize/ReviseSheet";
import { countToRevise } from "./memorize/toRevise";
import { useMemorizeSession } from "./memorize/useMemorizeSession";
import MushafPages from "./mushaf/MushafPages";
import PlaylistMushafPages from "./mushaf/PlaylistMushafPages";
import PlaylistAyatList from "./playlists/PlaylistAyatList";
import PlaylistBar from "./playlists/PlaylistBar";
import { playlistsForDay, type Playlist } from "./playlists/playlists";
import { useToday } from "./playlists/useToday";
import PlaylistsSheet from "./playlists/PlaylistsSheet";
import { RECOMMENDED_PLAYLISTS } from "./playlists/recommendedPlaylists";
import { usePlaylists } from "./playlists/usePlaylists";
import { usePlaylistView } from "./playlists/usePlaylistView";
import { flagSchema, oneOf } from "./savedData";
import TourCard from "./tour/TourCard";
import { useTour } from "./tour/useTour";
import { closeTopSheet } from "./ui/openSheets";
import { scrollTrackIntoView } from "./ayatScroll";
import { getActiveAyatNumber, getTrackSurahNumber } from "./utils";
import WordRepeatSheet, { type WordRepeatPlace } from "./words/WordRepeatSheet";

// Read was called Listen before; anything but Memorize is Read.
const modeSchema = oneOf<PlayerMode[]>(["read", "memorize"]);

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
 * makes a range (the same ayah again: that ayah alone). A chip above Play says
 * what is selected, and Clear beside it undoes it.
 */
const QuranApp = () => {
  const player = useQuranPlayer();
  const {
    isPlaying,
    activeTrackUrl,
    activeAyatNumber,
    qariKey,
    setQariKey,
    surah,
    surahNumber,
    ayatRange,
    loadSelection,
    playlist,
    playPlaylist,
    updateActivePlaylist,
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
    cancelLoading,
    subscribeToPosition,
    seekTo,
  } = player;

  const reading = useReadingSettings();
  const { mushafLayout } = reading;
  const look = useAppearance();
  const { bookmarks, isBookmarked, toggleBookmark, removeBookmark, reorderBookmarks } = useBookmarks();
  const { playlists, savePlaylist, deletePlaylist } = usePlaylists();
  const [mode, setMode] = useStoredValue<PlayerMode>("playerMode", modeSchema, "read");
  // The controls can be hidden for more reading room: in landscape they slide
  // away to an icon rail, in portrait they fold into a one-line bar.
  const [controlsHidden, setControlsHidden] = useStoredValue("controlsHidden", flagSchema, false);

  const tour = useTour();
  const [showTextSettings, setShowTextSettings] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showRepeat, setShowRepeat] = useState(false);
  // The ayah whose words are being repeated, while that sheet is open.
  const [wordsOf, setWordsOf] = useState<WordRepeatPlace | null>(null);
  const [showSpeed, setShowSpeed] = useState(false);
  const [showReciter, setShowReciter] = useState(false);
  const [showDownloads, setShowDownloads] = useState(false);
  const [showRevise, setShowRevise] = useState(false);
  const [showWholeSurah, setShowWholeSurah] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [showPlaylists, setShowPlaylists] = useState(false);
  // Opens the panel on the playing playlist's passages rather than the list.
  const [playlistsPanelFor, setPlaylistsPanelFor] = useState<string | null>(null);

  // Hiding or showing the drawer changes the list's width, so the text reflows and
  // the scroll offset no longer matches. Bring the current ayah back once the slide ends.
  const scrollToPlaying = useEffectEvent(() => {
    if (activeTrackUrl) scrollTrackIntoView(activeTrackUrl);
  });
  useEffect(() => {
    const timer = window.setTimeout(scrollToPlaying, 280);
    return () => window.clearTimeout(timer);
  }, [controlsHidden]);

  // ─── What the list shows ───
  // Normally the selected surah and range. While a playlist plays, the passage that is playing.
  const view = usePlaylistView({ playlist, tracksToPlay, activeTrackUrl, playPlaylist });
  const viewSurahNumber = view.item?.surahNumber ?? surahNumber;
  const viewRange: [number, number] = view.item?.ayatRange ?? ayatRange;
  const todayCount = playlistsForDay([...playlists, ...RECOMMENDED_PLAYLISTS], useToday()).length;

  const startPlaylist = (next: Playlist, startIndex: number) => {
    view.start(next, startIndex);
    setShowPlaylists(false);
  };

  // Leaving keeps the passage on screen as the selection, so nothing jumps.
  const leavePlaylist = () => {
    loadSelection({ surahNumber: viewSurahNumber, ayatRange: viewRange });
  };

  const place = useReadingPlace({ player, playlist, view, mode });

  const memorize = useMemorizeSession({
    active: mode === "memorize",
    surah,
    ayatRange,
    passages: playlist && view.items,
    listKey: place.listKey,
    textKey: `${reading.pageLayout}:${reading.script}`,
  });
  const { marks, marking, here } = memorize;
  const memorizationSummary = memorize.summary && {
    ...memorize.summary,
    toReviseCount: countToRevise(marks.toRevise),
    onOpenRevise: () => setShowRevise(true),
    onOpenWhole: playlist ? undefined : () => setShowWholeSurah(true),
  };

  const startingAyatNumber = tracksToPlay[0]?.ayatNumber ?? ayatRange[0];

  const listening = hasStarted || isPlaying;
  // Before any playback, no ayah is marked as playing: the page is for reading.
  const shownTrackUrl = (place.markedTrackUrl ?? (listening ? activeTrackUrl : "")) as TrackUrl;

  // Android back: close the top sheet or drop a selection, otherwise background
  // the app so a relaunch doesn't restart the JS layer and stop playback.
  const onBack = useEffectEvent(() => {
    if (closeTopSheet()) return;
    if (place.hasMark) place.clearMark();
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

  return (
    <div
      className="app-shell player-shell mx-auto w-full max-w-md md:max-w-4xl xl:max-w-6xl bg-surface md:shadow-xs"
      data-controls={controlsHidden ? "hidden" : "shown"}
    >
      <div className="player-controls shrink-0">
      <ControlsHeader onOpenText={() => setShowTextSettings(true)} onHideControls={() => setControlsHidden(true)}>
        <SourceSwitch
          source={playlist ? "playlist" : "surah"}
          onSurah={leavePlaylist}
          onPlaylist={() => openPlaylists(playlist?.id ?? null)}
          todayCount={todayCount}
        />
      </ControlsHeader>

      {playlist ? (
        <PlaylistBar
          playlist={{ ...playlist, items: view.items }}
          itemIndex={view.itemIndex}
          onPlayItem={view.stepTo}
          onOpenPlaylist={() => openPlaylists(playlist.id)}
          mode={mode}
          onModeChange={setMode}
          memorization={memorizationSummary}
        />
      ) : (
        <RangeBar
          ayatRange={ayatRange}
          numberOfAyats={surah.numberOfAyats}
          onRangeChange={place.chooseRange}
          isBookmarked={isBookmarked(surahNumber, ayatRange)}
          onToggleBookmark={() => toggleBookmark(surahNumber, ayatRange)}
          bookmarkCount={bookmarks.length}
          onOpenBookmarks={() => setShowBookmarks(true)}
          mode={mode}
          onModeChange={setMode}
          memorization={memorizationSummary}
          surahField={
            <SurahSelector
              id="surah"
              label="Surah"
              surahNumber={surahNumber}
              onSurahChange={place.openSurah}
            />
          }
          offlineButton={
            <OfflineStatus
              surah={surah}
              qariKey={qariKey}
              ayatRange={ayatRange}
              open={showDownloads}
              onOpenChange={setShowDownloads}
            />
          }
        />
      )}
      </div>

      <CompactBar
        surah={surah}
        ayatRange={ayatRange}
        passage={view.item && { item: view.item, index: view.itemIndex, count: view.items.length }}
        onShowControls={() => setControlsHidden(false)}
        onOpenText={() => setShowTextSettings(true)}
      />

      {playlist && mushafLayout ? (
        <PlaylistMushafPages
          key={`${playlist.id}-${mushafLayout.id}`}
          layout={mushafLayout.id}
          queue={view.queue}
          currentItem={view.itemIndex}
          activeTrackUrl={shownTrackUrl}
          onPlay={view.playItem}
          onTapAyah={place.tapPlaylistAyah}
          mode={mode}
          isShown={memorize.isShown}
          memorize={memorize.pageMarks}
          onMemorizeTap={memorize.onTap}
          zoom={reading.pageZoom}
          onZoomChange={reading.setPageZoom}
        />
      ) : playlist ? (
        <PlaylistAyatList
          key={playlist.id}
          queue={view.queue}
          currentItem={view.itemIndex}
          activeTrackUrl={shownTrackUrl}
          onPlay={view.playItem}
          onTapAyah={place.tapPlaylistAyah}
          isPlaying={isPlaying}
          mode={mode}
          isShown={memorize.isShown}
          onToggleShown={memorize.toggleShown}
          memorization={marks}
          marking={marking}
          onMemorizeTap={memorize.onTap}
          script={reading.script}
          textVariant={reading.textVariant}
          translation={reading.translation}
          textScale={reading.textScale}
        />
      ) : mushafLayout ? (
        <MushafPages
          key={mushafLayout.id}
          layout={mushafLayout.id}
          surahNumber={surahNumber}
          ayatRange={ayatRange}
          destination={place.destination}
          onRead={place.readOn}
          lookAt={memorize.lookAt}
          cleared={place.cleared}
          tracksToPlay={tracksToPlay}
          activeTrackUrl={shownTrackUrl}
          selected={place.marked}
          onTapAyah={place.tapAyah}
          mode={mode}
          isShown={memorize.isShown}
          memorize={memorize.pageMarks}
          onMemorizeTap={memorize.onTap}
          zoom={reading.pageZoom}
          onZoomChange={reading.setPageZoom}
        />
      ) : (
        <AyatList
          textScale={reading.textScale}
          surahNumber={surahNumber}
          numberOfAyats={surah.numberOfAyats}
          ayatRange={ayatRange}
          tracksToPlay={tracksToPlay}
          activeTrackUrl={shownTrackUrl}
          selectedAyah={place.markedAyah}
          isPlaying={isPlaying}
          onTapAyah={place.tapAyah}
          mode={mode}
          isShown={memorize.isShown}
          onToggleShown={memorize.toggleShown}
          memorization={marks}
          marking={marking}
          onMemorizeTap={memorize.onTap}
          script={reading.script}
          textVariant={reading.textVariant}
          translation={reading.translation}
          destination={place.destination}
        />
      )}
      {/* Floats up from here, so it covers the foot of the pages and never the mark bar below. */}
      <UndoToast undoable={marks.undoable} onUndo={marks.undo} onDone={marks.forgetUndo} />
      {/* On the pages an ayah has no room for buttons, so one bar sets the status of the ayah being read. */}
      {mode === "memorize" && mushafLayout && here && (
        <MarkBar
          focus={here}
          shown={memorize.isHereShown}
          status={marks.statusOf(here.surah, here.ayah)}
          onShow={memorize.showHere}
          onHide={memorize.hideHere}
          onMark={memorize.markAndAdvance}
        />
      )}
      {controlsHidden && (
        <ControlsRail
          isPlaying={isPlaying}
          isLoading={isLoading}
          onPlay={place.playTarget?.play ?? (() => handlePlay({ activeTrackUrl }))}
          onCancelLoading={cancelLoading}
          playTarget={place.playTarget}
          selection={place.chip}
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
          place.openAyat(b.surahNumber, b.ayatRange);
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
        activeItemIndex={view.itemIndex}
        initialPlaylistId={playlistsPanelFor}
        currentSelection={{ surahNumber: viewSurahNumber, ayatRange: viewRange }}
        onPlay={startPlaylist}
        onSave={(draft) => {
          const saved = savePlaylist(draft);
          updateActivePlaylist(saved);
          return saved;
        }}
        onDelete={deletePlaylist}
        juzTradition={reading.shownScript === "indopak" ? "indopak" : "madani"}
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
          reciterName={qaris[qariKey]?.shortName}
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
        playTarget={place.playTarget}
        selection={place.chip}
        hint={
          place.showTip && mode === "read"
            ? { text: "Tap an ayah to play from it, or two for a range.", onDismiss: place.dismissTip }
            : undefined
        }
        reciter={<ReciterButton qariKey={qariKey} onClick={() => setShowReciter(true)} />}
      />
      </div>
      <TextSettingsSheet
        open={showTextSettings}
        onOpenChange={setShowTextSettings}
        reading={reading}
        look={look}
        onOpenBackup={() => setShowBackup(true)}
        onTakeTour={() => {
          setShowTextSettings(false);
          setControlsHidden(false); // the tour points at them
          tour.start();
        }}
      />
      <ReviseSheet
        open={showRevise}
        onClose={() => setShowRevise(false)}
        list={marks.toRevise}
        markedAyat={marks.markedAyat}
        script={reading.shownScript}
        onOpenAyah={(n, ayah) => {
          place.openAyat(n, [ayah, ayah]);
          setShowRevise(false);
        }}
        onOpenBackup={() => setShowBackup(true)}
      />
      {memorize.summary && !playlist && (
        <WholeSurahSheet
          open={showWholeSurah}
          onClose={() => setShowWholeSurah(false)}
          surah={surah}
          counts={memorize.summary.counts}
          onMark={(status) => marks.markSurah(surahNumber, status)}
        />
      )}
      <BackupSheet open={showBackup} onClose={() => setShowBackup(false)} />
      {marking && (
        <MistakePanel
          place={marking}
          mistake={marks.mistakesOf(marking.surah, marking.ayah)?.[marking.word]}
          script={reading.shownScript}
          onChange={(mistake) => marks.setMistake(marking.surah, marking.ayah, marking.word, mistake)}
          onClose={memorize.closeMarking}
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
        onOpenWords={() => {
          setShowRepeat(false);
          setWordsOf(
            place.marked ??
              (shownTrackUrl
                ? { surah: getTrackSurahNumber(shownTrackUrl), ayah: getActiveAyatNumber(shownTrackUrl) }
                : { surah: viewSurahNumber, ayah: viewRange[0] })
          );
        }}
      />
      {wordsOf && (
        <WordRepeatSheet
          start={wordsOf}
          onClose={() => setWordsOf(null)}
          qariKey={qariKey}
          script={reading.shownScript}
          playbackRate={playbackRate}
          onTakeSound={handlePause}
        />
      )}
      {tour.step && <TourCard step={tour.step} onNext={tour.next} onBack={tour.back} onSkip={tour.skip} />}
    </div>
  );
};

export default QuranApp;
