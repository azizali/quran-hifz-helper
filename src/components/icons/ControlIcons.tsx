import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export const ChevronLeftIcon = (props: IconProps) => (
  <svg width={16} height={16} viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2} {...props}>
    <path d="M15 6l-6 6 6 6" />
  </svg>
);

/** Four corners opening out: focus on the ayat. */
export const FocusIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
    <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
  </svg>
);

/** A side panel with an arrow pointing out: "show the controls". */
export const PanelOpenIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9 4v16M13 10l2 2-2 2" />
  </svg>
);

export const PlayIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...props}>
    <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
  </svg>
);

export const PauseIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...props}>
    <rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" />
    <rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" />
  </svg>
);

export const RestartIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
    <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" />
    <path d="M3.5 3.5v5h5" />
  </svg>
);

export const LoopIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2} {...props}>
    <path d="M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3" />
  </svg>
);

/** Text style: a large and a small letter, for the Quran text settings. */
export const TextStyleIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
    <path d="M3 18L8.5 5h1L15 18M5.2 13.5h7.6" />
    <path d="M17 11.5a2.5 2.5 0 015 0V18M22 15.2c-.9-.5-1.7-.7-2.5-.7-1.6 0-2.5.8-2.5 1.9s.9 1.8 2 1.8c1.3 0 2.4-.9 3-2" />
  </svg>
);

export const ChevronRightIcon = (props: IconProps) => (
  <svg width={16} height={16} viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2} {...props}>
    <path d="M9 6l6 6-6 6" />
  </svg>
);

/** Previous passage: a bar and a triangle pointing back. */
export const SkipBackIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...props}>
    <rect x="5" y="5.5" width="2.2" height="13" rx="1" fill="currentColor" />
    <path d="M19 5.5v13L9 12z" fill="currentColor" />
  </svg>
);

/** Next passage: a triangle and a bar. */
export const SkipForwardIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...props}>
    <path d="M5 5.5v13L15 12z" fill="currentColor" />
    <rect x="16.8" y="5.5" width="2.2" height="13" rx="1" fill="currentColor" />
  </svg>
);

export const PlusIcon = (props: IconProps) => (
  <svg width={16} height={16} viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2} {...props}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const CloseIcon = (props: IconProps) => (
  <svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2} {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const ArrowUpIcon = (props: IconProps) => (
  <svg width={16} height={16} viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2} {...props}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
);

export const ArrowDownIcon = (props: IconProps) => (
  <svg width={16} height={16} viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2} {...props}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
);

/** An open book: the Surah source, as against a playlist. */
export const BookOpenIcon = (props: IconProps) => (
  <svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
    <path d="M12 6.5C10.3 5.2 8 4.5 4 4.5v13c4 0 6.3.7 8 2 1.7-1.3 4-2 8-2v-13c-4 0-6.3.7-8 2zM12 6.5v13" />
  </svg>
);
