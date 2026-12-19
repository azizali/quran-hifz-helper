/**
 * Where playback is, counted over the whole selection rather than whatever
 * audio happens to be loaded (a piece of 20 ayat on the web, one file in the
 * apps), so the bar on screen never starts over part-way through.
 */
export type PlaybackPosition = {
  /** Index of the ayah in the tracks being played. */
  index: number;
  /** Seconds into that ayah, and its length (0 until known). */
  positionSeconds: number;
  durationSeconds: number;
};

export type SubscribeToPosition = (listener: (position: PlaybackPosition) => void) => () => void;

/** Moves to a track, and a fraction (0 to 1) of the way into it. */
export type SeekTo = (index: number, fraction?: number) => void;

/**
 * The bar's value: one unit per ayah, since lengths are only known for audio
 * already loaded. 2.5 is half-way through the third ayah.
 */
export const barValue = ({ index, positionSeconds, durationSeconds }: PlaybackPosition): number =>
  index + (durationSeconds > 0 ? Math.min(Math.max(positionSeconds / durationSeconds, 0), 1) : 0);

/** The ayah and the fraction of it that a point on the bar stands for. */
export const barTarget = (value: number, trackCount: number): { index: number; fraction: number } => {
  const index = Math.max(0, Math.min(Math.floor(value), trackCount - 1));
  return { index, fraction: Math.min(Math.max(value - index, 0), 1) };
};

/**
 * The apps' queue holds each ayah `each` times in a row, and the whole range
 * once per pass. These two go between a place in it and a track.
 */
export const queueToTrack = (queueIndex: number, trackCount: number, each: number): number =>
  Math.floor(queueIndex / each) % trackCount;

/** The first play of a track, in the same pass as the queue entry now playing. */
export const trackToQueue = (index: number, currentQueueIndex: number, trackCount: number, each: number): number => {
  const passLength = trackCount * each;
  const pass = Math.floor(Math.max(currentQueueIndex, 0) / passLength);
  return pass * passLength + index * each;
};
