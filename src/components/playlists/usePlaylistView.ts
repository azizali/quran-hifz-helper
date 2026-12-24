import { useMemo, useState } from "react";
import type { TrackObject, TrackUrl } from "../../_main/types";
import { itemStartIndexes, passageHolding, scrollPassageIntoView, validItems, type Playlist, type PlaylistItem } from "./playlists";

type Params = {
  /** The playlist playing, or null while a surah is chosen. */
  playlist: Playlist | null;
  tracksToPlay: TrackObject[];
  activeTrackUrl: TrackUrl;
  playPlaylist: (playlist: Playlist, startIndex: number) => void;
};

/** Which passage of the playing playlist is shown. It follows the queue from one passage to the next. */
export const usePlaylistView = ({ playlist, tracksToPlay, activeTrackUrl, playPlaylist }: Params) => {
  const items = useMemo(() => (playlist ? validItems(playlist.items) : []), [playlist]);
  const itemStarts = useMemo(() => (playlist ? itemStartIndexes(playlist) : []), [playlist]);
  const [itemIndex, showItem] = useState(0);

  // To the passage that holds the ayah playing, checked during render whenever
  // the ayah or the passages change.
  const [followed, setFollowed] = useState({ activeTrackUrl, tracksToPlay });
  if (followed.activeTrackUrl !== activeTrackUrl || followed.tracksToPlay !== tracksToPlay) {
    setFollowed({ activeTrackUrl, tracksToPlay });
    if (playlist && activeTrackUrl) {
      showItem((shown) => passageHolding(shown, items, itemStarts, tracksToPlay, activeTrackUrl));
    }
  }

  /** Plays a passage from its first ayah, or from one of its ayahs. */
  const playItem = (index: number, ayatOffset = 0) => {
    if (!playlist || index < 0 || index >= items.length) return;
    showItem(index);
    playPlaylist(playlist, itemStarts[index] + ayatOffset);
  };

  return {
    items,
    itemStarts,
    itemIndex,
    item: (playlist ? items[itemIndex] : undefined) as PlaylistItem | undefined,
    showItem,
    playItem,
    /** Previous or next passage: the list moves to the passage's heading. */
    stepTo: (index: number) => {
      playItem(index);
      window.setTimeout(() => scrollPassageIntoView(index), 0);
    },
    /** Plays another playlist (or this one again) from a track, an index into its whole queue. */
    start: (next: Playlist, startIndex: number) => {
      const starts = itemStartIndexes(next);
      const index = Math.max(starts.filter((start) => start <= startIndex).length - 1, 0);
      showItem(index);
      playPlaylist(next, startIndex);
      window.setTimeout(() => scrollPassageIntoView(index, false), 0);
    },
  };
};
