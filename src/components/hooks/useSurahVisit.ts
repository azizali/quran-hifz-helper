import { useState } from "react";

type Destination = { surah: number; ayah: number };

/**
 * Tells opening a surah from reading on into one. Opening (the surah list, a
 * bookmark, leaving a playlist) takes the mushaf pages there and starts afresh:
 * `id` changes, which hides the shown ayat and drops the selection. Scrolling
 * or tapping into a neighbouring surah changes the surah too, but the pages are
 * already where the reader wants them, so it is announced with `readOnTo` and
 * nothing moves or resets.
 */
export const useSurahVisit = (surahNumber: number, start: number) => {
  const [visit, setVisit] = useState({
    id: 0,
    surah: surahNumber,
    destination: { surah: surahNumber, ayah: start } as Destination,
  });
  // A surah that was not announced has been opened. Checked during render, so
  // the old surah's marks are never drawn on the new one.
  if (visit.surah !== surahNumber) {
    setVisit({ id: visit.id + 1, surah: surahNumber, destination: { surah: surahNumber, ayah: start } });
  }

  return {
    id: visit.id,
    /** Where the pages should go. A new object each time the reader asks. */
    destination: visit.destination,
    /** The surah is about to change to one the reader is already looking at. */
    readOnTo: (surah: number) => setVisit((current) => ({ ...current, surah })),
    /** Opens a surah at an ayah, also when it is the one shown. */
    open: (destination: Destination) =>
      setVisit((current) => ({ id: current.id + 1, surah: destination.surah, destination })),
    /** Goes to an ayah of the surah shown, and keeps everything else. */
    goTo: (ayah: number) =>
      setVisit((current) => ({ ...current, destination: { surah: current.surah, ayah } })),
  };
};
