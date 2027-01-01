import { useMemo, useState } from "react";
import { PlayIcon, PlusIcon } from "../icons/ControlIcons";
import { arabicName } from "../../_main/surahSearch";
import { RowArabic, RowBadge, RowList, RowListEmpty, RowText, rowListBody } from "../ui/RowList";
import {
  Sheet,
  SheetBackButton,
  SheetBody,
  SheetHeader,
  SheetSectionLabel,
  sheetDangerButton,
  sheetPrimaryButton,
  sheetSecondaryButton,
} from "../ui/Sheet";
import PlaylistEditor from "./PlaylistEditor";
import {
  createPlaylistId,
  DAY_NAMES,
  describeDays,
  describePlaylist,
  itemAyahCount,
  itemLabel,
  itemStartIndexes,
  playlistsForDay,
  type Playlist,
  type PlaylistItem,
} from "./playlists";
import { useToday } from "./useToday";
import type { JuzTradition } from "../../_main/juz";
import { juzPlaylists, RECOMMENDED_PLAYLISTS } from "./recommendedPlaylists";

type View =
  | { kind: "list" }
  | { kind: "detail"; id: string }
  | { kind: "edit"; draft: Playlist; isNew: boolean; backTo: View };

type PlaylistsSheetProps = {
  open: boolean;
  onClose: () => void;
  playlists: Playlist[];
  /** The playlist playing now, if any. */
  activePlaylist: Playlist | null;
  /** The passage of the active playlist shown in the player. */
  activeItemIndex: number;
  /** Open straight on this playlist's passages instead of the list. */
  initialPlaylistId?: string | null;
  currentSelection: PlaylistItem;
  /** Play from a track: an index into the playlist's whole queue. */
  onPlay: (playlist: Playlist, startIndex: number) => void;
  onSave: (playlist: Playlist) => Playlist;
  onDelete: (id: string) => void;
  /** Where each juz starts: as in the reader's mushaf. */
  juzTradition: JuzTradition;
};

const emptyPlaylist = (): Playlist => ({ id: createPlaylistId(), name: "", items: [], days: [], createdAt: Date.now() });

const playlistDetail = (p: Playlist) => `${describePlaylist(p)}${p.days.length > 0 ? ` · ${describeDays(p.days)}` : ""}`;

/** Sheet for playlists: pick one to play, see its passages, or make your own. */
export const PlaylistsSheet = (props: PlaylistsSheetProps) => (
  <Sheet open={props.open} onClose={props.onClose} size="tall" name="playlists">
    {/* Remounts on each open, so it starts on the list (or the given playlist) again. */}
    {props.open && <PlaylistsViews {...props} />}
  </Sheet>
);

