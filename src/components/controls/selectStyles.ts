/**
 * One quiet look for every dropdown on the player (Qari, Surah, From, To):
 * no box, just the value and a chevron, with a faint fill on hover.
 * 16px text also stops iOS from zooming the page when a select is focused.
 */
export const selectClass =
  "h-11 w-full min-w-0 appearance-none truncate rounded-lg bg-transparent pl-3 pr-8 text-base font-semibold tabular-nums text-slate-900 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-200 disabled:text-slate-400";

export const selectChevronClass = "pointer-events-none absolute right-2.5 text-slate-400";

/**
 * The two main pickers (Reciter, Surah) get a visible box and a darker chevron so
 * they read as dropdowns. Each also has a visible label above it.
 */
export const selectFieldClass =
  "h-11 w-full min-w-0 appearance-none truncate rounded-lg border border-slate-300 bg-white pl-3 pr-9 text-base font-semibold text-slate-900 hover:border-slate-400 focus:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-indigo-200";

export const selectFieldChevronClass = "pointer-events-none absolute right-3 text-slate-600";

export const selectLabelClass = "pl-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500";
