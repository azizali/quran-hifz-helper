import type { TrackObject } from "../../_main/types";
import { itemAyahCount, itemStartIndexes, type PlaylistItem } from "./playlists";

/** An ayah of a playlist: which passage, and how far into it. */
export type QueuePlace = { passage: number; offset: number };

/**
 * A playlist's passages and the one queue of tracks they play as, and the way
 * from one to the other. The same ayah can be in two passages with the same
 * track, so what a track means depends on the passage shown: that one if it
 * holds it, then the ones after it, then the ones before.
 */
export const createPlaylistQueue = (items: PlaylistItem[], tracks: TrackObject[]) => {
  const starts = itemStartIndexes({ items });

  // Where each track is played, in queue order.
  const placesOf = new Map<string, QueuePlace[]>();
  items.forEach((item, passage) => {
    for (let offset = 0; offset < itemAyahCount(item); offset++) {
      const url = tracks[starts[passage] + offset]?.trackUrl;
      if (!url) continue;
      const places = placesOf.get(url);
      if (places) places.push({ passage, offset });
      else placesOf.set(url, [{ passage, offset }]);
    }
  });

  /** The ayah meant by a track while the passage `shown` is on the screen. */
  const placeOf = (trackUrl: string, shown: number): QueuePlace | undefined => {
    const places = placesOf.get(trackUrl) ?? [];
    return places.find((p) => p.passage === shown) ?? places.find((p) => p.passage > shown) ?? places[0];
  };

  const trackUrlAt = ({ passage, offset }: QueuePlace) => tracks[starts[passage] + offset]?.trackUrl;

  return {
    items,
    /** Its place in the whole queue. */
    indexOf: ({ passage, offset }: QueuePlace) => starts[passage] + offset,
    trackUrlAt,
    placeOf,
    /**
     * The track of an ayah if this is the copy it means, else undefined. Playback
     * scrolls to an ayah by its track, so only one copy of a repeated ayah carries it.
     */
    ownTrackUrlAt: (place: QueuePlace, shown: number) => {
      const url = trackUrlAt(place);
      const meant = url && placeOf(url, shown);
      return meant && meant.passage === place.passage && meant.offset === place.offset ? url : undefined;
    },
  };
};

export type PlaylistQueue = ReturnType<typeof createPlaylistQueue>;
