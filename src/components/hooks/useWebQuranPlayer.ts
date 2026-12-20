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
import { buildConcatenatedAudio, type BuiltAudio } from "./quranPlayer/buildConcatenatedAudio";
import { chunkAt, chunkHolds, nextChunkStart } from "./quranPlayer/chunks";
import type { PlaybackPosition, SeekTo, SubscribeToPosition } from "./quranPlayer/position";
import type { TrackOffset } from "./quranPlayer/types";
import {
  freshRepeatCounters,
  freshRepeatProgress,
  useAudioElementEvents,
  type RepeatCounters,
  type RepeatProgress,
} from "./quranPlayer/useAudioElementEvents";
import { useRepeatSettings } from "./quranPlayer/repeatSettings";
import { useAndroidKeepAlive } from "./quranPlayer/useAndroidKeepAlive";
import { useMediaPosition } from "./quranPlayer/useMediaPosition";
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
 * the screen is locked), we decode the tracks into a single blob and set it
 * as the src once. A long range is split into pieces of up to CHUNK_AYAHS
 * (see chunks.ts), each built while the one before it plays, so memory stays
 * bounded and Play starts after one piece; src changes only between pieces.
 * During playback, timeupdate tracks which ayat is active from each track's
 * offset in the piece.
 *
 * This means:
 * - No src changes within a piece, so a locked Android screen keeps playing
 * - Seeking to an ayat = seeking to its offset, or loading its piece
 * - Repeat = seek back to the ayat's start (per-ayat repeat), or back to the
 *   range's first piece when the last one ends (range repeat)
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

  // ─── Pieces of a long range (see chunks.ts) ───
  // The audio holds the tracks from chunkStartRef on; trackOffsetsRef[i] is tracksToPlay[chunkStart + i].
  const chunkStartRef = useRef(0);
  // Where a build under way starts, so a play request inside it joins it.
  const buildingStartRef = useRef(0);
  // The next piece, built while this one plays, and the tracks it was built for.
  const nextChunkRef = useRef<{ start: number; tracks: TrackObject[]; result: Promise<BuiltAudio | null> } | null>(null);

  /** Forgets the piece built ahead, freeing its audio once it is ready. */
  const dropNextChunk = useCallback(() => {
    nextChunkRef.current?.result.then((built) => built && URL.revokeObjectURL(built.blobUrl));
    nextChunkRef.current = null;
  }, []);

  /**
   * Builds the piece that follows the one starting at `start`, ready for when
   * it ends: the next one, or the first again when the range repeats.
   */
  const buildNextChunk = useCallback(
    (start: number) => {
      dropNextChunk();
      const tracks = tracksToPlayRef.current;
      const repeats = repeatRef.current.whole !== 1;
      const next = nextChunkStart(start, tracks.length) ?? (repeats && start !== 0 ? 0 : null);
      if (next === null) return;
      nextChunkRef.current = {
        start: next,
        tracks,
        result: buildConcatenatedAudio({
          tracks: chunkAt(tracks, next),
          onProgress: () => {},
          isStale: () => tracksToPlayRef.current !== tracks,
        }),
      };
    },
    [dropNextChunk]
  );

  /**
   * Loads the piece of the range that starts at track `start` into the audio
   * element: the one built ahead if it is that piece, otherwise built now.
   * `keepProgress` carries the repeat count over, for the next piece of the
   * same pass; a new position starts it again.
   */
  const loadChunk = useCallback(
    async (start: number, keepProgress = false) => {
      const audioRef = audioPlayerRef.current;
      const tracks = tracksToPlayRef.current;
      if (!audioRef || tracks.length === 0) return;

      const thisBuildId = ++buildIdRef.current;
      buildingRef.current = true;
      buildingStartRef.current = start;
      isReadyRef.current = false;
      setIsReady(false);
      setBuildError(null);
      // The old piece falls silent now, and its offsets no longer move the current ayah.
      audioRef.pause();
      trackOffsetsRef.current = [];

      const ahead = nextChunkRef.current;
      const prebuilt = ahead && ahead.start === start && ahead.tracks === tracks ? ahead.result : null;
      if (prebuilt) nextChunkRef.current = null;
      else setIsLoading(true);
      const result = await (prebuilt ??
        buildConcatenatedAudio({
          tracks: chunkAt(tracks, start),
          onProgress: setPreloadProgress,
          isStale: () => buildIdRef.current !== thisBuildId,
        }));

      if (buildIdRef.current !== thisBuildId) {
        if (result) URL.revokeObjectURL(result.blobUrl);
        return;
      }
      buildingRef.current = false;

      if (!result) {
        autoPlayAfterBuildRef.current = false;
        intentToPlayRef.current = false;
        setIsPlaying(false);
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
      chunkStartRef.current = start;

      // A play request for a later ayah of this piece starts there.
      const startOffset = result.offsets[startIndexAfterBuildRef.current - start] ?? result.offsets[0];
      startIndexAfterBuildRef.current = 0;
      if (startOffset) {
        if (startOffset.startTime > 0) audioRef.currentTime = startOffset.startTime;
        setActiveTrackUrl(startOffset.trackUrl);
        activeTrackUrlRef.current = startOffset.trackUrl;
      }

      if (keepProgress) {
        repeatProgressRef.current.ayatIndex = -1;
        repeatProgressRef.current.ayatPlay = 1;
        publishRepeatProgress();
      } else {
        resetRepeatProgress();
      }
      isReadyRef.current = true;
      setIsReady(true);
      setIsLoading(false);
      setBuildError(null);
      buildNextChunk(start);

      if (autoPlayAfterBuildRef.current) {
        autoPlayAfterBuildRef.current = false;
        startPlaybackRef.current();
      }
    },
    [resetRepeatProgress, publishRepeatProgress, buildNextChunk]
  );

  // ─── Document title reflects active ayat ───
  const title = useMemo(
    () => `${activeSurah.name} - Ayat ${activeAyatNumber} / ${activeSurah.numberOfAyats}`,
    [activeSurah.name, activeAyatNumber, activeSurah.numberOfAyats]
  );

  // Set further down; the media session only calls them from its handlers.
  const startPlaybackRef = useRef<() => void>(() => {});
  const seekToTrackRef = useRef<(trackUrl: TrackUrl) => void>(() => {});

  const keepAliveRef = useAndroidKeepAlive({ audioPlayerRef, active: isPlaying || isLoading });

  const { setPlaybackState, updateMediaSessionMetadata } = useMediaSession({
    artistName: appName,
    audioPlayerRef,
    keepAliveRef,
    intentToPlayRef,
    activeTrackUrlRef,
    tracksRef: tracksToPlayRef,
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
    // Set now, not when play() resolves: useAndroidKeepAlive needs loading and playing to leave no gap.
    setIsPlaying(true);
    const p = audioRef.play();
    if (p) {
      p.catch((e) => {
        console.error("play() failed:", e);
        intentToPlayRef.current = false;
        setIsPlaying(false);
      });
    }
  }, [updateMediaSessionMetadata, setPlaybackState]);

  /**
   * Downloads the audio, then plays from a track (an index into tracksToPlay).
   * A build already under way for the piece holding that track is joined, not restarted.
   */
  const loadThenPlay = useCallback(
    (index: number) => {
      const target = Math.max(index, 0);
      startIndexAfterBuildRef.current = target;
      autoPlayAfterBuildRef.current = true;
      setIsLoading(true);
      const joining =
        buildingRef.current && chunkHolds(buildingStartRef.current, target, tracksToPlayRef.current.length);
      if (!joining) loadChunk(target);
    },
    [loadChunk]
  );

  /** Stops a download a play request started; the audio is fetched again on the next Play. */
  const cancelLoading = useCallback(() => {
    buildIdRef.current++; // the build under way is now stale and stops fetching
    buildingRef.current = false;
    autoPlayAfterBuildRef.current = false;
    intentToPlayRef.current = false;
    setIsPlaying(false);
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

    // An ayah in another piece of the range loads that piece.
    const offset = trackOffsetsRef.current[index - chunkStartRef.current];
    if (!offset) {
      loadThenPlay(index);
      return;
    }
    audioRef.currentTime = offset.startTime;
    resetRepeatProgress();
    setActiveTrackUrl(offset.trackUrl);
    activeTrackUrlRef.current = offset.trackUrl;
    startPlayback();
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

  /** Where playback is in the whole range, or null while a piece loads. */
  const getPosition = useCallback((): PlaybackPosition | null => {
    const audio = audioPlayerRef.current;
    const offsets = trackOffsetsRef.current;
    if (!audio || !isReadyRef.current || offsets.length === 0) return null;
    // A seek can land a hair before the ayah's start; the same leeway as in useAudioElementEvents.
    const found = offsets.findIndex((o) => audio.currentTime < o.endTime - 0.05);
    const inChunk = found === -1 ? offsets.length - 1 : found;
    const { startTime, endTime } = offsets[inChunk];
    return {
      index: chunkStartRef.current + inChunk,
      positionSeconds: Math.min(Math.max(audio.currentTime - startTime, 0), endTime - startTime),
      durationSeconds: endTime - startTime,
    };
  }, []);

  const subscribeToPosition = useCallback<SubscribeToPosition>(
    (listener) => {
      const audio = audioPlayerRef.current;
      if (!audio) return () => {};
      const publish = () => {
        const position = getPosition();
        if (position) listener(position);
      };
      publish();
      audio.addEventListener("timeupdate", publish);
      audio.addEventListener("seeked", publish);
      return () => {
        audio.removeEventListener("timeupdate", publish);
        audio.removeEventListener("seeked", publish);
      };
    },
    [getPosition]
  );

  /** Moves to a place in the range and keeps the pass count; paused stays paused. */
  const seekTo = useCallback<SeekTo>(
    (index, fraction = 0) => {
      const audio = audioPlayerRef.current;
      const track = tracksToPlayRef.current[index];
      if (!audio || !track) return;
      activeTrackUrlRef.current = track.trackUrl;
      setActiveTrackUrl(track.trackUrl);

      const offset = isReadyRef.current ? trackOffsetsRef.current[index - chunkStartRef.current] : undefined;
      if (!offset) {
        startIndexAfterBuildRef.current = index;
        autoPlayAfterBuildRef.current ||= intentToPlayRef.current;
        setIsLoading(true);
        loadChunk(index, true);
        return;
      }
      // Just short of the end, so the very end of the bar still has something to play.
      const last = offset.endTime - 0.1;
      audio.currentTime = Math.min(offset.startTime + fraction * (offset.endTime - offset.startTime), last);
      repeatProgressRef.current.ayatIndex = -1;
      repeatProgressRef.current.ayatPlay = 1;
      publishRepeatProgress();
    },
    [loadChunk, publishRepeatProgress]
  );

  useMediaPosition({ audioPlayerRef, getPosition, seekTo });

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
    keepAliveRef.current?.pause();
    audioPlayerRef.current?.pause();
    setIsPlaying(false);
    setPlaybackState("paused");
  }, [setPlaybackState, keepAliveRef]);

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
      const audio = audioPlayerRef.current;
      const pausedHere =
        isReadyRef.current && audio && !audio.ended && audio.currentTime > 0 && activeTrackUrl === activeTrackUrlRef.current;
      if (pausedHere) startPlayback(); // goes on from where it was paused
      else if (!activeTrackUrl) seekToIndex(0);
      else seekToTrack(activeTrackUrl);
    },
    [seekToIndex, seekToTrack, startPlayback]
  );

  const handlePause = useCallback(() => pauseAyat(), [pauseAyat]);

  const handleReset = useCallback(() => seekToIndex(0), [seekToIndex]);

  const handleAyatClick = useCallback(
    (trackUrl: TrackUrl) => seekToTrack(trackUrl),
    [seekToTrack]
  );

  // Paused while the next piece loaded, it stays paused.
  const continuePlaying = () => {
    if (intentToPlayRef.current) startPlayback();
  };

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
    playNextChunk: () => {
      const next = nextChunkStart(chunkStartRef.current, tracksToPlayRef.current.length);
      if (next === null) return false;
      loadChunk(next, true).then(continuePlaying);
      return true;
    },
    replayRange: () => {
      if (chunkStartRef.current === 0 && nextChunkStart(0, tracksToPlayRef.current.length) === null) return false;
      loadChunk(0, true).then(continuePlaying);
      return true;
    },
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
    dropNextChunk();
    chunkStartRef.current = 0;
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
      loadChunk(startIndexAfterBuildRef.current);
    } else {
      setIsLoading(false);
    }
  }, [tracksToPlay, handleStopAll, loadChunk, dropNextChunk, resetRepeatProgress]);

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
    subscribeToPosition,
    seekTo,
  };
};

export default useQuranPlayer;