const PlaylistsViews = ({
  playlists,
  activePlaylist,
  activeItemIndex,
  initialPlaylistId,
  currentSelection,
  onPlay,
  onSave,
  onDelete,
  juzTradition,
}: PlaylistsSheetProps) => {
  const [view, setView] = useState<View>(
    initialPlaylistId ? { kind: "detail", id: initialPlaylistId } : { kind: "list" }
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const juzList = useMemo(() => juzPlaylists(juzTradition), [juzTradition]);
  const all = [...playlists, ...RECOMMENDED_PLAYLISTS, ...juzList];
  const find = (id: string) =>
    all.find((p) => p.id === id) ?? (activePlaylist?.id === id ? activePlaylist : undefined);
  const today = useToday();
  const forToday = playlistsForDay(all, today);
  const isActive = (p: Playlist) => activePlaylist?.id === p.id;

  const openDetail = (id: string) => {
    setConfirmDelete(false);
    setView({ kind: "detail", id });
  };

  if (view.kind === "edit") {
    return (
      <PlaylistEditor
        key={view.draft.id}
        draft={view.draft}
        isNew={view.isNew}
        currentSelection={currentSelection}
        onCancel={() => setView(view.backTo)}
        onSave={(draft) => {
          const saved = onSave(draft);
          openDetail(saved.id);
        }}
      />
    );
  }

  // A playlist deleted while open falls back to the list.
  const playlist = view.kind === "detail" ? find(view.id) : undefined;
  if (view.kind === "detail" && playlist) {
    const starts = itemStartIndexes(playlist);
    const playing = isActive(playlist);

    return (
      <>
        <SheetHeader title={playlist.name} leading={<SheetBackButton label="Playlists" onClick={() => setView({ kind: "list" })} />} />
        <SheetBody className={rowListBody}>
          {playlist.description && <p className="text-sm text-slate-600">{playlist.description}</p>}
          <p className="mt-0.5 text-xs text-slate-500">{playlistDetail(playlist)}</p>

          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => onPlay(playlist, 0)} className={`${sheetPrimaryButton} flex-1`}>
              <PlayIcon width={16} height={16} />
              {playing ? "Play from the start" : "Play"}
            </button>
            {playlist.recommended ? (
              <button
                type="button"
                onClick={() =>
                  setView({
                    kind: "edit",
                    isNew: true,
                    backTo: view,
                    draft: {
                      ...playlist,
                      id: createPlaylistId(),
                      name: `${playlist.name} (my copy)`,
                      recommended: undefined,
                      createdAt: Date.now(),
                    },
                  })
                }
                className={`${sheetSecondaryButton} text-sm`}
              >
                Copy and edit
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setView({ kind: "edit", isNew: false, backTo: view, draft: playlist })}
                className={`${sheetSecondaryButton} text-sm`}
              >
                Edit
              </button>
            )}
          </div>

          <SheetSectionLabel className="mt-5 !px-0">Tap a passage to play from it</SheetSectionLabel>
          <RowList
            numbered
            ariaLabel={`Passages of ${playlist.name}`}
            items={playlist.items}
            getKey={(item, index) => `${index}-${item.surahNumber}-${item.ayatRange.join("-")}`}
            getLabel={itemLabel}
            selectVerb="Play from"
            onSelect={(_, index) => onPlay(playlist, starts[index] ?? 0)}
            isCurrent={(_, index) => playing && index === activeItemIndex}
            renderItem={(item) => (
              <>
                <RowText
                  title={itemLabel(item)}
                  detail={`${itemAyahCount(item)} ${itemAyahCount(item) === 1 ? "ayah" : "ayahs"}`}
                />
                <span className="pr-2">
                  <RowArabic>{arabicName(item.surahNumber)}</RowArabic>
                </span>
              </>
            )}
          />

          {!playlist.recommended && (
            <div className="mt-6 border-t border-slate-200 pt-4">
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="flex-1 text-sm text-slate-700">Delete “{playlist.name}”?</span>
                  <button type="button" onClick={() => setConfirmDelete(false)} className={`${sheetSecondaryButton} text-sm`}>
                    Keep
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(playlist.id);
                      setConfirmDelete(false);
                      setView({ kind: "list" });
                    }}
                    className="flex min-h-11 items-center rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(true)} className={`${sheetDangerButton} w-full text-sm`}>
                  Delete playlist
                </button>
              )}
            </div>
          )}
        </SheetBody>
      </>
    );
  }

  const list = (items: Playlist[], label: string) => (
    <RowList
      ariaLabel={label}
      items={items}
      getKey={(p) => p.id}
      getLabel={(p) => p.name}
      selectVerb="See passages of"
      onSelect={(p) => openDetail(p.id)}
      isCurrent={isActive}
      renderItem={(p) => (
        <RowText title={p.name} detail={playlistDetail(p)} badge={isActive(p) ? <RowBadge>Playing</RowBadge> : undefined} />
      )}
      renderTrailing={(p) => (
        <button
          type="button"
          onClick={() => onPlay(p, 0)}
          aria-label={`Play ${p.name}`}
          className="mx-1 grid h-11 w-11 shrink-0 place-items-center rounded-full border border-indigo-200 bg-surface text-primary hover:border-primary hover:bg-indigo-50"
        >
          <PlayIcon width={18} height={18} />
        </button>
      )}
    />
  );

  return (
    <>
      <SheetHeader title="Playlists" />
      <SheetBody className={rowListBody}>
        <button
          type="button"
          onClick={() => setView({ kind: "edit", isNew: true, backTo: view, draft: emptyPlaylist() })}
          className={`${sheetSecondaryButton} mb-5 w-full text-sm`}
        >
          <PlusIcon />
          New playlist
        </button>

        {forToday.length > 0 && (
          <section className="mb-5">
            <SheetSectionLabel className="!px-0">Planned for today · {DAY_NAMES[today]}</SheetSectionLabel>
            {list(forToday, "Planned for today")}
          </section>
        )}

        <section className="mb-5">
          <SheetSectionLabel className="!px-0">My playlists</SheetSectionLabel>
          {playlists.length === 0 ? (
            <RowListEmpty>
              Group surahs and ayahs to play one after another, for revision or daily recitation. Plan a playlist
              for days of the week and it is flagged on those days.
            </RowListEmpty>
          ) : (
            list(playlists, "My playlists")
          )}
        </section>

        <section>
          <SheetSectionLabel className="!px-0">Recommended</SheetSectionLabel>
          {list(RECOMMENDED_PLAYLISTS, "Recommended")}
        </section>

        {/* Thirty rows would bury the rest, so the juz are a grid of numbers; a tap shows its surahs. */}
        <section className="mt-5">
          <SheetSectionLabel className="!px-0">Juz/Para</SheetSectionLabel>
          <p className="mb-2 text-xs text-slate-500">
            The 30 parts of the Quran. A juz and a para are the same part.
          </p>
          <ol aria-label="Juz, also called para" className="grid grid-cols-6 gap-1.5">
            {juzList.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => openDetail(p.id)}
                  aria-label={`Juz ${i + 1}, para ${i + 1}: ${p.description}`}
                  aria-current={isActive(p) ? "true" : undefined}
                  className={`grid h-11 w-full place-items-center rounded-lg border text-sm font-semibold tabular-nums ${
                    isActive(p)
                      ? "border-primary bg-primary text-on-primary"
                      : "border-slate-200 bg-surface text-slate-800 hover:border-primary hover:text-primary"
                  }`}
                >
                  {i + 1}
                </button>
              </li>
            ))}
          </ol>
        </section>
      </SheetBody>
    </>
  );
};

export default PlaylistsSheet;
