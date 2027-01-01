import { useEffect, useState } from "react";
import { useStoredValue } from "../hooks/useStoredValue";
import { oneOf } from "../savedData";
import { TOUR_PARTS, TOUR_STEPS, type TourStep } from "./tourSteps";

const statusSchema = oneOf(["pending", "done"]);
const LAST = TOUR_STEPS.length - 1;

/** Nothing saved yet: the app has not been used on this device. */
const isFirstLaunch = () => localStorage.length === 0;

/** Asked as the tour reaches a step: what is on the screen depends on what the reader did before it. */
const isOpen = ({ targets, when }: TourStep) =>
  (!targets || targets.some((target) => document.querySelector(target))) && (!when || when());

const lastOpenBefore = (at: number) =>
  TOUR_STEPS.reduce((found, step, i) => (i < at && isOpen(step) ? i : found), 0);

const firstOpenAfter = (at: number, suits: (step: TourStep) => boolean = () => true) => {
  const found = TOUR_STEPS.findIndex((step, i) => i > at && suits(step) && isOpen(step));
  return found === -1 ? LAST : found;
};

/** How far each part has got, from 0 to 1. */
const progressAt = (at: number) =>
  TOUR_PARTS.map((part) => {
    const places = TOUR_STEPS.flatMap((step, i) => (step.part === part ? [i] : []));
    return places.filter((i) => i <= at).length / places.length;
  });

/**
 * The tour of the app: whether it is open, and at which step. It opens by itself
 * the first time the app is used, again if the app was closed before its end,
 * and whenever the reader asks for it. `onQuiet` pauses what is playing.
 */
export const useTour = ({ onQuiet }: { onQuiet: () => void }) => {
  const [status, setStatus] = useStoredValue("tour", statusSchema, () => (isFirstLaunch() ? "pending" : "done"));
  const [at, setAt] = useState<number | null>(() => (status === "pending" ? 0 : null));

  // Written down at once: anything the reader saves makes the next launch look like a later one.
  useEffect(() => {
    if (status === "pending") setStatus("pending");
  }, [status, setStatus]);

  const end = () => {
    setAt(null);
    setStatus("done");
  };
  const goTo = (next: number) => {
    if (TOUR_STEPS[next].quiet) onQuiet();
    setAt(next);
  };
  const goOn = (next: () => number) => {
    if (at === null) return;
    if (at === LAST) end();
    else goTo(next());
  };

  return {
    step:
      at === null
        ? null
        : { ...TOUR_STEPS[at], at, progress: progressAt(at), isFirst: at === 0, isLast: at === LAST },
    start: () => goTo(0),
    next: () => goOn(() => firstOpenAfter(at!)),
    back: () => at !== null && goTo(lastOpenBefore(at)),
    skipPart: () => goOn(() => firstOpenAfter(at!, ({ part }) => part !== TOUR_STEPS[at!].part)),
    /** To the last step, which says where the tour can be found again; from there, out. */
    leave: () => goOn(() => LAST),
  };
};

export type Tour = ReturnType<typeof useTour>;
export type ShownStep = NonNullable<Tour["step"]>;
