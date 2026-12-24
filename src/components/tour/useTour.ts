import { useEffect, useState } from "react";
import { useStoredValue } from "../hooks/useStoredValue";
import { oneOf } from "../savedData";
import { TOUR_STEPS, type TourStep } from "./tourSteps";

const statusSchema = oneOf(["pending", "done"]);

/** Nothing saved yet: the app has not been used on this device. */
const isFirstLaunch = () => localStorage.length === 0;

/** A step is left out when what it is about is not on the screen, e.g. From and To while a playlist plays. */
const isOnScreen = ({ targets }: TourStep) => !targets || targets.some((target) => document.querySelector(target));

/**
 * The tour of the app: whether it is open, and at which step. It opens by itself
 * the first time the app is used, again if the app was closed before its end,
 * and whenever the reader asks for it.
 */
export const useTour = () => {
  const [status, setStatus] = useStoredValue("tour", statusSchema, () => (isFirstLaunch() ? "pending" : "done"));
  const [tour, setTour] = useState<{ steps: TourStep[]; at: number } | null>(() =>
    status === "pending" ? { steps: TOUR_STEPS, at: 0 } : null
  );

  // Written down at once: anything the reader saves makes the next launch look like a later one.
  useEffect(() => {
    if (status === "pending") setStatus("pending");
  }, [status, setStatus]);

  const end = () => {
    setTour(null);
    setStatus("done");
  };
  const goTo = (at: number) => setTour((current) => current && { ...current, at });

  return {
    step: tour && {
      ...tour.steps[tour.at],
      number: tour.at + 1,
      count: tour.steps.length,
      isFirst: tour.at === 0,
      isLast: tour.at === tour.steps.length - 1,
    },
    start: () => setTour({ steps: TOUR_STEPS.filter(isOnScreen), at: 0 }),
    next: () => tour && (tour.at < tour.steps.length - 1 ? goTo(tour.at + 1) : end()),
    back: () => tour && goTo(Math.max(tour.at - 1, 0)),
    /** To the last step, which says where the tour can be found again; from there, out. */
    skip: () => tour && (tour.at < tour.steps.length - 1 ? goTo(tour.steps.length - 1) : end()),
  };
};

export type Tour = ReturnType<typeof useTour>;
export type ShownStep = NonNullable<Tour["step"]>;
