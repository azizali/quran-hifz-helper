import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocalStorage } from "usehooks-ts";
import { appName, surahs } from "../../_main/config";
import { type TrackObject, type TrackUrl } from "../../_main/types";
import type { Bookmark, SelectionRange } from "../controls/libraryTypes";
import { defaultQariKey, type QariKey } from "../controls/qari";
import { getPlaylistTracks, playbackKey, samePlayback, type Playlist } from "../playlists/playlists";
import { getActiveAyatNumber, getTracksToPlay, scrollTrackIntoView } from "../utils";
import { buildConcatenatedAudio } from "./quranPlayer/buildConcatenatedAudio";
import type { TrackOffset } from "./quranPlayer/types";
import {
  freshRepeatCounters,
  freshRepeatProgress,
  useAudioElementEvents,
  type RepeatCounters,
  type RepeatProgress,
} from "./quranPlayer/useAudioElementEvents";
import { useRepeatSettings } from "./quranPlayer/repeatSettings";
import { useMediaSession } from "./quranPlayer/useMediaSession";

const PLAYBACK_RATE_STEP = 0.1;
const MIN_PLAYBACK_RATE = 1;
const MAX_PLAYBACK_RATE = 3;

const clampPlaybackRate = (rate: number) => {
  const rounded = Math.round(rate / PLAYBACK_RATE_STEP) * PLAYBACK_RATE_STEP;
  return Math.min(MAX_PLAYBACK_RATE, Math.max(MIN_PLAYBACK_RATE, rounded));
};

const createId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const getSelectionLabel = (
  selectedSurahNumber: number,
  selectedAyatRange: SelectionRange
) => {
  const selectedSurah = surahs[selectedSurahNumber - 1];
  if (!selectedSurah) {
    return `Surah #${selectedSurahNumber}`;
  }

  const [startAyatNumber, endAyatNumber] = selectedAyatRange;
  const isFullSurah =
    startAyatNumber === 1 && endAyatNumber === selectedSurah.numberOfAyats;

  if (isFullSurah) {
    return `${selectedSurah.number}. ${selectedSurah.name} (Full Surah)`;
  }

  return `${selectedSurah.number}. ${selectedSurah.name} (Ayat ${startAyatNumber}-${endAyatNumber})`;
};

/**
 * ARCHITECTURE: Concatenated Audio Playback
 *
 * Instead of swapping audio.src between tracks (which Android kills when
 * the screen is locked), we concatenate ALL track MP3 data into a single
 * blob and set it as the src ONCE. During playback, we use timeupdate
 * to track which ayat is active based on cumulative duration offsets.
 *
 * This means:
 * - ZERO src changes during playback
 * - Audio plays as one continuous stream (like a podcast)
 * - Android has no opportunity to kill the audio session
 * - Seeking to a specific ayat = seeking to its time offset
 * - Repeat = seek back to the ayat's start (per-ayat repeat) or to 0 when
 *   the concatenated audio ends (range repeat)
 *
 * The track list is built WITHOUT repeat settings — repeats are handled
 * purely by seeking. This avoids rebuilding audio when they change.
 *
 * Nothing is downloaded until the listener asks to play (Play, an ayah, the
 * lock screen): someone who only reads never pays for audio. A new selection
 * just drops the old audio; `isLoading` covers the wait after a play request.
 */

