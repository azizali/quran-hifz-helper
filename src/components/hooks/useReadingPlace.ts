import { useState } from "react";
import type { SelectionRange } from "../controls/libraryTypes";
import { isWholeSurah, playbackKey, wholeSurah, type Playlist } from "../playlists/playlists";
import type { PlaylistView } from "../playlists/usePlaylistView";
import { useAyahSelection } from "./useAyahSelection";
import type { QuranPlayer } from "./useQuranPlayer";
import { useSurahVisit } from "./useSurahVisit";

type Params = {
  player: Pick<
    QuranPlayer,
    | "surah"
    | "surahNumber"
    | "setSurahNumber"
    | "ayatRange"
    | "setAyatRange"
    | "loadSelection"
    | "handleAyatClick"
    | "tracksToPlay"
    | "isPlaying"
    | "isLoading"
    | "hasStarted"
    | "audioPlayerRef"
  >;
  /** The playlist playing in place of the surah, if any, and which of its passages is shown. */
  playlist: Playlist | null;
  view: PlaylistView;
  /** A change of mode drops what is selected. */
  mode: string;
};

/**
 * Where the reader is and what they have selected there: the surah and range
 * the fields name, the place the pages should go to, and the ayah tapped.
 *
 * The rule it keeps: reading on into a neighbouring surah takes the surah
 * fields along, so Play plays what is being read, unless they hold something to
 * keep: a chosen range, a marked start, or audio that is playing, loading or
 * paused part-way. Clearing what was selected lets go of the surah it kept.
 */
export const useReadingPlace = ({ player, playlist, view, mode }: Params) => {
  const { surah, surahNumber, setSurahNumber, ayatRange, setAyatRange, loadSelection, isPlaying, isLoading } = player;

  // Opening a surah, as opposed to reading on into it on the mushaf pages.
  const visit = useSurahVisit(surahNumber, ayatRange[0]);
  const listKey = `${playlist ? `playlist:${playbackKey(playlist)}` : `surah:${visit.id}`}:${mode}`;

  const enterSurah = (n: number) => {
    const audioInUse = isPlaying || isLoading || (player.hasStarted && !player.audioPlayerRef.current?.ended);
    if (audioInUse || !isWholeSurah({ surahNumber, ayatRange })) return;
    visit.readOnTo(n);
    setSurahNumber(n);
    setAyatRange(wholeSurah(n).ayatRange);
  };

  const selection = useAyahSelection({
    isPlaying,
    isLoading,
    surah,
    ayatRange,
    tracksToPlay: player.tracksToPlay,
    setAyatRange,
    // The ayat were tapped on the pages shown, so they stay where they are.
    loadSelection: (next) => {
      visit.readOnTo(next.surahNumber);
      loadSelection(next);
    },
    handleAyatClick: player.handleAyatClick,
    onEnterSurah: enterSurah,
    playlist: playlist ? { queue: view.queue, playItem: view.playItem, showItem: view.showItem } : null,
    resetKey: listKey,
  });

  // Told to the mushaf pages, which then hand over the surah being read (see useMushafFlow).
  const [cleared, setCleared] = useState(0);
  const letGo = () => setCleared((n) => n + 1);

  const { chip } = selection;
  return {
    /** Where the pages should go. A new object each time the reader asks. */
    destination: visit.destination,
    /** How many times the reader has cleared what was selected. */
    cleared,
    /** Changes with the surah opened, the playlist or the mode: a new list, which starts afresh. */
    listKey,
    /** The reader scrolled on to another surah. */
    readOn: (n: number) => {
      if (!selection.hasSelection) enterSurah(n);
    },
    /** Another surah, picked from the list. */
    openSurah: (n: number) => {
      setSurahNumber(n);
      setAyatRange(wholeSurah(n).ayatRange);
    },
    /** Opens saved ayat as the selection, without playing them. */
    openAyat: (n: number, range: SelectionRange) => {
      loadSelection({ surahNumber: n, ayatRange: range, autoPlay: false });
      visit.open({ surah: n, ayah: range[0] });
      selection.clear();
    },
    /** A range set in From and To. */
    chooseRange: (range: SelectionRange) => {
      // A new start is shown; going back to the whole surah leaves the page where it is.
      const isWhole = isWholeSurah({ surahNumber, ayatRange: range });
      if (range[0] !== ayatRange[0] && !isWhole) visit.goTo(range[0]);
      selection.changeRange(range);
      if (isWhole) letGo();
    },
    /** An ayah is marked, waiting for the range's end or for Play. A chosen range is no mark: it is saved. */
    hasMark: selection.hasSelection,
    clearMark: () => {
      selection.clear();
      letGo();
    },
    /** The one ayah selected, as a start or as the whole range. */
    oneAyah: selection.oneAyah,
    marked: selection.selected,
    markedAyah: selection.selectedAyah,
    markedTrackUrl: selection.markedTrackUrl,
    tapAyah: selection.tapAyah,
    tapPlaylistAyah: selection.tapPlaylistAyah,
    /** What is selected, with its Clear; none while there is nothing to say or it can't be cleared. */
    chip: chip && {
      ...chip,
      onClear: () => {
        chip.onClear();
        letGo();
      },
    },
    playTarget: selection.playTarget,
    showTip: selection.showTip,
    dismissTip: selection.dismissTip,
  };
};
