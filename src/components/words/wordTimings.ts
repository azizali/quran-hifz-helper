import type { QariKey } from "../controls/qari";

/**
 * When each word of an ayah starts in a reciter's recording, as stored (see
 * scripts/build-word-timings.py): the first word's start, then how much later
 * each next one starts, in hundredths of a second. Null where they are unknown.
 */
export type StoredTimings = number[] | null;

/** From one word to another, both included, by their place in the ayah (0 = the first). */
export type Phrase = { from: number; to: number };

/** A stretch of a recording in seconds. Without an end, it runs to the end of the recording. */
export type Span = { start: number; end?: number };

export const timingsPath = (qariKey: QariKey, surahNumber: number) => `quran-text/timings/${qariKey}/${surahNumber}.json`;

/** Where a phrase is in the recording. Null when the timings are missing or don't match the ayah's words. */
export const spanOfPhrase = (stored: StoredTimings | undefined, wordCount: number, { from, to }: Phrase): Span | null => {
  if (!stored || stored.length !== wordCount || from < 0 || to >= wordCount || from > to) return null;
  let at = 0;
  const starts = stored.map((later) => (at += later) / 100);
  // Words not timed on their own start together, so the phrase ends where the next one that does starts.
  return { start: starts[from], end: starts.slice(to + 1).find((start) => start > starts[to]) };
};

/** The phrase after a tap: the first word, then the last (either way round), then a new first word. */
export const tapWord = (phrase: Phrase | null, word: number): Phrase =>
  phrase && phrase.from === phrase.to && phrase.from !== word
    ? { from: Math.min(phrase.from, word), to: Math.max(phrase.from, word) }
    : { from: word, to: word };
