/** How to close each open sheet, the top one last. */
const openSheets: (() => void)[] = [];

/** Adds a sheet on top of those open. Returns what takes it off again. */
export const pushSheet = (close: () => void) => {
  openSheets.push(close);
  return () => {
    openSheets.splice(openSheets.indexOf(close), 1);
  };
};

export const isTopSheet = (close: () => void) => openSheets.at(-1) === close;

/** Closes the sheet on top, for Android's back button. False when none is open. */
export const closeTopSheet = (): boolean => {
  const closeTop = openSheets.at(-1);
  closeTop?.();
  return closeTop !== undefined;
};
