import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useLocalStorage } from "usehooks-ts";
import { appName, surahs } from "../../_main/config";
import type { TrackObject, TrackUrl } from "../../_main/types";
import { getLocalPaths, subscribeToDownloadChanges } from "../../native-audio/downloadManager";
import { NativeQuranAudio, type QueueTrack } from "../../native-audio";
import type { Bookmark, SelectionRange } from "../controls/libraryTypes";
import { defaultQariKey, type QariKey } from "../controls/qari";
import { getPlaylistTracks, playbackKey, samePlayback, type Playlist } from "../playlists/playlists";
import { getActiveAyatNumber, getTracksToPlay, scrollTrackIntoView } from "../utils";
import { baseTrackUrl, expandForQueue, REPEAT_FOREVER, useRepeatSettings } from "./quranPlayer/repeatSettings";
import { queueToTrack, trackToQueue, type SeekTo, type SubscribeToPosition } from "./quranPlayer/position";
import { freshRepeatCounters, type RepeatCounters } from "./quranPlayer/useAudioElementEvents";

const PLAYBACK_RATE_STEP = 0.1;
const MIN_PLAYBACK_RATE = 1;
const MAX_PLAYBACK_RATE = 3;

const clampPlaybackRate = (rate: number) => {
  const rounded = Math.round(rate / PLAYBACK_RATE_STEP) * PLAYBACK_RATE_STEP;
  return Math.min(MAX_PLAYBACK_RATE, Math.max(MIN_PLAYBACK_RATE, rounded));
};

const createId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const getSelectionLabel = (selectedSurahNumber: number, selectedAyatRange: SelectionRange) => {
  const selectedSurah = surahs[selectedSurahNumber - 1];
  if (!selectedSurah) return `Surah #${selectedSurahNumber}`;

  const [startAyatNumber, endAyatNumber] = selectedAyatRange;
  const isFullSurah = startAyatNumber === 1 && endAyatNumber === selectedSurah.numberOfAyats;

  if (isFullSurah) return `${selectedSurah.number}. ${selectedSurah.name} (Full Surah)`;
  return `${selectedSurah.number}. ${selectedSurah.name} (Ayat ${startAyatNumber}-${endAyatNumber})`;
};

const nullAudioRef: MutableRefObject<HTMLAudioElement | null> = { current: null };

const QUEUE_ERROR_MESSAGE =
  "Failed to load audio. Some tracks may be unavailable or your network is too slow. Please try again.";

