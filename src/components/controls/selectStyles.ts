/**
 * One look for every control on the player that opens or toggles something:
 * a bordered 44px box under a small caption. Dropdowns (Reciter, Surah, From,
 * To) add a chevron. 16px text also stops iOS from zooming on a focused select.
 */
export const selectFieldClass =
  "h-11 w-full min-w-0 appearance-none truncate rounded-lg border border-slate-300 bg-white pl-3 pr-9 text-base font-semibold text-slate-900 hover:border-slate-400 focus:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-indigo-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:hover:border-slate-300";

export const selectFieldChevronClass = "pointer-events-none absolute right-3 text-slate-600";

export const selectLabelClass = "pl-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500";

/** Captions over the icon buttons are centred, so the longest ("Offline") fits the narrow box. */
export const buttonLabelClass = "text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500";

/** The same box for the icon buttons beside the dropdowns. */
export const buttonFieldClass =
  "flex h-11 w-[52px] items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:text-primary focus:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-indigo-200";
