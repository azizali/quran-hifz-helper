import { useCallback } from "react";
import type { Bookmark, SelectionRange } from "../controls/libraryTypes";
import { itemLabel } from "../playlists/playlists";
import { bookmarksSchema } from "../savedData";
import { useStoredValue } from "./useStoredValue";

const createId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const isFor = (surahNumber: number, [from, to]: SelectionRange) => (bookmark: Bookmark) =>
  bookmark.surahNumber === surahNumber && bookmark.ayatRange[0] === from && bookmark.ayatRange[1] === to;

/** The ranges the reader saved, newest first until they are moved. */
export const useBookmarks = () => {
  const [bookmarks, setBookmarks] = useStoredValue("bookmarks", bookmarksSchema, []);

  /** Saves a range, or lets it go when it is saved already. */
  const toggleBookmark = useCallback(
    (surahNumber: number, ayatRange: SelectionRange) =>
      setBookmarks((current) => {
        const isThis = isFor(surahNumber, ayatRange);
        if (current.some(isThis)) return current.filter((bookmark) => !isThis(bookmark));
        const label = itemLabel({ surahNumber, ayatRange });
        return [{ id: createId(), label, surahNumber, ayatRange, createdAt: Date.now() }, ...current];
      }),
    [setBookmarks]
  );

  const removeBookmark = useCallback(
    (id: string) => setBookmarks((current) => current.filter((bookmark) => bookmark.id !== id)),
    [setBookmarks]
  );

  /** Moves one bookmark to where another stands. */
  const reorderBookmarks = useCallback(
    (sourceId: string, targetId: string) =>
      setBookmarks((current) => {
        const from = current.findIndex(({ id }) => id === sourceId);
        const to = current.findIndex(({ id }) => id === targetId);
        if (from === -1 || to === -1 || from === to) return current;
        const next = [...current];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return next;
      }),
    [setBookmarks]
  );

  return {
    bookmarks,
    isBookmarked: (surahNumber: number, ayatRange: SelectionRange) => bookmarks.some(isFor(surahNumber, ayatRange)),
    toggleBookmark,
    removeBookmark,
    reorderBookmarks,
  };
};
