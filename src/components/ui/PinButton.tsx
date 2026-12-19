import PinIcon from "../icons/PinIcon";

/** Keeps a row at the top of its list: upright and filled when pinned, a tilted outline when not. */
const PinButton = ({ name, pinned, onToggle }: { name: string; pinned: boolean; onToggle: () => void }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={pinned}
    aria-label={`Pin ${name} to the top`}
    title={pinned ? "Unpin" : "Pin to the top"}
    className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg transition-colors ${
      pinned ? "text-primary hover:bg-indigo-200" : "text-slate-400 hover:bg-slate-100 hover:text-primary"
    }`}
  >
    <PinIcon filled={pinned} className={pinned ? "" : "rotate-45"} />
  </button>
);

export default PinButton;
