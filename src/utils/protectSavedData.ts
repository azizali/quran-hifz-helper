import { READERS_WORK_KEYS } from "../components/savedData";

/**
 * Asks the browser not to clear the reader's bookmarks, playlists and marks when
 * the device runs short of space. Only once there are some, since a browser may
 * ask the reader about it.
 */
export const protectSavedData = async () => {
  if (!navigator.storage?.persist || !READERS_WORK_KEYS.some((key) => localStorage.getItem(key))) return;
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch (error) {
    console.warn("The browser would not say whether saved data is kept:", error);
  }
};
