/**
 * Something other than the recitation that plays for a while: the words being
 * repeated. While it has the sound, the lock screen's buttons are its own.
 */
export type AudioBorrower = { play: () => void; pause: () => void };

let borrower: AudioBorrower | null = null;
const listeners = new Set<(borrowed: boolean) => void>();

export const audioBorrower = () => borrower;

/** Takes the sound from the recitation. Returns what gives it back. */
export const borrowAudio = (next: AudioBorrower) => {
  borrower = next;
  listeners.forEach((listener) => listener(true));
  return () => {
    if (borrower !== next) return;
    borrower = null;
    listeners.forEach((listener) => listener(false));
  };
};

/** Hears when the sound is taken (true) and given back (false). */
export const subscribeToBorrowing = (listener: (borrowed: boolean) => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
