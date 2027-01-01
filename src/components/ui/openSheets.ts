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

/** Closes what was opened over the first one, which stays: the tour, over whose steps sheets come and go. */
export const closeSheetsOverFirst = () => {
  for (const close of openSheets.slice(1).reverse()) close();
};

/** Closes the sheet on top, for Android's back button. False when none is open. */
export const closeTopSheet = (): boolean => {
  const closeTop = openSheets.at(-1);
  closeTop?.();
  return closeTop !== undefined;
};
