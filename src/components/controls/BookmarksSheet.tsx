import { itemLabel } from "../playlists/playlists";
import { Sheet, SheetBody, SheetHeader } from "../ui/Sheet";
import { RowList, RowListEmpty, RowText, rowListBodyFlush } from "../ui/RowList";
import type { Bookmark } from "./libraryTypes";

type BookmarksSheetProps = {
  open: boolean;
  onClose: () => void;
  bookmarks: Bookmark[];
  /** Opens a bookmark as the selection. */
  onSelect: (bookmark: Bookmark) => void;
  removeBookmark: (bookmarkId: string) => void;
  reorderBookmarks: (sourceBookmarkId: string, targetBookmarkId: string) => void;
};

const ayahCount = (b: Bookmark) => b.ayatRange[1] - b.ayatRange[0] + 1;

/** Saved ranges: tap one to open it, move it up or down, or remove it. */
export const BookmarksSheet = ({
  open,
  onClose,
  bookmarks,
  onSelect,
  removeBookmark,
  reorderBookmarks,
}: BookmarksSheetProps) => (
  <Sheet open={open} onClose={onClose} size="tall">
    <SheetHeader title="Bookmarks" />
    <SheetBody className={rowListBodyFlush}>
      {bookmarks.length === 0 ? (
        <RowListEmpty>
          No bookmarks yet. Pick a range of ayahs and tap the bookmark beside From and To to save it here.
        </RowListEmpty>
      ) : (
        <RowList
          ariaLabel="Bookmarks"
          items={bookmarks}
          getKey={(b) => b.id}
          getLabel={(b) => itemLabel(b)}
          getLead={(b) => b.surahNumber}
          selectVerb="Open"
          onSelect={onSelect}
          onMove={(from, to) => reorderBookmarks(bookmarks[from].id, bookmarks[to].id)}
          onRemove={(b) => removeBookmark(b.id)}
          renderItem={(b) => (
            <RowText
              title={itemLabel(b)}
              detail={`${ayahCount(b)} ${ayahCount(b) === 1 ? "ayah" : "ayahs"}`}
            />
          )}
        />
      )}
    </SheetBody>
  </Sheet>
);

export default BookmarksSheet;
