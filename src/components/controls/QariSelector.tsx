import ChevronDownIcon from "../icons/ChevronDownIcon";
import { Sheet, SheetBody, SheetHeader } from "../ui/Sheet";
import qaris, { type QariKey } from "./qari";

/** A microphone: "who recites". */
const ReciterIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <path d="M12 18v3" />
  </svg>
);

/**
 * The reciter, in the playback bar beside what is playing: it is chosen once
 * and seldom changed, so it sits with the audio rather than above the text.
 */
export const ReciterButton = ({ qariKey, onClick }: { qariKey: QariKey; onClick: () => void }) => {
  const name = qaris[qariKey]?.name ?? "Reciter";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Reciter: ${name}. Change reciter.`}
      className="-my-1 flex min-h-10 min-w-0 shrink items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-primary"
    >
      <ReciterIcon />
      <span className="truncate">{name}</span>
      <ChevronDownIcon width={14} height={14} className="shrink-0 text-slate-500" />
    </button>
  );
};

type ReciterSheetProps = {
  open: boolean;
  onClose: () => void;
  qariKey: QariKey;
  setQariKey: (key: QariKey) => void;
};

/** Bottom sheet to pick the reciter. One tap picks and closes. */
export const ReciterSheet = ({ open, onClose, qariKey, setQariKey }: ReciterSheetProps) => (
  <Sheet open={open} onClose={onClose}>
    <SheetHeader title="Reciter" />
    <SheetBody>
      <fieldset className="overflow-hidden rounded-lg border border-slate-200">
        <legend className="sr-only">Reciter</legend>
        {Object.values(qaris).map((qari) => {
          const selected = qari.id === qariKey;
          return (
            <label
              key={qari.id}
              className={`flex min-h-12 cursor-pointer items-center gap-3 border-b border-slate-100 px-3 last:border-b-0 ${
                selected ? "bg-indigo-50" : "hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="qari"
                value={qari.id}
                checked={selected}
                onChange={() => {
                  setQariKey(qari.id);
                  onClose();
                }}
                className="accent-primary"
              />
              <span className="text-sm font-semibold text-slate-900">{qari.name}</span>
            </label>
          );
        })}
      </fieldset>
    </SheetBody>
  </Sheet>
);
