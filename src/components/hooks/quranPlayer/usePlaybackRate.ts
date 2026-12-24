import { useCallback } from "react";
import { between } from "../../savedData";
import { useStoredValue } from "../useStoredValue";

const STEP = 0.1;
export const MIN_PLAYBACK_RATE = 1;
export const MAX_PLAYBACK_RATE = 3;

const rateSchema = between(MIN_PLAYBACK_RATE, MAX_PLAYBACK_RATE);

/** The nearest speed the app offers: a step of 0.1 within the limits. */
const toOffered = (rate: number) =>
  Math.min(MAX_PLAYBACK_RATE, Math.max(MIN_PLAYBACK_RATE, Math.round(rate / STEP) * STEP));

/** How fast the recitation plays, saved on this device. */
export const usePlaybackRate = () => {
  const [playbackRate, setPlaybackRate] = useStoredValue("playbackRate", rateSchema, 1);

  const changePlaybackRate = useCallback((rate: number) => setPlaybackRate(toOffered(rate)), [setPlaybackRate]);
  const stepBy = useCallback((step: number) => setPlaybackRate((rate) => toOffered(rate + step)), [setPlaybackRate]);

  return {
    playbackRate,
    changePlaybackRate,
    onIncreasePlaybackRate: useCallback(() => stepBy(STEP), [stepBy]),
    onDecreasePlaybackRate: useCallback(() => stepBy(-STEP), [stepBy]),
    canIncreasePlaybackRate: playbackRate < MAX_PLAYBACK_RATE,
    canDecreasePlaybackRate: playbackRate > MIN_PLAYBACK_RATE,
  };
};
