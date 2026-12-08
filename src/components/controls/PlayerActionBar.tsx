import type { ReactNode } from "react";
import { type TrackUrl } from "../../_main/types";
import { describeProgress, type RepeatSettings } from "../hooks/quranPlayer/repeatSettings";
import type { RepeatCounters } from "../hooks/quranPlayer/useAudioElementEvents";
import { PauseIcon, PlayIcon, RestartIcon } from "../icons/ControlIcons";
import { SpeedPill } from "./PlaybackSpeedControl";
import { RepeatPill } from "./RepeatControl";

type PlayerActionBarProps = {
  isPlaying: boolean;
  activeTrackUrl: TrackUrl;
  activeAyatNumber: number;
  startingAyatNumber: number;
  playbackRate: number;
  onOpenSpeed: () => void;
  handlePlay: (args: { activeTrackUrl: TrackUrl }) => void;
  handlePause: () => void;
  handleReset: () => void;
  repeat: RepeatSettings;
  repeatCounters: RepeatCounters;
  onOpenRepeat: () => void;
  /** Overrides the ayah-number check, e.g. in a playlist whose next passage starts at ayah 1. */
  atStart?: boolean;
  restartLabel?: string;
  /** Who recites, on the line above the buttons beside the progress. */
  reciter?: ReactNode;
};

const PlayerActionBar = ({
  isPlaying,
  activeTrackUrl,
  activeAyatNumber,
  startingAyatNumber,
  playbackRate,
  onOpenSpeed,
  handlePlay,
  handlePause,
  handleReset,
  repeat,
  repeatCounters,
  onOpenRepeat,
  atStart,
  restartLabel,
  reciter,
}: PlayerActionBarProps) => {
  const pastStart = atStart === undefined ? activeAyatNumber > startingAyatNumber : !atStart;
  const showRestart = pastStart || repeatCounters.rangePass > 1;
  const restartText = restartLabel ?? `Restart from ayah ${startingAyatNumber}`;

  return (
    <div className="border-t border-slate-200 bg-white px-2 pt-1.5 pb-2">
      <div className="flex min-h-8 items-center gap-2 pb-1">
        <span className="min-w-0 flex-1 truncate px-1 text-xs tabular-nums text-slate-500" aria-live="polite">
          {activeAyatNumber > 0 ? describeProgress(activeAyatNumber, repeat, repeatCounters) : ""}
        </span>
        {reciter}
      </div>
      <div className="player-actions flex items-center gap-2">
        <SpeedPill playbackRate={playbackRate} onClick={onOpenSpeed} />
        <div className="player-play inline-flex min-w-0 flex-1 gap-1" role="group">
          <button
            type="button"
            className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-base font-semibold text-white hover:bg-indigo-700"
            onClick={() => (isPlaying ? handlePause() : handlePlay({ activeTrackUrl }))}
          >
            {isPlaying ? <PauseIcon width={16} height={16} /> : <PlayIcon width={16} height={16} />}
            {isPlaying ? "Pause" : "Play"}
          </button>
          {showRestart && (
            <button
              type="button"
              aria-label={restartText}
              title={restartText}
              className="grid min-h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-primary"
              onClick={handleReset}
            >
              <RestartIcon width={18} height={18} />
            </button>
          )}
        </div>
        <RepeatPill repeat={repeat} onClick={onOpenRepeat} />
      </div>
    </div>
  );
};

export default PlayerActionBar;
