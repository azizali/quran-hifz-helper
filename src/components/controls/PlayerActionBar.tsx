import type { ReactNode } from "react";
import { type TrackUrl } from "../../_main/types";
import type { PlayTarget, SelectionChip } from "../hooks/useAyahSelection";
import { describeProgress, isPlayOnce, type RepeatSettings } from "../hooks/quranPlayer/repeatSettings";
import type { RepeatCounters } from "../hooks/quranPlayer/useAudioElementEvents";
import { CloseIcon, PauseIcon, PlayIcon, SpinnerIcon } from "../icons/ControlIcons";
import { SpeedPill } from "./PlaybackSpeedControl";
import { RepeatPill } from "./RepeatControl";

type PlayerActionBarProps = {
  isPlaying: boolean;
  /** Audio is downloading after a play request: Play shows it, and a tap cancels. */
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
  onCancelLoading: () => void;
  repeat: RepeatSettings;
  repeatCounters: RepeatCounters;
  onOpenRepeat: () => void;
  /** What Play will play, named on the button; none for the whole surah. */
  playTarget?: PlayTarget;
  /** What a tap has selected, as a chip above Play with a Clear button. */
  selection?: SelectionChip;
  /** A hint in the chip's place, until the reader has tapped an ayah once. */
  hint?: { text: string; onDismiss: () => void };
  /** Who recites, beside Play. */
  reciter?: ReactNode;
};

/** A small × with a 44px target, for the hint. */
const DismissButton = ({ label, onClick, className }: { label: string; onClick: () => void; className: string }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className={`-my-1.5 grid h-11 w-9 shrink-0 place-items-center ${className}`}
  >
    <CloseIcon width={14} height={14} />
  </button>
);

/** What is selected, and Clear in a word: a reader who selected by accident looks for a way back. */
const Chip = ({ label, next, clearLabel, onClear, onWords }: SelectionChip) => (
  <>
    <span className="inline-flex h-8 max-w-[60%] shrink-0 items-center rounded-full bg-indigo-50 px-3 font-semibold text-indigo-900">
      <span className="truncate tabular-nums">{label}</span>
    </span>
    {next && <span className="line-clamp-2 min-w-0 leading-4">{next}</span>}
    {onWords && (
      <button
        type="button"
        data-tour="words"
        onClick={onWords}
        aria-label="Choose words of this ayah to repeat"
        className="group -my-1.5 ml-auto inline-flex min-h-11 shrink-0 items-center"
      >
        <span className="inline-flex h-8 items-center rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 group-hover:border-primary group-hover:text-primary">
          Words
        </span>
      </button>
    )}
    <button
      type="button"
      onClick={onClear}
      aria-label={clearLabel}
      title={clearLabel}
      className={`-my-1.5 ${onWords ? "" : "ml-auto"} inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-primary hover:bg-indigo-50`}
    >
      <CloseIcon width={14} height={14} />
      Clear
    </button>
  </>
);

/**
 * One row: speed, Play, reciter, repeat, the three beside Play as icons. Above it, one line at most: what is selected
 * and Clear, the repeat count while repeats are counting, or a first-use hint.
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
  playTarget,
  selection: chip,
  hint,
  reciter,
}: PlayerActionBarProps) => {
  // The playback bar above has the line that sets them both apart from the text.
  const barShown = hasStarted || isPlaying || isLoading;
  const idle = !isPlaying && !isLoading;
  // The line above Play: a selection outranks the repeat count, which outranks the hint.
  const counting = !chip && hasStarted && !isPlayOnce(repeat) && activeAyatNumber > 0;
  const tip = !chip && !counting && idle ? hint : undefined;

  const count = loadProgress && loadProgress.total > 1 ? `${loadProgress.loaded} of ${loadProgress.total}` : "";
  // How far the download has got, shown as the button filling up.
  const filled = loadProgress && loadProgress.total > 0 ? loadProgress.loaded / loadProgress.total : 0;
  const target = idle ? playTarget : undefined;

  const onPlayButton = () => {
    if (isLoading) onCancelLoading();
    else if (isPlaying) handlePause();
    else if (target?.play) target.play();
    else handlePlay({ activeTrackUrl });
  };

  return (
    <div className={`bg-surface px-2 pt-2 pb-2 ${barShown ? "" : "border-t border-slate-200"}`}>
      {(chip || tip) && (
        <div className="flex min-h-9 items-center gap-2 px-1 pb-1.5 text-[13px] text-slate-500" aria-live="polite" data-tour={chip && "chip"}>
          {chip ? (
            <Chip {...chip} />
          ) : (
            tip && (
              <>
                <span className="min-w-0 flex-1">{tip.text}</span>
                <DismissButton label="Dismiss the tip" onClick={tip.onDismiss} className="text-slate-400 hover:text-slate-700" />
              </>
            )
          )}
        </div>
      )}
      {counting && (
        <p className="truncate px-1 pb-1.5 text-xs tabular-nums text-slate-500" aria-live="polite">
          {describeProgress(activeAyatNumber, repeat, repeatCounters)}
        </p>
      )}
      <div data-tour="play" data-state={isPlaying ? "playing" : isLoading ? "loading" : "idle"} className="player-actions flex items-center gap-2">
        <SpeedPill playbackRate={playbackRate} onClick={onOpenSpeed} />
        <div className="player-play inline-flex min-w-0 flex-1 gap-1" role="group">
          <button
            type="button"
            aria-busy={isLoading || undefined}
            aria-label={
              isLoading
                ? `Loading audio${count ? `, ${count}` : ""}. Tap to cancel.`
                : target
                  ? `Play ${target.spoken}`
                  : undefined
            }
            className={`relative inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-lg px-3 text-base font-semibold text-on-primary ${
              isLoading ? "bg-indigo-400" : "bg-primary hover:bg-indigo-700"
            }`}
            onClick={onPlayButton}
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
            ) : isPlaying ? (
              <>
                <PauseIcon width={16} height={16} />
                Pause
              </>
            ) : (
              <>
                <PlayIcon width={16} height={16} className="shrink-0" />
                {target ? (
                  // Where the button is narrow, the word gives way so the range shows whole (see .player-play-word).
                  <span className="truncate">
                    <span className="player-play-word">Play </span>
                    <span className="tabular-nums">{target.text}</span>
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
