import { useSyncExternalStore } from "react";

const CHECK_MS = 60_000;

const subscribe = (onChange: () => void) => {
  const timer = window.setInterval(onChange, CHECK_MS);
  // Timers stand still while the app is in the background, so it looks again on coming back.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
};

const dayNow = () => new Date().getDay();

/** Today's day of the week, 0 = Sunday. Changes at midnight, also in an app left open for days. */
export const useToday = () => useSyncExternalStore(subscribe, dayNow);
