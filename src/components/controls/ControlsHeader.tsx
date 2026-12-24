import type { ReactNode } from "react";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import { FocusIcon, TextStyleIcon } from "../icons/ControlIcons";
import PlaylistIcon from "../icons/PlaylistIcon";
import { itemLabel, type PlaylistItem } from "../playlists/playlists";
import { describeSpan } from "../hooks/useAyahSelection";
import type { SURAH } from "../../_main/types";
import { buttonFieldClass } from "./selectStyles";

const TEXT_LABEL = "Text and appearance: size, layout, page colour, light or dark, script and translation";

type ControlsHeaderProps = {
  /** The Surah and Playlist tabs. */
  children: ReactNode;
  onOpenText: () => void;
  onHideControls: () => void;
};

/** The top row. Icon-only boxes, no captions, to keep the controls short; their names are in the labels and tooltips. */
export const ControlsHeader = ({ children, onOpenText, onHideControls }: ControlsHeaderProps) => (
  <div className="flex shrink-0 items-center gap-1.5 px-3 pt-2 pb-1">
    <div className="min-w-0 flex-1">{children}</div>
    <button
      type="button"
      data-tour="text"
      onClick={onOpenText}
      aria-label={TEXT_LABEL}
      title="Text and layout"
      className={`${buttonFieldClass} shrink-0`}
    >
      <TextStyleIcon />
    </button>
    <button
      type="button"
      data-tour="focus"
      onClick={onHideControls}
      aria-label="Focus: hide the controls"
      title="Focus: hide the controls"
      className={`${buttonFieldClass} shrink-0`}
    >
      <FocusIcon />
    </button>
  </div>
);

type CompactBarProps = {
  surah: SURAH;
  ayatRange: [number, number];
  /** The passage shown while a playlist plays, in place of the surah and range. */
  passage?: { item: PlaylistItem; index: number; count: number };
  onShowControls: () => void;
  onOpenText: () => void;
};

/** Portrait with the controls hidden: one line to bring them back (see .player-compact). */
export const CompactBar = ({ surah, ayatRange, passage, onShowControls, onOpenText }: CompactBarProps) => (
  <div className="player-compact shrink-0 items-center gap-1 border-b border-slate-200 px-2 py-1">
    <button
      type="button"
      onClick={onShowControls}
      aria-label="Show controls"
      className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left hover:bg-slate-50"
    >
      {passage && <PlaylistIcon width={18} height={18} className="shrink-0 text-primary" aria-hidden="true" />}
      <span className="truncate text-base font-semibold text-slate-900">
        {passage ? itemLabel(passage.item) : `${surah.number}. ${surah.name}`}
      </span>
      <span className="shrink-0 text-sm tabular-nums text-slate-500">
        {passage ? `${passage.index + 1}/${passage.count}` : describeSpan(ayatRange).text}
      </span>
      <ChevronDownIcon className="ml-auto shrink-0 text-slate-400" />
    </button>
    <button
      type="button"
      onClick={onOpenText}
      aria-label={TEXT_LABEL}
      className="grid min-h-11 w-10 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-50 hover:text-primary"
    >
      <TextStyleIcon />
    </button>
  </div>
);
