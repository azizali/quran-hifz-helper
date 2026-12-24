import { useMemo, useRef, useState } from "react";
import { vi } from "vitest";
import { surahs } from "../_main/config";
import type { TrackUrl } from "../_main/types";
import { defaultQariKey } from "../components/controls/qari";
import type { SelectionRange } from "../components/controls/libraryTypes";
import type { QuranPlayer } from "../components/hooks/useQuranPlayer";
import { getPlaylistTracks, type Playlist } from "../components/playlists/playlists";
import { getTracksToPlay } from "../components/utils";

/**
 * The audio side of the app, for tests of its screens: they set whether it is
 * playing, and see what it was asked to do. What is chosen is really kept.
 */
export const audio = {
  isPlaying: false,
  hasStarted: false,
  isLoading: false,
  buildError: null as string | null,
  handlePlay: vi.fn(),
  handlePause: vi.fn(),
  handleReset: vi.fn(),
  handleAyatClick: vi.fn(),
  cancelLoading: vi.fn(),
  retryAudioBuild: vi.fn(),
};

export const resetAudio = () => {
  Object.assign(audio, { isPlaying: false, hasStarted: false, isLoading: false, buildError: null });
  for (const value of Object.values(audio)) if (vi.isMockFunction(value)) value.mockClear();
};

const saved = <T>(key: string, initial: T): T => JSON.parse(localStorage.getItem(key) ?? "null") ?? initial;

export const useFakePlayer = (): QuranPlayer => {
  const [surahNumber, setSurahNumber] = useState(() => saved("surahNumber", 77));
  const [ayatRange, setAyatRange] = useState<SelectionRange>(() => saved("ayatRange", [1, 50]));
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [qariKey, setQariKey] = useState(defaultQariKey);
  const [repeat, setRepeat] = useState({ each: 1, whole: 1 });
  const [playbackRate, changePlaybackRate] = useState(1);
  const [startIndex, setStartIndex] = useState(0);
  // Kept between renders, as the player keeps it: the app follows changes to it.
  const tracksToPlay = useMemo(
    () => (playlist ? getPlaylistTracks(playlist, qariKey) : getTracksToPlay(ayatRange, surahNumber, qariKey)),
    [playlist, ayatRange, surahNumber, qariKey]
  );
  return {
    ...audio,
    activeTrackUrl: (audio.hasStarted ? tracksToPlay[startIndex].trackUrl : "") as TrackUrl,
    activeAyatNumber: 0,
    qariKey,
    setQariKey,
    surah: surahs[surahNumber - 1],
    surahNumber,
    setSurahNumber,
    ayatRange,
    setAyatRange,
    loadSelection: ({ surahNumber: n, ayatRange: range }) => {
      setPlaylist(null);
      setSurahNumber(n);
      setAyatRange(range);
    },
    playlist,
    playPlaylist: (next, index = 0) => {
      setPlaylist(next);
      setStartIndex(index);
    },
    updateActivePlaylist: (next) => setPlaylist((current) => (current?.id === next.id ? next : current)),
    repeat,
    repeatCounters: { ayatPlay: 1, rangePass: 1 },
    setEach: (each) => setRepeat((current) => ({ ...current, each })),
    setWhole: (whole) => setRepeat((current) => ({ ...current, whole })),
    tracksToPlay,
    audioPlayerRef: useRef<HTMLAudioElement | null>(null),
    preloadProgress: { loaded: 0, total: 0 },
    playbackRate,
    changePlaybackRate,
    onIncreasePlaybackRate: vi.fn(),
    onDecreasePlaybackRate: vi.fn(),
    canIncreasePlaybackRate: true,
    canDecreasePlaybackRate: false,
    subscribeToPosition: () => () => {},
    seekTo: vi.fn(),
  };
};
