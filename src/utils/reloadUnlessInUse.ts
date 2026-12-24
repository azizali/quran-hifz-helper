const USES = ["pointerdown", "keydown", "wheel"] as const;

/**
 * Returns what to do when a new version of the web app is ready. A page nobody
 * has touched yet is loaded again, to show it. One in use is left alone, since a
 * reload would cut off the recitation and lose the reader's place; the new
 * version is there the next time the app is opened.
 */
export const reloadUnlessInUse = (reload = () => window.location.reload()) => {
  let inUse = false;
  const onUse = () => {
    inUse = true;
    USES.forEach((name) => window.removeEventListener(name, onUse, true));
  };
  USES.forEach((name) => window.addEventListener(name, onUse, { capture: true, passive: true }));
  return () => {
    if (!inUse) reload();
  };
};
