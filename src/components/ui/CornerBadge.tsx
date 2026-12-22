/**
 * A small count on the top-right corner of an icon button, as the Playlist tab
 * shows today's count: the value stays in sight while the button stays an icon.
 * The parent must be `relative`. Hidden from screen readers: the button's label says it.
 */
export const CornerBadge = ({ children }: { children: React.ReactNode }) => (
  <span
    className="pointer-events-none absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center whitespace-nowrap rounded-full bg-primary px-1 text-[10px] font-bold leading-none tabular-nums text-on-primary ring-2 ring-surface"
    aria-hidden="true"
  >
    {children}
  </span>
);

export default CornerBadge;