const useQuranPlayer = () => {
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTrackUrl, setActiveTrackUrl] = useState<TrackUrl>("" as TrackUrl);
  const [qariKey, setQariKey] = useLocalStorage<QariKey>("qariKey", defaultQariKey);
  const [surahNumber, setSurahNumber] = useLocalStorage<number>("surahNumber", 1);
  const [ayatRange, setAyatRange] = useLocalStorage<[number, number]>("ayatRange", [1, surahs[0].numberOfAyats]); // the whole first surah
  const [bookmarks, setBookmarks] = useLocalStorage<Bookmark[]>("bookmarks", []);
  // While set, the playlist plays instead of the surah and range above.
  const [playlist, setPlaylist] = useLocalStorage<Playlist | null>("activePlaylist", null);
  const { repeat, setEach, setWhole } = useRepeatSettings();
  const [playbackRate, setPlaybackRate] = useLocalStorage<number>("playbackRate", 1);

  // Refs for event listeners (avoid stale closures)
  const intentToPlayRef = useRef(false);
  const activeTrackUrlRef = useRef<TrackUrl>("" as TrackUrl);
  const repeatRef = useRef(repeat);
  const repeatProgressRef = useRef<RepeatProgress>(freshRepeatProgress());
  const [repeatCounters, setRepeatCounters] = useState<RepeatCounters>(freshRepeatCounters);
  const trackOffsetsRef = useRef<TrackOffset[]>([]);

  // Mirror the repeat progress ref into state, only when the numbers shown change.
  const publishRepeatProgress = useCallback(() => {
    const { ayatPlay, rangePasses } = repeatProgressRef.current;
    const rangePass = rangePasses + 1;
    setRepeatCounters((prev) =>
      prev.ayatPlay === ayatPlay && prev.rangePass === rangePass ? prev : { ayatPlay, rangePass }
    );
  }, []);

  const resetRepeatProgress = useCallback(() => {
    repeatProgressRef.current = freshRepeatProgress();
    publishRepeatProgress();
  }, [publishRepeatProgress]);
  const concatenatedBlobUrlRef = useRef<string>("");
  const isReadyRef = useRef(false);
  const buildIdRef = useRef(0); // to discard stale builds
  // Set by loadSelection({ autoPlay: true }). Kept apart from intentToPlayRef,
  // which the rebuild clears when it stops the old audio.
  const autoPlayAfterBuildRef = useRef(false);
  // Where the next build starts, as an index into tracksToPlay (a playlist can start mid-way).
  const startIndexAfterBuildRef = useRef(0);

  // True while the current build is under way, so a second play request joins it.
  const buildingRef = useRef(false);

  const selectedSurah = useMemo(() => surahs[surahNumber - 1], [surahNumber]);

  // Keyed on the passages only, so renaming the playing playlist doesn't rebuild its audio.
  const playlistKey = playbackKey(playlist);
  const tracksToPlay = useMemo(
    () => (playlist ? getPlaylistTracks(playlist, qariKey) : getTracksToPlay(ayatRange, surahNumber, qariKey)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playlistKey, ayatRange, surahNumber, qariKey]
  );

  const tracksToPlayRef = useRef(tracksToPlay);
  // Keep refs in sync
  useEffect(() => { repeatRef.current = repeat; }, [repeat]);
  useEffect(() => { tracksToPlayRef.current = tracksToPlay; }, [tracksToPlay]);

  const activeAyatNumber = useMemo(() => getActiveAyatNumber(activeTrackUrl), [activeTrackUrl]);
  const activeTrack = useMemo(
    () => tracksToPlay.find((track) => track.trackUrl === activeTrackUrl),
    [tracksToPlay, activeTrackUrl]
  );
  const activeSurah = useMemo(
    () => (activeTrack ? surahs[activeTrack.surahNumber - 1] : selectedSurah),
    [activeTrack, selectedSurah]
  );

  const [preloadProgress, setPreloadProgress] = useState({ loaded: 0, total: 0 });
  const [isReady, setIsReady] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  // A play request is waiting for the audio to download.
  const [isLoading, setIsLoading] = useState(false);
  // Playback has begun since the audio was loaded, so its position is worth showing.
  const [hasStarted, setHasStarted] = useState(false);

  const buildAndAttachAudio = useCallback(async (tracks: TrackObject[]) => {
    const audioRef = audioPlayerRef.current;
    if (!audioRef || tracks.length === 0) return;

    const thisBuildId = ++buildIdRef.current;

    buildingRef.current = true;
    isReadyRef.current = false;
    setIsReady(false);
    setBuildError(null);

    const result = await buildConcatenatedAudio({
      tracks,
      onProgress: setPreloadProgress,
      isStale: () => buildIdRef.current !== thisBuildId,
    });

    if (buildIdRef.current !== thisBuildId) {
      return;
    }
    buildingRef.current = false;

    if (!result) {
      autoPlayAfterBuildRef.current = false;
      setIsLoading(false);
      setBuildError(
        "Failed to load audio. Some tracks may be unavailable or your network is too slow. Please try again."
      );
      return;
    }

    if (concatenatedBlobUrlRef.current) {
      URL.revokeObjectURL(concatenatedBlobUrlRef.current);
    }

    concatenatedBlobUrlRef.current = result.blobUrl;
    audioRef.src = result.blobUrl;
    trackOffsetsRef.current = result.offsets;

    const startOffset = result.offsets[startIndexAfterBuildRef.current] ?? result.offsets[0];
    startIndexAfterBuildRef.current = 0;
    if (startOffset) {
      if (startOffset.startTime > 0) audioRef.currentTime = startOffset.startTime;
      setActiveTrackUrl(startOffset.trackUrl);
      activeTrackUrlRef.current = startOffset.trackUrl;
    }

    resetRepeatProgress();
    isReadyRef.current = true;
    setIsReady(true);
    setIsLoading(false);
    setBuildError(null);

    if (autoPlayAfterBuildRef.current) {
      autoPlayAfterBuildRef.current = false;
      startPlaybackRef.current();
    }
  }, [resetRepeatProgress]);

  // ─── Document title reflects active ayat ───
  const title = useMemo(
    () => `${activeSurah.name} - Ayat ${activeAyatNumber} / ${activeSurah.numberOfAyats}`,
    [activeSurah.name, activeAyatNumber, activeSurah.numberOfAyats]
  );

  // Set further down; the media session only calls them from its handlers.
  const startPlaybackRef = useRef<() => void>(() => {});
  const seekToTrackRef = useRef<(trackUrl: TrackUrl) => void>(() => {});

  const { setPlaybackState, updateMediaSessionMetadata } = useMediaSession({
    artistName: appName,
    audioPlayerRef,
    intentToPlayRef,
    activeTrackUrlRef,
    trackOffsetsRef,
    startPlaybackRef,
    seekToTrackRef,
    setIsPlaying,
  });

  // Whatever changes the current ayah (a new selection, a seek, playback moving
  // on), the lock screen and car follow.
  useEffect(() => {
    if (activeTrackUrl) updateMediaSessionMetadata(activeTrackUrl);
  }, [activeTrackUrl, updateMediaSessionMetadata]);

  const startPlayback = useCallback(() => {
    const audioRef = audioPlayerRef.current;
    if (!audioRef || !isReadyRef.current) return;

    intentToPlayRef.current = true;

    updateMediaSessionMetadata();
    setPlaybackState("playing");

    setHasStarted(true);
    const p = audioRef.play();
    if (p) {
      p.then(() => setIsPlaying(true)).catch((e) => {
        console.error("play() failed:", e);
        intentToPlayRef.current = false;
        setIsPlaying(false);
      });
    }
  }, [updateMediaSessionMetadata, setPlaybackState]);

  /**
   * Downloads the audio, then plays from a track (an index into tracksToPlay).
   * A build already under way for the same tracks is joined, not restarted.
   */
  const loadThenPlay = useCallback(
    (index: number) => {
      startIndexAfterBuildRef.current = Math.max(index, 0);
      autoPlayAfterBuildRef.current = true;
      setIsLoading(true);
      if (!buildingRef.current) buildAndAttachAudio(tracksToPlayRef.current);
    },
    [buildAndAttachAudio]
  );

  /** Stops a download a play request started; the audio is fetched again on the next Play. */
  const cancelLoading = useCallback(() => {
    buildIdRef.current++; // the build under way is now stale and stops fetching
    buildingRef.current = false;
    autoPlayAfterBuildRef.current = false;
    setIsLoading(false);
    setPreloadProgress({ loaded: 0, total: 0 });
  }, []);

  useEffect(() => {
    // The media session is set up before startPlayback exists, so it calls
    // through this ref; filling it in once both exist is the point of the ref.
    // eslint-disable-next-line react-hooks/immutability
    startPlaybackRef.current = () => {
      if (isReadyRef.current) startPlayback();
      else {
        const index = tracksToPlayRef.current.findIndex((t) => t.trackUrl === activeTrackUrlRef.current);
        loadThenPlay(index);
      }
    };
  }, [startPlayback, loadThenPlay]);

  // ─── Seek to a track's offset and play ───
  const seekToIndex = useCallback((index: number) => {
    const audioRef = audioPlayerRef.current;
    if (!audioRef) return;
    if (!isReadyRef.current) {
      loadThenPlay(index);
      return;
    }

    const offset = trackOffsetsRef.current[index];
    if (offset) {
      audioRef.currentTime = offset.startTime;
      resetRepeatProgress();
      setActiveTrackUrl(offset.trackUrl);
      activeTrackUrlRef.current = offset.trackUrl;
      startPlayback();
    }
  }, [startPlayback, resetRepeatProgress, loadThenPlay]);

  // Offsets match tracksToPlay once built; before that, the track list itself gives the index.
  const seekToTrack = useCallback(
    (trackUrl: TrackUrl) => {
      const index = tracksToPlayRef.current.findIndex((t) => t.trackUrl === trackUrl);
      if (index >= 0) seekToIndex(index);
    },
    [seekToIndex]
  );

  useEffect(() => { seekToTrackRef.current = seekToTrack; }, [seekToTrack]);

  const onIncreasePlaybackRate = useCallback(() => {
    setPlaybackRate((currentRate) => clampPlaybackRate(currentRate + PLAYBACK_RATE_STEP));
  }, [setPlaybackRate]);

  const onDecreasePlaybackRate = useCallback(() => {
    setPlaybackRate((currentRate) => clampPlaybackRate(currentRate - PLAYBACK_RATE_STEP));
  }, [setPlaybackRate]);

  /** Sets an exact speed, kept within the allowed range and steps. */
  const changePlaybackRate = useCallback(
    (rate: number) => setPlaybackRate(clampPlaybackRate(rate)),
    [setPlaybackRate]
  );

  const canIncreasePlaybackRate = playbackRate < MAX_PLAYBACK_RATE;
  const canDecreasePlaybackRate = playbackRate > MIN_PLAYBACK_RATE;

  // ─── Pause ───
  const pauseAyat = useCallback(() => {
    intentToPlayRef.current = false;
    audioPlayerRef.current?.pause();
    setIsPlaying(false);
    setPlaybackState("paused");
  }, [setPlaybackState]);

  // ─── Stop everything ───
  const handleStopAll = useCallback(() => {
    intentToPlayRef.current = false;
    setIsPlaying(false);
    const elm = audioPlayerRef.current;
    if (elm) {
      elm.pause();
      elm.currentTime = 0;
    }
    setPlaybackState("none");
  }, [setPlaybackState]);

  // ─── Public handlers ───
  const handlePlay = useCallback(
    ({ activeTrackUrl }: { activeTrackUrl: TrackUrl }) => {
      if (!activeTrackUrl) seekToIndex(0);
      else seekToTrack(activeTrackUrl);
    },
    [seekToIndex, seekToTrack]
  );

  const handlePause = useCallback(() => pauseAyat(), [pauseAyat]);

  const handleReset = useCallback(() => {
    const audioRef = audioPlayerRef.current;
    if (!audioRef) return;
    if (!isReadyRef.current) {
      seekToIndex(0);
      return;
    }
    audioRef.currentTime = 0;
    resetRepeatProgress();
    if (trackOffsetsRef.current.length > 0) {
      const first = trackOffsetsRef.current[0];
      setActiveTrackUrl(first.trackUrl);
      activeTrackUrlRef.current = first.trackUrl;
    }
    startPlayback();
  }, [startPlayback, resetRepeatProgress, seekToIndex]);

  const handleAyatClick = useCallback(
    (trackUrl: TrackUrl) => seekToTrack(trackUrl),
    [seekToTrack]
  );

  useAudioElementEvents({
    audioPlayerRef,
    intentToPlayRef,
    repeatRef,
    repeatProgressRef,
    trackOffsetsRef,
    activeTrackUrlRef,
    setActiveTrackUrl,
    setIsPlaying,
    onTrackChanged: () => {
      updateMediaSessionMetadata(activeTrackUrlRef.current);
      scrollTrackIntoView(activeTrackUrlRef.current);
    },
    onPlaybackStopped: () => setPlaybackState("none"),
    onRepeatProgress: publishRepeatProgress,
  });

  // ─── Drop the old audio when the tracks change ───
  // It is built again on the next play request, or now if one is waiting
  // (loadSelection({ autoPlay }) or a playlist started from the sheet).
  useEffect(() => {
    if (!tracksToPlay.length) return;
    // Stopping and unloading the <audio> element is outside React, so this is
    // an effect; the state it resets belongs to that same audio.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    handleStopAll();
    buildIdRef.current++; // a build of the old tracks is now stale
    buildingRef.current = false;
    isReadyRef.current = false;
    setIsReady(false);
    setHasStarted(false);
    setBuildError(null);
    setPreloadProgress({ loaded: 0, total: 0 });
    trackOffsetsRef.current = [];
    const audio = audioPlayerRef.current;
    if (audio) {
      audio.removeAttribute("src");
      audio.load();
    }
    if (concatenatedBlobUrlRef.current) {
      URL.revokeObjectURL(concatenatedBlobUrlRef.current);
      concatenatedBlobUrlRef.current = "";
    }
    const first = tracksToPlay[startIndexAfterBuildRef.current] ?? tracksToPlay[0];
    setActiveTrackUrl(first.trackUrl);
    activeTrackUrlRef.current = first.trackUrl;
    resetRepeatProgress();
    if (autoPlayAfterBuildRef.current) {
      setIsLoading(true);
      buildAndAttachAudio(tracksToPlay);
    } else {
      setIsLoading(false);
    }
  }, [tracksToPlay, handleStopAll, buildAndAttachAudio, resetRepeatProgress]);

  useEffect(() => {
    if (!isReady || !intentToPlayRef.current || isPlaying) return;
    startPlayback();
  }, [isReady, isPlaying, startPlayback]);


  const loadSelection = useCallback(
    ({
      surahNumber,
      ayatRange,
      autoPlay,
    }: {
      surahNumber: number;
      ayatRange: SelectionRange;
      autoPlay?: boolean;
    }) => {
      autoPlayAfterBuildRef.current = Boolean(autoPlay);
      startIndexAfterBuildRef.current = 0;
      setPlaylist(null);
      setSurahNumber(surahNumber);
      setAyatRange(ayatRange);
    },
    [setAyatRange, setSurahNumber, setPlaylist]
  );

  /** Plays the playlist from a track (an index into its queue). Already loaded, it just seeks. */
  const playPlaylist = useCallback(
    (next: Playlist, startIndex = 0) => {
      if (samePlayback(playlist, next)) {
        if (playlist !== next) setPlaylist(next); // a new name or days, same audio
        seekToIndex(startIndex); // loads first if needed
        return;
      }
      // The tracks change, so the audio is built for them and plays once ready.
      startIndexAfterBuildRef.current = startIndex;
      autoPlayAfterBuildRef.current = true;
      setPlaylist(next);
    },
    [playlist, setPlaylist, seekToIndex]
  );

  /** Keeps the playing copy in step after the playlist is edited, without starting playback. */
  const updateActivePlaylist = useCallback(
    (updated: Playlist) => {
      if (playlist?.id === updated.id) setPlaylist(updated);
    },
    [playlist, setPlaylist]
  );


  const addCurrentSelectionToBookmarks = useCallback(() => {
    const newBookmark: Bookmark = {
      id: createId(),
      label: getSelectionLabel(surahNumber, ayatRange),
      surahNumber,
      ayatRange,
      createdAt: Date.now(),
    };
    setBookmarks((currentBookmarks) => {
      const exists = currentBookmarks.some(
        (bookmark) =>
          bookmark.surahNumber === surahNumber &&
          bookmark.ayatRange[0] === ayatRange[0] &&
          bookmark.ayatRange[1] === ayatRange[1]
      );

      if (exists) {
        return currentBookmarks;
      }

      return [newBookmark, ...currentBookmarks];
    });
  }, [surahNumber, ayatRange, setBookmarks]);

  const removeBookmark = useCallback(
    (bookmarkId: string) => {
      setBookmarks((currentBookmarks) =>
        currentBookmarks.filter((bookmark) => bookmark.id !== bookmarkId)
      );
    },
    [setBookmarks]
  );

  const reorderBookmarks = useCallback(
    (sourceBookmarkId: string, targetBookmarkId: string) => {
      if (sourceBookmarkId === targetBookmarkId) {
        return;
      }

      setBookmarks((currentBookmarks) => {
        const sourceIndex = currentBookmarks.findIndex((bookmark) => bookmark.id === sourceBookmarkId);
        const targetIndex = currentBookmarks.findIndex((bookmark) => bookmark.id === targetBookmarkId);

        if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) {
          return currentBookmarks;
        }

        const nextBookmarks = [...currentBookmarks];
        const [movedBookmark] = nextBookmarks.splice(sourceIndex, 1);
        nextBookmarks.splice(targetIndex, 0, movedBookmark);
        return nextBookmarks;
      });
    },
    [setBookmarks]
  );

  // Retry audio build on demand
  const retryAudioBuild = useCallback(() => {
    const index = tracksToPlayRef.current.findIndex((t) => t.trackUrl === activeTrackUrlRef.current);
    loadThenPlay(index);
  }, [loadThenPlay]);

  // Update document title
  useEffect(() => {
    document.title = `${title} - ${appName}`;
  }, [title]);

  // Resume playback on visibility restore (e.g., screen unlock)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && intentToPlayRef.current) {
        const audioRef = audioPlayerRef.current;
        if (audioRef && audioRef.paused) {
          audioRef.play().catch(console.error);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleVisibilityChange);
    };
  }, []);

  // Ensure audio element has proper attributes for background playback
  useEffect(() => {
    const audioRef = audioPlayerRef.current;
    if (audioRef) {
      audioRef.playbackRate = playbackRate;
      audioRef.defaultPlaybackRate = playbackRate;
      audioRef.setAttribute("playsinline", "true");
      audioRef.setAttribute("webkit-playsinline", "true");
    }
  }, [playbackRate]);

  useEffect(() => {
    return () => {
      if (concatenatedBlobUrlRef.current) {
        URL.revokeObjectURL(concatenatedBlobUrlRef.current);
      }
    };
  }, []);

  return {
    // State
    isPlaying,
    activeTrackUrl,
    activeAyatNumber,
    qariKey,
    setQariKey,
    surah: selectedSurah,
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
    playbackRate,
    changePlaybackRate,
    onIncreasePlaybackRate,
    onDecreasePlaybackRate,
    canIncreasePlaybackRate,
    canDecreasePlaybackRate,
    tracksToPlay,
    audioPlayerRef,
    preloadProgress,
    isReady,
    isLoading,
    hasStarted,
    buildError,
    // Handlers
    handlePlay,
    handlePause,
    handleReset,
    handleAyatClick,
    cancelLoading,
    retryAudioBuild,
  };
};

export default useQuranPlayer;
