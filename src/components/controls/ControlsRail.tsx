import { useEffect, useState } from "react";
import type { PlayTarget, SelectionChip } from "../hooks/useAyahSelection";
import { CloseIcon, WordsIcon, LoopIcon, PanelOpenIcon, PauseIcon, PlayIcon, RestartIcon, SpinnerIcon } from "../icons/ControlIcons";

type ControlsRailProps = {
  isPlaying: boolean;
  /** Audio is downloading after a play request. */
  isLoading: boolean;
  onPlay: () => void;
  /** Stops a download started by Play. */
  onCancelLoading: () => void;
  /** What Play will play, as the Play bar names it. */
  playTarget?: PlayTarget;
  /** What is selected, to clear it from here too. */
  selection?: SelectionChip;
  onPause: () => void;
  /** None while words repeat: the recitation is not what plays. */
  onRestart?: () => void;
  onOpenRepeat: () => void;
  onShowControls: () => void;
  startingAyatNumber: number;
  activeAyatNumber: number;
  /** e.g. "Ayah 214 · play 2 of 3 · pass 4 of 10" */
  progressLabel: string;
  /** e.g. "3× each · 10× range" */
  repeatLabel: string;
};

// Labels show on their own for a moment when the rail appears, since touch screens have no hover.
const LABELS_VISIBLE_MS = 3500;

/**
 * Minimal playback controls shown in landscape when the controls drawer is
 * hidden. Each icon has a label on hover and keyboard focus.
 */
export const ControlsRail = ({
  isPlaying,
  isLoading,
  onPlay,
  onCancelLoading,
  playTarget,
  selection,
  onPause,
  onRestart,
  onOpenRepeat,
  onShowControls,
  startingAyatNumber,
  activeAyatNumber,
  progressLabel,
  repeatLabel,
}: ControlsRailProps) => {
  const [labelsShown, setLabelsShown] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setLabelsShown(false), LABELS_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const playLabel = isLoading
    ? { shown: "Loading: tap to cancel", spoken: "Loading audio. Tap to cancel." }
    : isPlaying
      ? { shown: "Pause", spoken: "Pause" }
      : playTarget
        ? { shown: `Play ${playTarget.text}`, spoken: `Play ${playTarget.spoken}` }
        : { shown: "Play", spoken: "Play" };

  const button = "rail-tip grid h-11 w-11 place-items-center rounded-[10px]";

  return (
    <nav className="player-rail" aria-label="Playback" data-labels={labelsShown ? "shown" : undefined}>
      <button
        type="button"
        onClick={onShowControls}
        data-label="Show controls"
        aria-label="Show controls"
        className={`${button} text-slate-700 hover:bg-indigo-50 hover:text-primary`}
      >
        <PanelOpenIcon />
      </button>
      <div className="my-0.5 h-px w-7 bg-slate-200" aria-hidden="true" />
      <button
        type="button"
        onClick={isLoading ? onCancelLoading : isPlaying ? onPause : onPlay}
        aria-busy={isLoading || undefined}
        data-label={playLabel.shown}
        aria-label={playLabel.spoken}
        className={`${button} relative text-on-primary ${isLoading ? "bg-indigo-400" : "bg-primary hover:bg-indigo-700"}`}
      >
        {isLoading ? (
          <>
            <SpinnerIcon className="absolute" width={30} height={30} />
            <CloseIcon width={14} height={14} />
          </>
        ) : isPlaying ? <PauseIcon /> : <PlayIcon />}
      </button>
      {selection && (
        <button
          type="button"
          onClick={selection.onClear}
          data-label={`Clear: ${selection.label}`}
          aria-label={selection.clearLabel}
          className={`${button} text-slate-700 hover:bg-indigo-50 hover:text-primary`}
        >
          <CloseIcon />
        </button>
      )}
      {selection?.onWords && (
        <button
          type="button"
          onClick={selection.onWords}
          data-label="Repeat words of this ayah"
          aria-label="Choose words of this ayah to repeat"
          className={`${button} text-slate-700 hover:bg-indigo-50 hover:text-primary`}
        >
          <WordsIcon />
        </button>
      )}
      {onRestart && <button
        type="button"
        onClick={onRestart}
        data-label={`Restart from ${startingAyatNumber}`}
        aria-label={`Restart from ayah ${startingAyatNumber}`}
        className={`${button} text-slate-700 hover:bg-indigo-50 hover:text-primary`}
      >
        <RestartIcon />
      </button>}
      <button
        type="button"
        onClick={onOpenRepeat}
        data-label={`Repeat: ${repeatLabel}`}
        aria-label={`Repeat settings: ${repeatLabel}`}
        className={`${button} text-slate-700 hover:bg-indigo-50 hover:text-primary`}
      >
        <LoopIcon />
      </button>
      {activeAyatNumber > 0 && (
        <>
          <div className="my-0.5 h-px w-7 bg-slate-200" aria-hidden="true" />
          <div
            tabIndex={0}
            data-label={progressLabel}
            aria-label={progressLabel}
            className="rail-tip grid h-11 w-11 place-items-center rounded-[10px] text-sm font-bold tabular-nums text-primary"
          >
            {activeAyatNumber}
          </div>
        </>
      )}
    </nav>
  );
};

export default ControlsRail;
