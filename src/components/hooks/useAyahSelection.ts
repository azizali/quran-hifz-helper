import { useState } from "react";
import { surahs } from "../../_main/config";
import type { SURAH, TrackObject, TrackUrl } from "../../_main/types";
import type { PlaylistQueue } from "../playlists/playlistQueue";
import type { AyahPlace } from "../memorize/shownAyat";
import { flagSchema } from "../savedData";
import { useStoredValue } from "./useStoredValue";

type Range = [number, number];

/** What is selected, shown above Play as a chip with a Clear button that undoes it. */
export type SelectionChip = {
  /** e.g. "From 12" or "Ayahs 5–12". */
  label: string;
  /** Muted words after the chip, saying what a tap does next. */
  next?: string;
  clearLabel: string;
  onClear: () => void;
  /** Goes on to choose words of the ayah selected. */
  onWords?: () => void;
};

/** What Play will play: shown on the button ("Play 9–30") and spoken by screen readers. */
export type PlayTarget = {
  text: string;
  spoken: string;
  /** Plays it; without it, Play resumes where playback stands. */
  play?: () => void;
};

/** "9–30" or "9", for the chip and the Play button alike. */
export const describeSpan = ([from, to]: Range) =>
  from === to
    ? { text: `${from}`, spoken: `ayah ${from}` }
    : { text: `${from}–${to}`, spoken: `ayahs ${from} to ${to}` };

/** What a tap on ayah `n` will do, for its accessible label. */
export const describeAyahTap = (n: number, selectedAyah: number | null, jumps: boolean) =>
  selectedAyah === n
    ? `Select ayah ${n} alone`
    : selectedAyah !== null
      ? `Select ayahs ${Math.min(n, selectedAyah)} to ${Math.max(n, selectedAyah)}`
      : jumps
        ? `Play ayah ${n}`
        : `Select ayah ${n}`;

const isWithin = (n: number, [from, to]: Range) => n >= from && n <= to;
const spanOf = (a: number, b: number): Range => [Math.min(a, b), Math.max(a, b)];

/** A surah's ayah tapped as where Play starts. Not always in the surah that plays: mushaf pages run on past it. */
type SurahStart = { surah: number; ayah: number };

/** A playlist ayah tapped while not listening: where Play starts. */
type PlaylistStart = { itemIndex: number; offset: number; ayah: number; surahNumber: number; trackUrl?: TrackUrl };

type Params = {
  isPlaying: boolean;
  /** Audio is downloading after a play request. */
  isLoading: boolean;
  surah: SURAH;
  ayatRange: Range;
  /** The range's tracks, in order: the track of ayah n is at n - ayatRange[0]. */
  tracksToPlay: TrackObject[];
  setAyatRange: (range: Range) => void;
  loadSelection: (selection: { surahNumber: number; ayatRange: Range; autoPlay?: boolean }) => void;
  handleAyatClick: (trackUrl: TrackUrl) => void;
  /** An ayah of another surah was tapped. The surah fields go along, unless they hold something to keep. */
  onEnterSurah?: (surahNumber: number) => void;
  /** Set while a playlist plays in place of the surah. */
  playlist: {
    queue: PlaylistQueue;
    playItem: (itemIndex: number, offset: number) => void;
    showItem: (itemIndex: number) => void;
  } | null;
  /** A change (a new surah, playlist or mode) drops the selection. */
  resetKey: string;
};

/**
 * Choosing what Play plays by tapping ayat, one rule for an ayah's words and
 * its number. While audio plays, a tap inside the range moves playback there.
 * Any other tap selects: the first marks where Play starts, the next (the same
 * ayah included) sets the range. Only Clear, on the chip above Play, undoes a selection.
 *
 * On mushaf pages the ayah may be in another surah than the one that plays. It
 * is marked all the same, and nothing changes for what plays until Play or the
 * range's end. A range stays within one surah, so a tap in a third surah moves
 * the mark there.
 *
 * In a playlist, which has no range, a tap marks where Play starts.
 */
