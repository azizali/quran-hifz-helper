/**
 * Every way the app moves the ayat on the screen by itself, whichever list or
 * pages show them. They are found by their attributes: the element that scrolls
 * is `data-ayat-list`, with `data-track-url` and `data-passage` inside it.
 */
const LIST = "[data-ayat-list]";

/** The list or pages of ayat on the screen. */
export const ayatList = () => document.querySelector<HTMLElement>(LIST);

/** Smooth, unless the reader asked their device for less motion. */
export const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

/**
 * Bring the playing ayah's row into the ayat list's view. Rows already fully
 * visible stay put; otherwise the row is centred, or, when it is too tall to
 * centre, its first line is placed at the top so reading starts there.
 * A list marked data-follow="off" stays put: its reader has scrolled away.
 */
export const scrollTrackIntoView = (trackUrl: string) => {
  const escaped =
    window.CSS && typeof window.CSS.escape === "function"
      ? window.CSS.escape(trackUrl)
      : trackUrl.replace(/"/g, '\\"');
  const row = document.querySelector<HTMLElement>(`[data-track-url="${escaped}"]`);
  const list = row?.closest<HTMLElement>(LIST);
  if (!row || !list || list.dataset.follow === "off") return;

  const listBox = list.getBoundingClientRect();
  const rowBox = row.getBoundingClientRect();
  const margin = 8;
  const behavior = scrollBehavior();

  // A zoomed mushaf page is wider than the screen: bring the ayah's start
  // (its right edge, the text being Arabic) into view sideways too.
  const wide = list.scrollWidth > list.clientWidth + 1;
  const offSide = wide && (rowBox.right > listBox.right - margin || rowBox.right < listBox.left + margin * 4);
  const left = offSide ? list.scrollLeft + rowBox.right - (listBox.right - margin) : list.scrollLeft;
  if (rowBox.top >= listBox.top + margin && rowBox.bottom <= listBox.bottom - margin) {
    if (offSide) list.scrollTo({ left, behavior });
    return;
  }

  const rowTop = list.scrollTop + (rowBox.top - listBox.top);
  const fitsCentred = rowBox.height < listBox.height * 0.6;
  const top = fitsCentred ? rowTop - (listBox.height - rowBox.height) / 2 : rowTop - margin;
  list.scrollTo({ top: Math.max(0, top), left, behavior });
};

/** Scrolls so a passage's heading is at the top. */
export const scrollPassageIntoView = (itemIndex: number, smooth = true) => {
  const section = document.querySelector<HTMLElement>(`[data-passage="${itemIndex}"]`);
  const list = section?.closest<HTMLElement>(LIST);
  if (!section || !list) return;
  const top = list.scrollTop + section.getBoundingClientRect().top - list.getBoundingClientRect().top;
  list.scrollTo({ top: Math.max(0, top), behavior: smooth ? scrollBehavior() : "auto" });
};

/** Centres an ayah that is near or past the edge of the screen: on mushaf pages, or in a list (by its passage, in a playlist). */
export const scrollAyahIntoView = (surah: number, ayah: number, passage?: number) => {
  const list = ayatList();
  // An ayah has no box of its own (its parts are laid out in the lines), so its first word is the target.
  const inPassage = passage === undefined ? "" : `[data-passage="${passage}"] `;
  const word =
    list?.querySelector<HTMLElement>(`.mushaf-ayah[data-surah="${surah}"][data-ayah="${ayah}"] .w`) ??
    list?.querySelector<HTMLElement>(`${inPassage}[data-ayat="${ayah}"]`);
  if (!list || !word) return;
  const [box, at] = [list.getBoundingClientRect(), word.getBoundingClientRect()];
  if (at.top > box.top + 48 && at.bottom < box.bottom - 48) return;
  // The start of an ayah too long to centre.
  word.scrollIntoView({ block: at.height > box.height * 0.6 ? "start" : "center", behavior: scrollBehavior() });
};