const useNativeQuranPlayer = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTrackUrl, setActiveTrackUrl] = useState<TrackUrl>("" as TrackUrl);
  const [qariKey, setQariKey] = useLocalStorage<QariKey>("qariKey", defaultQariKey);
  const [surahNumber, setSurahNumber] = useLocalStorage<number>("surahNumber", 1);
  const [ayatRange, setAyatRange] = useLocalStorage<[number, number]>("ayatRange", [1, surahs[0].numberOfAyats]); // the whole first surah
  const [bookmarks, setBookmarks] = useLocalStorage<Bookmark[]>("bookmarks", []);
  const { repeat, setEach, setWhole } = useRepeatSettings();
  const [playbackRate, setPlaybackRate] = useLocalStorage<number>("playbackRate", 1);
  const [autoAdvanceSurah, setAutoAdvanceSurah] = useLocalStorage<boolean>("autoAdvanceSurah", false);
  // While set, the playlist plays instead of the surah and range above.
  const [playlist, setPlaylist] = useLocalStorage<Playlist | null>("activePlaylist", null);
  // A playlist has its own end, so it never runs on into the following surahs.
  const continuesToNextSurah = autoAdvanceSurah && !playlist;

  const [isReady, setIsReady] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [preloadProgress] = useState({ loaded: 0, total: 0 });
  // A play request is waiting for the queue to be set.
  const [isLoading, setIsLoading] = useState(false);
  // Playback has begun since the queue was set, so its position is worth showing.
  const [hasStarted, setHasStarted] = useState(false);
  // True while a queue is being set, so a second play request joins it.
  const buildingRef = useRef(false);

  const isPlayingRef = useRef(false);
  const activeTrackUrlRef = useRef<TrackUrl>("" as TrackUrl);
  // Queue entry ids (a repeated ayat appears several times) and their tracks.
  const queueEntriesRef = useRef<{ id: string; track: TrackObject }[]>([]);
  const buildIdRef = useRef(0);
  // Set by loadSelection({ autoPlay: true }); playback starts once the new queue is ready.
  const autoPlayRef = useRef(false);
  // Where the next queue starts, as an index into tracksToPlay (a playlist can start mid-way).
  const pendingStartIndexRef = useRef<number | null>(null);
  const isReadyRef = useRef(false);

  // Repeat counters come from the queue position: each ayat appears `each`
  // times in a row, and a pass is one run through the range. A looping range
  // restarts the queue, which is counted as a new pass.
  const [repeatCounters, setRepeatCounters] = useState<RepeatCounters>(freshRepeatCounters);
  const queueShapeRef = useRef({ trackCount: 0, each: 1 });
  const lastQueueIndexRef = useRef(-1);
  // The queue entry playing and its length, as last reported.
  const queueIndexRef = useRef(0);
  const currentDurationRef = useRef(0);
  const loopCountRef = useRef(0);

  const publishQueueIndex = useCallback((index: number) => {
    const entries = queueEntriesRef.current;
    const { trackCount, each } = queueShapeRef.current;
    if (index < 0 || trackCount === 0) return;
    const wrapped = index === 0 && lastQueueIndexRef.current === entries.length - 1 && entries.length > 1;
    if (wrapped) loopCountRef.current += 1;
    lastQueueIndexRef.current = index;
    const ayatPlay = (index % each) + 1;
    const rangePass = Math.floor(index / (trackCount * each)) + 1 + loopCountRef.current;
    setRepeatCounters((prev) =>
      prev.ayatPlay === ayatPlay && prev.rangePass === rangePass ? prev : { ayatPlay, rangePass }
    );
  }, []);

  // A jump the user asked for starts the counting again.
  const resetQueueCounting = useCallback(() => {
    lastQueueIndexRef.current = -1;
    loopCountRef.current = 0;
  }, []);

  const selectedSurah = useMemo(() => surahs[surahNumber - 1], [surahNumber]);

  // Keyed on the passages only, so renaming the playing playlist doesn't rebuild its queue.
  const playlistKey = playbackKey(playlist);
  const tracksToPlay = useMemo(
    () => (playlist ? getPlaylistTracks(playlist, qariKey) : getTracksToPlay(ayatRange, surahNumber, qariKey)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playlistKey, ayatRange, surahNumber, qariKey]
  );

  const activeAyatNumber = useMemo(() => getActiveAyatNumber(activeTrackUrl), [activeTrackUrl]);
  const activeTrack = useMemo(
    () => tracksToPlay.find((track) => track.trackUrl === activeTrackUrl),
    [tracksToPlay, activeTrackUrl]
  );
  const activeSurah = useMemo(
    () => (activeTrack ? surahs[activeTrack.surahNumber - 1] : selectedSurah),
    [activeTrack, selectedSurah]
  );

  const title = useMemo(
    () => `${activeSurah.name} - Ayat ${activeAyatNumber} / ${activeSurah.numberOfAyats}`,
    [activeSurah.name, activeAyatNumber, activeSurah.numberOfAyats]
  );

  // ─── Build a track list that optionally continues into subsequent surahs ───
  const buildQueueTracks = useCallback((): TrackObject[] => {
      let tracks = tracksToPlay;

      if (continuesToNextSurah) {
        let nextSurahNumber = surahNumber + 1;
        while (nextSurahNumber <= surahs.length) {
          const nextSurah = surahs[nextSurahNumber - 1];
          tracks = tracks.concat(
            getTracksToPlay([1, nextSurah.numberOfAyats], nextSurahNumber, qariKey)
          );
          nextSurahNumber++;
        }
      }

      return tracks;
    }, [tracksToPlay, continuesToNextSurah, surahNumber, qariKey]);

  const buildAndSetQueue = useCallback(
    async (requestedStartIndex = 0, keepTrackUrl?: TrackUrl) => {
      const thisBuildId = ++buildIdRef.current;
      buildingRef.current = true;
      isReadyRef.current = false;
      setIsReady(false);
      setBuildError(null);

      try {
        const tracks = buildQueueTracks();
        if (tracks.length === 0) {
          buildingRef.current = false;
          setIsLoading(false);
          return;
        }

        const localPaths = await getLocalPaths();
        const entries = expandForQueue(tracks, repeat, !continuesToNextSurah);
        const queueTracks: QueueTrack[] = entries.map(({ id, track }) => {
          const surah = surahs[track.surahNumber - 1];
          return {
            id,
            url: track.trackUrl,
            localPath: localPaths.get(track.trackUrl),
            title: `${surah.name} - Ayat ${track.ayatNumber} / ${surah.numberOfAyats}`,
            album: surah.name,
            artist: appName,
          };
        });

        if (buildIdRef.current !== thisBuildId) return;

        const keptIndex = keepTrackUrl
          ? entries.findIndex(({ track }) => track.trackUrl === keepTrackUrl)
          : -1;
        // Each track appears `each` times in a row, so track i starts at entry i * each.
        const pendingStart = pendingStartIndexRef.current;
        const startIndex =
          pendingStart !== null && entries[pendingStart * repeat.each]
            ? pendingStart * repeat.each
            : keptIndex >= 0
              ? keptIndex
              : requestedStartIndex;

        queueEntriesRef.current = entries;
        queueIndexRef.current = startIndex;
        queueShapeRef.current = { trackCount: tracks.length, each: repeat.each };

        await NativeQuranAudio.setQueue({
          tracks: queueTracks,
          startIndex,
          playbackRate,
        });

        if (buildIdRef.current !== thisBuildId) return;
        pendingStartIndexRef.current = null;

        const activeTrack = (entries[startIndex] ?? entries[0]).track;
        activeTrackUrlRef.current = activeTrack.trackUrl;
        setActiveTrackUrl(activeTrack.trackUrl);
        resetQueueCounting();
        publishQueueIndex(entries[startIndex] ? startIndex : 0);
        buildingRef.current = false;
        isReadyRef.current = true;
        setIsReady(true);
        setIsLoading(false);
        if (autoPlayRef.current) {
          autoPlayRef.current = false;
          NativeQuranAudio.play().catch(console.error);
        }
      } catch (error) {
        console.error("Failed to build native queue:", error);
        if (buildIdRef.current === thisBuildId) {
          buildingRef.current = false;
          autoPlayRef.current = false;
          setIsLoading(false);
        }
        setBuildError(QUEUE_ERROR_MESSAGE);
      }
    },
    [buildQueueTracks, playbackRate, repeat, continuesToNextSurah, resetQueueCounting, publishQueueIndex]
  );

  // When what plays changes (selection, playlist, qari or auto-advance), the
  // old queue is dropped. The new one is set on the next play request, or now
  // if one is waiting: nothing streams for someone who only reads.
  useEffect(() => {
    if (autoPlayRef.current) {
      setIsLoading(true);
      buildAndSetQueue(0);
      return;
    }
    buildIdRef.current++; // a queue being set for the old tracks is now stale
    buildingRef.current = false;
    isReadyRef.current = false;
    setIsReady(false);
    setIsLoading(false);
    setHasStarted(false);
    setBuildError(null);
    if (isPlayingRef.current) NativeQuranAudio.pause().catch(console.error);
    const first = tracksToPlay[pendingStartIndexRef.current ?? 0] ?? tracksToPlay[0];
    if (first) {
      activeTrackUrlRef.current = first.trackUrl;
      setActiveTrackUrl(first.trackUrl);
    }
    resetQueueCounting();
    setRepeatCounters(freshRepeatCounters());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracksToPlay, continuesToNextSurah]);

  // Repeat counts change the queue but not what is selected, so stay on the
  // ayat that is current instead of jumping back to the start.
  const isFirstRepeatRun = useRef(true);
  useEffect(() => {
    if (isFirstRepeatRun.current) {
      isFirstRepeatRun.current = false;
      return;
    }
    if (!isReadyRef.current) return; // no queue yet: the next one is built with these counts
    buildAndSetQueue(0, activeTrackUrlRef.current || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repeat.each, repeat.whole]);

  const buildAndSetQueueRef = useRef(buildAndSetQueue);
  useEffect(() => {
    buildAndSetQueueRef.current = buildAndSetQueue;
  }, [buildAndSetQueue]);

  // A queued local path dies with its file, but a new download can wait for
  // the next rebuild rather than interrupting playback.
  useEffect(() => {
    return subscribeToDownloadChanges((change) => {
      if (!isReadyRef.current) return; // no queue yet
      if (change === "added" && isPlayingRef.current) return;
      const index = queueEntriesRef.current.findIndex(
        ({ track }) => track.trackUrl === activeTrackUrlRef.current
      );
      buildAndSetQueueRef.current(Math.max(index, 0));
    });
  }, []);

  useEffect(() => {
    const handles = [
      NativeQuranAudio.addListener("trackChanged", ({ trackId }) => {
        const trackUrl = baseTrackUrl(trackId) as TrackUrl;
        activeTrackUrlRef.current = trackUrl;
        setActiveTrackUrl(trackUrl);
        publishQueueIndex(queueEntriesRef.current.findIndex(({ id }) => id === trackId));
        scrollTrackIntoView(trackUrl);
      }),
      NativeQuranAudio.addListener("playbackState", ({ isPlaying: playing }) => {
        isPlayingRef.current = playing;
        setIsPlaying(playing);
        if (playing) setHasStarted(true);
      }),
      NativeQuranAudio.addListener("queueEnded", () => {
        isPlayingRef.current = false;
        setIsPlaying(false);
      }),
      NativeQuranAudio.addListener("playbackError", ({ message }) => {
        console.error("Native playback error:", message);
        setBuildError(QUEUE_ERROR_MESSAGE);
      }),
    ];

    return () => {
      handles.forEach((handle) => handle.then((h) => h.remove()));
    };
  }, [publishQueueIndex]);

  useEffect(() => {
    NativeQuranAudio.setRepeat({ enabled: repeat.whole === REPEAT_FOREVER && !continuesToNextSurah }).catch(
      console.error
    );
  }, [repeat.whole, continuesToNextSurah]);

  useEffect(() => {
    NativeQuranAudio.setPlaybackRate({ rate: playbackRate }).catch(console.error);
  }, [playbackRate]);

  const startPlayback = useCallback(() => {
    NativeQuranAudio.play().catch(console.error);
  }, []);

  const pauseAyat = useCallback(() => {
    NativeQuranAudio.pause().catch(console.error);
  }, []);

  /** Sets the queue, then plays from a track (an index into tracksToPlay). */
  const loadThenPlay = useCallback(
    (index: number) => {
      pendingStartIndexRef.current = Math.max(index, 0);
      autoPlayRef.current = true;
      setIsLoading(true);
      if (!buildingRef.current) buildAndSetQueue(0);
    },
    [buildAndSetQueue]
  );

  /** Stops setting up the queue a play request started; Play starts it again. */
  const cancelLoading = useCallback(() => {
    buildIdRef.current++; // the queue being set is now stale
    buildingRef.current = false;
    autoPlayRef.current = false;
    pendingStartIndexRef.current = null;
    setIsLoading(false);
  }, []);

  const indexInTracks = useCallback(
    (trackUrl: TrackUrl) => tracksToPlay.findIndex((t) => t.trackUrl === trackUrl),
    [tracksToPlay]
  );

  const seekToTrack = useCallback(
    (trackUrl: TrackUrl) => {
      if (!isReadyRef.current) {
        const first = indexInTracks(trackUrl);
        if (first >= 0) loadThenPlay(first);
        return;
      }
      const index = queueEntriesRef.current.findIndex(({ track }) => track.trackUrl === trackUrl);
      if (index === -1) return;
      resetQueueCounting();
      NativeQuranAudio.seek({ index }).then(startPlayback).catch(console.error);
    },
    [startPlayback, resetQueueCounting, indexInTracks, loadThenPlay]
  );

  const subscribeToPosition = useCallback<SubscribeToPosition>((listener) => {
    const handle = NativeQuranAudio.addListener("positionUpdate", ({ index, positionSeconds, durationSeconds }) => {
      const { trackCount, each } = queueShapeRef.current;
      if (trackCount === 0 || !isReadyRef.current) return;
      queueIndexRef.current = index;
      currentDurationRef.current = durationSeconds;
      listener({ index: queueToTrack(index, trackCount, each), positionSeconds, durationSeconds });
    });
    return () => {
      handle.then((h) => h.remove());
    };
  }, []);

  /** Moves within the pass now playing; paused stays paused. */
  const seekTo = useCallback<SeekTo>(
    (index, fraction = 0) => {
      if (!isReadyRef.current) {
        loadThenPlay(index);
        return;
      }
      const { trackCount, each } = queueShapeRef.current;
      const target = trackToQueue(index, queueIndexRef.current, trackCount, each);
      // Only the current ayah's length is known, so any other starts at its beginning.
      const isCurrent = index === queueToTrack(queueIndexRef.current, trackCount, each);
      queueIndexRef.current = target;
      NativeQuranAudio.seek({
        index: target,
        positionSeconds: isCurrent ? fraction * currentDurationRef.current : 0,
      }).catch(console.error);
    },
    [loadThenPlay]
  );

  const handlePlay = useCallback(
    ({ activeTrackUrl: trackUrl }: { activeTrackUrl: TrackUrl }) => {
      if (!isReadyRef.current) {
        loadThenPlay(trackUrl ? indexInTracks(trackUrl) : 0);
        return;
      }
      if (!trackUrl) {
        startPlayback();
        return;
      }
      seekToTrack(trackUrl);
    },
    [seekToTrack, startPlayback, loadThenPlay, indexInTracks]
  );

  const handlePause = useCallback(() => pauseAyat(), [pauseAyat]);

  const handleReset = useCallback(() => {
    if (!isReadyRef.current) {
      loadThenPlay(0);
      return;
    }
    const first = queueEntriesRef.current[0];
    if (!first) return;
    resetQueueCounting();
    NativeQuranAudio.seek({ index: 0 }).then(startPlayback).catch(console.error);
  }, [startPlayback, resetQueueCounting, loadThenPlay]);

  const handleAyatClick = useCallback((trackUrl: TrackUrl) => seekToTrack(trackUrl), [seekToTrack]);

  const onIncreasePlaybackRate = useCallback(() => {
    setPlaybackRate((rate) => clampPlaybackRate(rate + PLAYBACK_RATE_STEP));
  }, [setPlaybackRate]);

  const onDecreasePlaybackRate = useCallback(() => {
    setPlaybackRate((rate) => clampPlaybackRate(rate - PLAYBACK_RATE_STEP));
  }, [setPlaybackRate]);

  /** Sets an exact speed, kept within the allowed range and steps. */
  const changePlaybackRate = useCallback(
    (rate: number) => setPlaybackRate(clampPlaybackRate(rate)),
    [setPlaybackRate]
  );

  const canIncreasePlaybackRate = playbackRate < MAX_PLAYBACK_RATE;
  const canDecreasePlaybackRate = playbackRate > MIN_PLAYBACK_RATE;

  const loadSelection = useCallback(
    ({
      surahNumber: nextSurahNumber,
      ayatRange: nextAyatRange,
      autoPlay,
    }: {
      surahNumber: number;
      ayatRange: SelectionRange;
      autoPlay?: boolean;
    }) => {
      autoPlayRef.current = Boolean(autoPlay);
      pendingStartIndexRef.current = null;
      setPlaylist(null);
      setSurahNumber(nextSurahNumber);
      setAyatRange(nextAyatRange);
    },
    [setAyatRange, setSurahNumber, setPlaylist]
  );

  /** Plays the playlist from a track (an index into its queue). Already queued, it just seeks. */
  const playPlaylist = useCallback(
    (next: Playlist, startIndex = 0) => {
      if (samePlayback(playlist, next)) {
        if (playlist !== next) setPlaylist(next); // a new name or days, same queue
        if (!isReadyRef.current) {
          loadThenPlay(startIndex);
          return;
        }
        resetQueueCounting();
        NativeQuranAudio.seek({ index: startIndex * repeat.each }).then(startPlayback).catch(console.error);
        return;
      }
      // The tracks change, so the queue is set for them and plays once ready.
      pendingStartIndexRef.current = startIndex;
      autoPlayRef.current = true;
      setPlaylist(next);
    },
    [playlist, setPlaylist, repeat.each, resetQueueCounting, startPlayback, loadThenPlay]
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
    setBookmarks((current) => {
      const exists = current.some(
        (b) =>
          b.surahNumber === surahNumber &&
          b.ayatRange[0] === ayatRange[0] &&
          b.ayatRange[1] === ayatRange[1]
      );
      return exists ? current : [newBookmark, ...current];
    });
  }, [surahNumber, ayatRange, setBookmarks]);

  const removeBookmark = useCallback(
    (bookmarkId: string) => {
      setBookmarks((current) => current.filter((b) => b.id !== bookmarkId));
    },
    [setBookmarks]
  );

  const reorderBookmarks = useCallback(
    (sourceBookmarkId: string, targetBookmarkId: string) => {
      if (sourceBookmarkId === targetBookmarkId) return;
      setBookmarks((current) => {
        const sourceIndex = current.findIndex((b) => b.id === sourceBookmarkId);
        const targetIndex = current.findIndex((b) => b.id === targetBookmarkId);
        if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) return current;
        const next = [...current];
        const [moved] = next.splice(sourceIndex, 1);
        next.splice(targetIndex, 0, moved);
        return next;
      });
    },
    [setBookmarks]
  );

  const retryAudioBuild = useCallback(() => {
    loadThenPlay(indexInTracks(activeTrackUrlRef.current));
  }, [loadThenPlay, indexInTracks]);

  useEffect(() => {
    document.title = `${title} - ${appName}`;
  }, [title]);

  return {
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
    autoAdvanceSurah,
    setAutoAdvanceSurah,
    playbackRate,
    changePlaybackRate,
    onIncreasePlaybackRate,
    onDecreasePlaybackRate,
    canIncreasePlaybackRate,
    canDecreasePlaybackRate,
    tracksToPlay,
    audioPlayerRef: nullAudioRef,
    preloadProgress,
    isReady,
    isLoading,
    hasStarted,
    buildError,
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

export default useNativeQuranPlayer;
