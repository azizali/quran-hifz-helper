import { useCallback, useEffect, useMemo } from "react";
import { appName, surahs } from "../../../_main/config";
import type { TrackObject, TrackUrl } from "../../../_main/types";
import type { SelectionRange } from "../../controls/libraryTypes";
import { defaultQariKey, type QariKey } from "../../controls/qari";
import { getPlaylistTracks, playbackKey, wholeSurah, type Playlist } from "../../playlists/playlists";
import { activePlaylistSchema, ayatRangeSchema, qariKeySchema, surahNumberSchema } from "../../savedData";
import { getActiveAyatNumber, getTracksToPlay } from "../../utils";
import { useStoredValue } from "../useStoredValue";

/**
 * What Play plays, the same on the web and in the apps: a reciter, and either a
 * surah with a range of its ayat or a playlist. Saved on this device. How it is
 * played is up to each player.
 */
export const usePlaySelection = () => {
  const [qariKey, setQariKey] = useStoredValue<QariKey>("qariKey", qariKeySchema, defaultQariKey);
  const [surahNumber, setSurahNumber] = useStoredValue("surahNumber", surahNumberSchema, 1);
  const [storedRange, setAyatRange] = useStoredValue<SelectionRange>("ayatRange", ayatRangeSchema, wholeSurah(1).ayatRange);
  // While set, the playlist plays instead of the surah and range above.
  const [playlist, setPlaylist] = useStoredValue<Playlist | null>("activePlaylist", activePlaylistSchema, null);

  const surah = surahs[surahNumber - 1];
  // The two are saved apart, so the range may be one of a longer surah.
  const ayatRange = useMemo<SelectionRange>(
    () => (storedRange[1] <= surah.numberOfAyats ? storedRange : [1, surah.numberOfAyats]),
    [storedRange, surah]
  );

  // Keyed on the passages only, so renaming the playing playlist doesn't rebuild its audio.
  const playlistKey = playbackKey(playlist);
  const tracksToPlay = useMemo<TrackObject[]>(
    () => (playlist ? getPlaylistTracks(playlist, qariKey) : getTracksToPlay(ayatRange, surahNumber, qariKey)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playlistKey, ayatRange, surahNumber, qariKey]
  );

  /** Leaves the playlist, if one plays, for a surah and range. */
  const selectRange = useCallback(
    (nextSurahNumber: number, nextRange: SelectionRange) => {
      setPlaylist(null);
      setSurahNumber(nextSurahNumber);
      setAyatRange(nextRange);
    },
    [setPlaylist, setSurahNumber, setAyatRange]
  );

  /** Keeps the playing copy in step after the playlist is edited, without starting playback. */
  const updateActivePlaylist = useCallback(
    (updated: Playlist) => {
      if (playlist?.id === updated.id) setPlaylist(updated);
    },
    [playlist, setPlaylist]
  );

  return {
    qariKey,
    setQariKey,
    surah,
    surahNumber,
    setSurahNumber,
    ayatRange,
    setAyatRange,
    selectRange,
    playlist,
    setPlaylist,
    updateActivePlaylist,
    tracksToPlay,
  };
};

/** The number of the current ayah, whose name the browser tab carries. */
export const useCurrentAyah = (activeTrackUrl: TrackUrl, tracks: TrackObject[], selectedSurahNumber: number) => {
  const activeAyatNumber = getActiveAyatNumber(activeTrackUrl);
  const activeTrack = useMemo(() => tracks.find((track) => track.trackUrl === activeTrackUrl), [tracks, activeTrackUrl]);
  const { name, numberOfAyats } = surahs[(activeTrack?.surahNumber ?? selectedSurahNumber) - 1];

  useEffect(() => {
    document.title = `${name} - Ayat ${activeAyatNumber} / ${numberOfAyats} - ${appName}`;
  }, [name, activeAyatNumber, numberOfAyats]);

  return activeAyatNumber;
};