export const useAyahSelection = ({
  isPlaying,
  isLoading,
  surah,
  ayatRange,
  tracksToPlay,
  setAyatRange,
  loadSelection,
  handleAyatClick,
  onEnterSurah,
  playlist,
  resetKey,
}: Params) => {
  const [pendingStart, setPendingStart] = useState<SurahStart | null>(null);
  const [playlistStart, setPlaylistStart] = useState<PlaylistStart | null>(null);
  // The one-time hint above Play; the key is kept from the older range tip.
  const [tipSeen, setTipSeen] = useStoredValue("rangeTipSeen", flagSchema, false);

  const clear = () => {
    setPendingStart(null);
    setPlaylistStart(null);
  };
  // A new list drops the selection, and playback starting answers it. Checked
  // during render, so a stale mark is never drawn.
  const [seen, setSeen] = useState({ resetKey, isPlaying });
  if (seen.resetKey !== resetKey || seen.isPlaying !== isPlaying) {
    setSeen({ resetKey, isPlaying });
    if (seen.resetKey !== resetKey || isPlaying) clear();
  }

  const trackOf = (n: number, surahNumber = surah.number) =>
    surahNumber === surah.number && isWithin(n, ayatRange) ? tracksToPlay[n - ayatRange[0]] : undefined;

  /** A new range; chosen while listening, it plays on in place of the old one. */
  const changeRange = (range: Range, autoPlay = false, surahNumber = surah.number) => {
    clear();
    if (autoPlay || surahNumber !== surah.number) loadSelection({ surahNumber, ayatRange: range, autoPlay });
    else setAyatRange(range);
  };

  const tapAyah = (n: number, surahNumber = surah.number) => {
    const track = trackOf(n, surahNumber);
    if (isPlaying && track && pendingStart === null) {
      handleAyatClick(track.trackUrl);
      return;
    }
    setTipSeen(true);
    if (pendingStart?.surah === surahNumber) {
      changeRange(spanOf(pendingStart.ayah, n), isPlaying, surahNumber);
      return;
    }
    setPendingStart({ surah: surahNumber, ayah: n });
    if (surahNumber !== surah.number) onEnterSurah?.(surahNumber);
  };

  const tapPlaylistAyah = (itemIndex: number, offset: number) => {
    const item = playlist?.queue.items[itemIndex];
    if (!playlist || !item) return;
    if (isPlaying) {
      playlist.playItem(itemIndex, offset);
      return;
    }
    // The mark follows the passage shown, since an ayah can be in two passages.
    playlist.showItem(itemIndex);
    setPlaylistStart({
      itemIndex,
      offset,
      ayah: item.ayatRange[0] + offset,
      surahNumber: item.surahNumber,
      trackUrl: playlist.queue.trackUrlAt({ passage: itemIndex, offset }),
    });
  };

  // From a marked ayah, Play plays on to the range's end; from outside the
  // range, the reader chose it over the range, so it plays to the surah's end.
  const playFrom = ({ surah: surahNumber, ayah }: SurahStart) => {
    const track = trackOf(ayah, surahNumber);
    clear();
    if (track) handleAyatClick(track.trackUrl);
    else loadSelection({ surahNumber, ayatRange: [ayah, surahs[surahNumber - 1].numberOfAyats], autoPlay: true });
  };

  // ─── What the chip and Play say, from one reading of the state ───
  let chip: SelectionChip | undefined;
  let playTarget: PlayTarget | undefined;
  if (playlist) {
    if (playlistStart) {
      const { itemIndex, offset, ayah, surahNumber } = playlistStart;
      chip = {
        // A playlist crosses surahs, so the chip names the surah.
        label: `From ${surahs[surahNumber - 1].name} ${ayah}`,
        clearLabel: "Clear: play the playlist from where it stands",
        onClear: clear,
      };
      playTarget = { text: `from ${ayah}`, spoken: `from ayah ${ayah}`, play: () => playlist.playItem(itemIndex, offset) };
    }
  } else if (pendingStart !== null) {
    const { ayah } = pendingStart;
    const startSurah = surahs[pendingStart.surah - 1];
    const end = trackOf(ayah, startSurah.number) ? ayatRange[1] : startSurah.numberOfAyats;
    const span = describeSpan([ayah, end]);
    const isElsewhere = startSurah.number !== surah.number;
    chip = {
      // The surah fields still name another surah, so the chip names this one.
      label: isElsewhere ? `From ${startSurah.name} ${ayah}` : `From ${ayah}`,
      next: "Tap the last ayah",
      clearLabel: `Clear the start at ayah ${ayah}`,
      onClear: clear,
    };
    playTarget = {
      ...span,
      spoken: isElsewhere ? `${startSurah.name}, ${span.spoken}` : span.spoken,
      play: () => playFrom(pendingStart),
    };
  } else if (ayatRange[0] !== 1 || ayatRange[1] !== surah.numberOfAyats) {
    const span = describeSpan(ayatRange);
    chip = {
      label: ayatRange[0] === ayatRange[1] ? `Ayah ${span.text}` : `Ayahs ${span.text}`,
      clearLabel: "Clear the range: the whole surah",
      onClear: () => changeRange([1, surah.numberOfAyats]),
    };
    playTarget = span;
  }

  // The one ayah selected, wherever it is: its words can be chosen next.
  const oneAyah: AyahPlace | null = playlist
    ? playlistStart && { surah: playlistStart.surahNumber, ayah: playlistStart.ayah, passage: playlistStart.itemIndex }
    : (pendingStart ?? (ayatRange[0] === ayatRange[1] ? { surah: surah.number, ayah: ayatRange[0] } : null));

  return {
    /** The one ayah selected, as a start or as the whole range. */
    oneAyah,
    /** An ayah is marked, waiting for the range's end or for Play. */
    hasSelection: pendingStart !== null || playlistStart !== null,
    /** The ayah marked as the start of a selection, in whichever surah it is. */
    selected: pendingStart,
    /** The same, when it is in the surah the fields name. */
    selectedAyah: pendingStart?.surah === surah.number ? pendingStart.ayah : null,
    /** The track of a playlist ayah marked as where Play starts. */
    markedTrackUrl: playlistStart?.trackUrl,
    tapAyah,
    tapPlaylistAyah,
    changeRange,
    clear,
    // While audio plays, only a start tapped then has something to say: it waits for its end.
    chip: (isPlaying ? pendingStart !== null : !isLoading) ? chip : undefined,
    playTarget,
    /** The one-time hint, until the reader has tapped an ayah. */
    showTip: !tipSeen && !playlist && !chip,
    dismissTip: () => setTipSeen(true),
  };
};
