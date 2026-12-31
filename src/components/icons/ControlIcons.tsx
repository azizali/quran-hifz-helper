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

/** A quarter arc on a faint ring; spins unless reduced motion is asked for. */
export const SpinnerIcon = ({ className = "", ...props }: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" className={`motion-safe:animate-spin ${className}`} {...props}>
    <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2.5" />
    <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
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

/** Words of a line, some of them chosen. */
export const WordsIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
    <path d="M4 5h16M4 12h3M17 12h3M4 19h16M10 9h4v6h-4z" />
  </svg>
);

export const LoopIcon = (props: IconProps) => (
  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2} {...props}>
    <path d="M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3" />
  </svg>
);

/**
 * Text and translation: the Arabic letter ain beside a Latin A. Two alphabets
 * side by side say "script and translation" where "Aa" only said "font size".
 * Real letters, so each is drawn in its own typeface.
 */
export const TextStyleIcon = ({ className = "" }: { className?: string }) => (
  <span aria-hidden="true" className={`inline-flex items-baseline gap-1 leading-none ${className}`}>
    <span lang="ar" className="text-[1.375rem]" style={{ fontFamily: '"Amiri", "Geeza Pro", serif', lineHeight: 0.8 }}>
      ع
    </span>
    <span className="text-[1.0625rem] font-bold">A</span>
  </span>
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

export const SearchIcon = (props: IconProps) => (
  <svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2} {...props}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </svg>
);

export const EyeIcon = (props: IconProps) => (
  <svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="2.8" />
  </svg>
);

export const EyeOffIcon = (props: IconProps) => (
  <svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
    <path d="M9.9 5.8A9.6 9.6 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 01-2.6 3.3M6.2 7.4A16.5 16.5 0 002.5 12S6 18.5 12 18.5a9.3 9.3 0 004.2-1" />
    <path d="M4 4l16 16M9.9 10a2.8 2.8 0 004 4" />
  </svg>
);
