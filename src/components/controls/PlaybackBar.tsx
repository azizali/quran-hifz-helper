import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { surahs } from "../../_main/config";
import type { TrackObject, TrackUrl } from "../../_main/types";
import {
  barTarget,
  barValue,
  type PlaybackPosition,
  type SeekTo,
  type SubscribeToPosition,
} from "../hooks/quranPlayer/position";
import { SkipBackIcon, SkipForwardIcon } from "../icons/ControlIcons";

const formatTime = (seconds: number) => {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${(whole % 60).toString().padStart(2, "0")}`;
};

const skipButton =
  "grid h-11 w-10 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-50 hover:text-primary disabled:text-slate-300 disabled:hover:bg-transparent";

type PlaybackBarProps = {
  /** Everything being played, in order: the bar spans all of it. */
  tracks: TrackObject[];
  activeTrackUrl: TrackUrl;
  subscribeToPosition: SubscribeToPosition;
  seekTo: SeekTo;
  /** A playlist crosses surahs, so its ayat are named with their surah. */
  namesSurah: boolean;
  /** Who recites, e.g. "Suwayd": the button beside Play is only an icon. */
  reciterName?: string;
};

/**
 * Where playback is in the whole selection, with the ayah before and after a
 * tap away. The app draws it itself, on the web and in the apps alike. The
 * browser's own bar only knew the piece of audio loaded, and some installed
 * web apps left it out.
 */
const PlaybackBar = ({ tracks, activeTrackUrl, subscribeToPosition, seekTo, namesSurah, reciterName }: PlaybackBarProps) => {
  const [heard, setHeard] = useState<{ tracks: TrackObject[]; position: PlaybackPosition } | null>(null);
  const [dragValue, setDragValue] = useState<number | null>(null);
  const sliderRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => subscribeToPosition((position) => setHeard({ tracks, position })),
    [subscribeToPosition, tracks]
  );

  // A position heard for another selection says nothing about this one.
  const position: PlaybackPosition =
    heard?.tracks === tracks
      ? heard.position
      : {
          index: Math.max(0, tracks.findIndex((t) => t.trackUrl === activeTrackUrl)),
          positionSeconds: 0,
          durationSeconds: 0,
        };

  const value = dragValue ?? barValue(position);
  const shownIndex = dragValue === null ? position.index : barTarget(dragValue, tracks.length).index;
  const shown = tracks[shownIndex];

  const goTo = (index: number, fraction = 0) => {
    // Shown at once: an ayah far ahead takes a moment to load.
    setHeard({ tracks, position: { index, positionSeconds: 0, durationSeconds: 0 } });
    seekTo(index, fraction);
  };

  // React's onChange follows every move; the DOM's own "change" comes once, on
  // letting go, whether by finger, mouse or key.
  const commit = useEffectEvent((next: number) => {
    setDragValue(null);
    const { index, fraction } = barTarget(next, tracks.length);
    goTo(index, fraction);
  });
  useEffect(() => {
    const slider = sliderRef.current;
    if (!slider) return;
    const onCommit = () => commit(Number(slider.value));
    slider.addEventListener("change", onCommit);
    return () => slider.removeEventListener("change", onCommit);
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!step) return;
    e.preventDefault(); // an arrow moves one ayah, not a hundredth of one
    if (tracks[position.index + step]) goTo(position.index + step);
  };

  if (!shown) return null;
  const name = namesSurah ? `${surahs[shown.surahNumber - 1].name} ${shown.ayatNumber}` : `Ayah ${shown.ayatNumber}`;
  const place = `${shownIndex + 1} of ${tracks.length}`;

  return (
    <div className="flex items-center gap-1 border-t border-slate-200 bg-surface px-2 pt-1" role="group" aria-label="Playback" data-tour="playback">
      <button
        type="button"
        className={skipButton}
        disabled={position.index === 0}
        onClick={() => goTo(position.index - 1)}
        aria-label="Previous ayah"
      >
        <SkipBackIcon width={18} height={18} />
      </button>
      <div className="min-w-0 flex-1">
        <input
          ref={sliderRef}
          type="range"
          className="playback-slider"
          style={{ "--played": `${(value / tracks.length) * 100}%` } as CSSProperties}
          min={0}
          max={tracks.length}
          step={0.01}
          value={value}
          onChange={(e) => setDragValue(Number(e.target.value))}
          onPointerCancel={() => setDragValue(null)}
          onKeyDown={onKeyDown}
          aria-label="Playback position"
          aria-valuetext={`${name}, ${place}`}
        />
        <div className="flex items-center justify-between gap-2 text-xs leading-4 tabular-nums text-slate-500">
          <span className="min-w-0 truncate">
            <span className="font-semibold text-slate-700">{name}</span>
            {dragValue === null && position.durationSeconds > 0 && (
              <>
                {" · "}
                {formatTime(position.positionSeconds)} / {formatTime(position.durationSeconds)}
              </>
            )}
            {reciterName && ` · ${reciterName}`}
          </span>
          <span className="shrink-0">{place}</span>
        </div>
      </div>
      <button
        type="button"
        className={skipButton}
        disabled={position.index >= tracks.length - 1}
        onClick={() => goTo(position.index + 1)}
        aria-label="Next ayah"
      >
        <SkipForwardIcon width={18} height={18} />
      </button>
    </div>
  );
};

export default PlaybackBar;
