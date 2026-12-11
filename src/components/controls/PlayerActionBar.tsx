import type { ReactNode } from "react";
import { type TrackUrl } from "../../_main/types";
import { describeProgress, isPlayOnce, type RepeatSettings } from "../hooks/quranPlayer/repeatSettings";
import type { RepeatCounters } from "../hooks/quranPlayer/useAudioElementEvents";
import { PauseIcon, PlayIcon, RestartIcon, SpinnerIcon } from "../icons/ControlIcons";
import { SpeedPill } from "./PlaybackSpeedControl";
import { RepeatPill } from "./RepeatControl";

type PlayerActionBarProps = {
  isPlaying: boolean;
  /** Audio is downloading after a play request: Play shows it and waits. */
  isLoading: boolean;
  /** Tracks downloaded so far, when the player can count them (web). */
  loadProgress?: { loaded: number; total: number };
  /** Playback has begun since the audio loaded; the repeat count is only worth showing then. */
  hasStarted: boolean;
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
  /** The ayah a reader tapped: Play starts from it instead of where playback stands. */
  playFrom?: { ayah: number; play: () => void };
  /** Who recites, beside Play. */
  reciter?: ReactNode;
};

/**
 * One row: speed, Play, reciter, repeat. Someone who only reads sees nothing
 * else; the repeat count appears above it only while repeats are counting.
 */
const PlayerActionBar = ({
  isPlaying,
  isLoading,
  loadProgress,
  hasStarted,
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
  playFrom,
  reciter,
}: PlayerActionBarProps) => {
  const fromHere = !isPlaying && !isLoading ? playFrom : undefined;
  const pastStart = atStart === undefined ? activeAyatNumber > startingAyatNumber : !atStart;
  const showRestart = hasStarted && !isLoading && (pastStart || repeatCounters.rangePass > 1);
  const restartText = restartLabel ?? `Restart from ayah ${startingAyatNumber}`;
  const counting = hasStarted && !isPlayOnce(repeat) && activeAyatNumber > 0;
  const count = loadProgress && loadProgress.total > 1 ? `${loadProgress.loaded} of ${loadProgress.total}` : "";
  // How far the download has got, shown as the button filling up.
  const filled = loadProgress && loadProgress.total > 0 ? loadProgress.loaded / loadProgress.total : 0;

  return (
    <div className="border-t border-slate-200 bg-surface px-2 pt-2 pb-2">
      {counting && (
        <p className="truncate px-1 pb-1.5 text-xs tabular-nums text-slate-500" aria-live="polite">
          {describeProgress(activeAyatNumber, repeat, repeatCounters)}
        </p>
      )}
      <div className="player-actions flex items-center gap-2">
        <SpeedPill playbackRate={playbackRate} onClick={onOpenSpeed} />
        <div className="player-play inline-flex min-w-0 flex-1 gap-1" role="group">
          <button
            type="button"
            disabled={isLoading}
            aria-busy={isLoading || undefined}
            aria-label={
              isLoading ? `Loading audio${count ? `, ${count}` : ""}` : fromHere ? `Play from ayah ${fromHere.ayah}` : undefined
            }
            className="relative inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-lg bg-primary px-3 text-base font-semibold text-on-primary hover:bg-indigo-700 disabled:cursor-wait disabled:bg-indigo-400 disabled:hover:bg-indigo-400"
            onClick={() => (isPlaying ? handlePause() : fromHere ? fromHere.play() : handlePlay({ activeTrackUrl }))}
          >
            {isLoading ? (
              <>
                <span
                  className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none"
                  style={{ width: `${filled * 100}%` }}
                  aria-hidden="true"
                />
                <SpinnerIcon width={18} height={18} className="relative shrink-0" />
                <span className="relative truncate">Loading</span>
              </>
            ) : (
              <>
                {isPlaying ? <PauseIcon width={16} height={16} /> : <PlayIcon width={16} height={16} />}
                {isPlaying ? (
                  "Pause"
                ) : fromHere ? (
                  // The number is the reader's tap answered: Play now starts there.
                  <span className="truncate">
                    Play from <span className="tabular-nums">{fromHere.ayah}</span>
                  </span>
                ) : (
                  "Play"
                )}
              </>
            )}
          </button>
          {showRestart && (
            <button
              type="button"
              aria-label={restartText}
              title={restartText}
              className="grid min-h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-200 bg-surface text-slate-700 hover:bg-slate-50 hover:text-primary"
              onClick={handleReset}
            >
              <RestartIcon width={18} height={18} />
            </button>
          )}
        </div>
        {reciter}
        <RepeatPill repeat={repeat} onClick={onOpenRepeat} />
      </div>
    </div>
  );
};

export default PlayerActionBar;
