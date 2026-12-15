import type { ReactNode } from "react";
import { type TrackUrl } from "../../_main/types";
import { describeProgress, isPlayOnce, type RepeatSettings } from "../hooks/quranPlayer/repeatSettings";
import type { RepeatCounters } from "../hooks/quranPlayer/useAudioElementEvents";
import { CloseIcon, PauseIcon, PlayIcon, SpinnerIcon } from "../icons/ControlIcons";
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
  playbackRate: number;
  onOpenSpeed: () => void;
  handlePlay: (args: { activeTrackUrl: TrackUrl }) => void;
  handlePause: () => void;
  /** Stops a download started by Play. */
  onCancelLoading: () => void;
  repeat: RepeatSettings;
  repeatCounters: RepeatCounters;
  onOpenRepeat: () => void;
  /** The ayah a reader tapped: Play starts from it instead of where playback stands. */
  playFrom?: { ayah: number; play: () => void };
  /** What Play will play, e.g. "3–5"; the button reads "Play 3–5". Empty for the whole surah. */
  playRange?: { text: string; spoken: string };
  /** What a tap has selected, shown above Play as a chip whose × undoes it. */
  selection?: Selection;
  /** A hint in place of the chip, until the reader has tapped an ayah once. */
  hint?: { text: string; onDismiss: () => void };
  /** Who recites, beside Play. */
  reciter?: ReactNode;
};

export type Selection = {
  /** The chip's words, e.g. "From 12" or "Ayahs 5–12". */
  label: ReactNode;
  /** Muted words after the chip, saying what a tap does next. */
  next?: string;
  /** For the × button, e.g. "Clear: play the whole surah". */
  clearLabel: string;
  onClear: () => void;
  /** Shown during playback too: a start tapped while listening, waiting for its end. */
  whilePlaying?: boolean;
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
  playbackRate,
  onOpenSpeed,
  handlePlay,
  handlePause,
  onCancelLoading,
  repeat,
  repeatCounters,
  onOpenRepeat,
  playFrom,
  playRange,
  selection,
  hint,
  reciter,
}: PlayerActionBarProps) => {
  const fromHere = !isPlaying && !isLoading ? playFrom : undefined;
  const counting = hasStarted && !isPlayOnce(repeat) && activeAyatNumber > 0;
  const count = loadProgress && loadProgress.total > 1 ? `${loadProgress.loaded} of ${loadProgress.total}` : "";
  // How far the download has got, shown as the button filling up.
  const filled = loadProgress && loadProgress.total > 0 ? loadProgress.loaded / loadProgress.total : 0;

  return (
    <div className="border-t border-slate-200 bg-surface px-2 pt-2 pb-2">
      {!isLoading && ((selection && (!isPlaying || selection.whilePlaying)) || (!counting && !isPlaying && hint)) && (
        <div className="flex min-h-9 items-center gap-2 px-1 pb-1.5 text-[13px] text-slate-500" aria-live="polite">
          {selection && (!isPlaying || selection.whilePlaying) ? (
            <>
              <span className="inline-flex h-8 min-w-0 shrink-0 items-center rounded-full bg-indigo-50 pl-3 font-semibold text-indigo-900">
                <span className="truncate tabular-nums">{selection.label}</span>
                <button
                  type="button"
                  onClick={selection.onClear}
                  aria-label={selection.clearLabel}
                  title={selection.clearLabel}
                  // The chip is 32px; the button reaches past it to a 44px target.
                  className="relative -my-1.5 grid h-11 w-9 shrink-0 place-items-center rounded-full text-indigo-700 hover:text-primary"
                >
                  <CloseIcon width={14} height={14} />
                </button>
              </span>
              {selection.next && <span className="min-w-0 truncate">{selection.next}</span>}
            </>
          ) : (
            hint && (
              <>
                <span className="min-w-0 flex-1">{hint.text}</span>
                <button
                  type="button"
                  onClick={hint.onDismiss}
                  aria-label="Dismiss the tip"
                  className="-my-1.5 grid h-11 w-9 shrink-0 place-items-center text-slate-400 hover:text-slate-700"
                >
                  <CloseIcon width={14} height={14} />
                </button>
              </>
            )
          )}
        </div>
      )}
      {counting && !(isPlaying && selection?.whilePlaying) && (
        <p className="truncate px-1 pb-1.5 text-xs tabular-nums text-slate-500" aria-live="polite">
          {describeProgress(activeAyatNumber, repeat, repeatCounters)}
        </p>
      )}
      <div className="player-actions flex items-center gap-2">
        <SpeedPill playbackRate={playbackRate} onClick={onOpenSpeed} />
        <div className="player-play inline-flex min-w-0 flex-1 gap-1" role="group">
          <button
            type="button"
            aria-busy={isLoading || undefined}
            aria-label={
              isLoading
                ? `Loading audio${count ? `, ${count}` : ""}. Tap to cancel.`
                : !isPlaying && playRange
                  ? `Play ${playRange.spoken}`
                  : undefined
            }
            className={`relative inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-lg px-3 text-base font-semibold text-on-primary ${
              isLoading ? "bg-indigo-400" : "bg-primary hover:bg-indigo-700"
            }`}
            onClick={() =>
              isLoading
                ? onCancelLoading()
                : isPlaying
                  ? handlePause()
                  : fromHere
                    ? fromHere.play()
                    : handlePlay({ activeTrackUrl })
            }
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
                {/* The button cancels while it loads: the × says so without more words. */}
                <CloseIcon width={14} height={14} className="relative ml-auto shrink-0 opacity-80" />
              </>
            ) : (
              <>
                {isPlaying ? (
                  <PauseIcon width={16} height={16} />
                ) : (
                  <PlayIcon width={16} height={16} className={playRange ? "player-play-icon shrink-0" : "shrink-0"} />
                )}
                {/* What Play plays: the range, or from a tapped ayah to the range's end. */}
                {isPlaying ? (
                  "Pause"
                ) : playRange ? (
                  <span className="truncate">
                    Play <span className="tabular-nums">{playRange.text}</span>
                  </span>
                ) : (
                  "Play"
                )}
              </>
            )}
          </button>
        </div>
        {reciter}
        <RepeatPill repeat={repeat} onClick={onOpenRepeat} />
      </div>
    </div>
  );
};

export default PlayerActionBar;
