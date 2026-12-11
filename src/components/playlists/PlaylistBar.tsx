import { MemorizationSummary, ModeToggle, type MemorizationSummaryProps, type PlayerMode } from "../controls/RangeBar";
import { ChevronRightIcon, SkipBackIcon, SkipForwardIcon } from "../icons/ControlIcons";
import { selectLabelClass } from "../controls/selectStyles";
import { itemLabel, type Playlist } from "./playlists";

type PlaylistBarProps = {
  playlist: Playlist;
  /** The passage shown in the list, an index into playlist.items. */
  itemIndex: number;
  onPlayItem: (itemIndex: number) => void;
  onOpenPlaylist: () => void;
  mode: PlayerMode;
  onModeChange: (mode: PlayerMode) => void;
  memorization?: MemorizationSummaryProps;
};

const stepButton =
  "grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-700 hover:bg-indigo-50 hover:text-primary disabled:border-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent";

/**
 * Takes the surah picker's and range bar's place while a playlist plays: which
 * playlist and passage, and a step back and forward between passages. The
 * Surah tab above is the way back to a single surah.
 */
export const PlaylistBar = ({
  playlist,
  itemIndex,
  onPlayItem,
  onOpenPlaylist,
  mode,
  onModeChange,
  memorization,
}: PlaylistBarProps) => {
  const count = playlist.items.length;
  const item = playlist.items[itemIndex];

  return (
    <div className="shrink-0 border-b border-slate-200 bg-surface px-3 pb-2 pt-1">
      <span className={`${selectLabelClass} mb-0.5 block`}>Playlist</span>
      <button
        type="button"
        onClick={onOpenPlaylist}
        aria-label={`Playlist ${playlist.name}, passage ${itemIndex + 1} of ${count}: see all passages or choose another playlist`}
        className="flex min-h-12 w-full items-center gap-2 rounded-lg border border-slate-300 bg-surface px-3 text-left hover:border-slate-400"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold text-slate-900">{playlist.name}</span>
          <span className="block truncate text-xs text-slate-500" aria-live="polite">
            {itemIndex + 1} of {count} · {item ? itemLabel(item) : ""}
          </span>
        </span>
        <ChevronRightIcon className="shrink-0 text-slate-600" />
      </button>

      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1" role="group" aria-label="Passages">
          <button
            type="button"
            className={stepButton}
            onClick={() => onPlayItem(itemIndex - 1)}
            disabled={itemIndex <= 0}
            aria-label="Previous passage"
            title="Previous passage"
          >
            <SkipBackIcon width={16} height={16} />
          </button>
          <button
            type="button"
            className={stepButton}
            onClick={() => onPlayItem(itemIndex + 1)}
            disabled={itemIndex >= count - 1}
            aria-label="Next passage"
            title="Next passage"
          >
            <SkipForwardIcon width={16} height={16} />
          </button>
        </div>
        <ModeToggle mode={mode} onModeChange={onModeChange} />
      </div>

      {memorization && <MemorizationSummary {...memorization} />}
    </div>
  );
};

export default PlaylistBar;
