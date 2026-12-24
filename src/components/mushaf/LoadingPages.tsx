import { useEffect, useState } from "react";

/** A file is small, so one that takes this long is most likely not coming. */
const SLOW_MS = 5_000;

/** In the place of the pages until they are there, or until the device can fetch them. */
const LoadingPages = () => {
  const [isSlow, setIsSlow] = useState(() => navigator.onLine === false);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <p className="px-4 py-6 text-sm text-slate-500" role="status">
      {isSlow
        ? "These pages are not on this device yet. They will show here as soon as you are online."
        : "Loading the pages…"}
    </p>
  );
};

export default LoadingPages;
