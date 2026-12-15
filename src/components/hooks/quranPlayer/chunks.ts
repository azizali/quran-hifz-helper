/**
 * The web player decodes a range into one piece of uncompressed audio, which
 * for a whole long surah would take hours of audio and a gigabyte of memory.
 * So a long range is played in pieces of at most this many ayat, each built
 * while the one before it plays. Fewer pieces means fewer changes of the audio
 * source (which a locked Android screen can stop); smaller ones mean a shorter
 * wait and less memory.
 */
export const CHUNK_AYAHS = 20;

/** The piece of `tracks` that starts at index `start`. */
export const chunkAt = <T>(tracks: T[], start: number): T[] => tracks.slice(start, start + CHUNK_AYAHS);

/** Where the piece after the one starting at `start` begins, or null when that piece ends the range. */
export const nextChunkStart = (start: number, total: number): number | null =>
  start + CHUNK_AYAHS < total ? start + CHUNK_AYAHS : null;

/** Whether track `index` is in the piece that starts at `start`. */
export const chunkHolds = (start: number, index: number, total: number) =>
  index >= start && index < Math.min(start + CHUNK_AYAHS, total);
