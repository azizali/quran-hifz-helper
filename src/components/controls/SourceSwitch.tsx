import { BookOpenIcon } from "../icons/ControlIcons";
import PlaylistIcon from "../icons/PlaylistIcon";

type SourceSwitchProps = {
  /** What plays: one surah (or a range of it), or a playlist. Never both. */
  source: "surah" | "playlist";
  /** Back to a surah, keeping the passage on screen as the selection. */
  onSurah: () => void;
  /** Opens the playlists to pick one; the switch flips once one plays. */
  onPlaylist: () => void;
  /** The user's playlists planned for today, flagged on the Playlist tab. */
  todayCount: number;
};

/**
 * Two tabs at the top of the controls: Surah or Playlist. The controls below
 * change with them, so it is always clear which of the two is playing.
 */
export const SourceSwitch = ({ source, onSurah, onPlaylist, todayCount }: SourceSwitchProps) => {
  const tab = (selected: boolean) =>
    `relative flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold ${
      selected ? "bg-surface text-primary shadow-sm" : "text-slate-600 hover:text-slate-900"
    }`;
  return (
    <div className="flex gap-0.5 rounded-lg bg-slate-100 p-0.5" role="tablist" aria-label="What to play">
      <button
        type="button"
        role="tab"
        aria-selected={source === "surah"}
        onClick={() => source !== "surah" && onSurah()}
        className={tab(source === "surah")}
      >
        <BookOpenIcon />
        Surah
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={source === "playlist"}
        onClick={onPlaylist}
        aria-label={
          source === "playlist"
            ? "Playlist: see its passages or choose another"
            : `Playlist: choose one to play${todayCount ? `. ${todayCount} planned for today` : ""}`
        }
        className={tab(source === "playlist")}
      >
        <PlaylistIcon width={18} height={18} aria-hidden="true" />
        Playlist
        {source === "surah" && todayCount > 0 && (
          <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold leading-[18px] text-on-primary">
            {todayCount} today
          </span>
        )}
      </button>
    </div>
  );
};

export default SourceSwitch;
