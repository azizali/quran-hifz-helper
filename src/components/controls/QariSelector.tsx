import { useLocalStorage } from "usehooks-ts";
import PinIcon from "../icons/PinIcon";
import { Sheet, SheetBody, SheetHeader } from "../ui/Sheet";
import qaris, { sortQaris, togglePinned, type QariKey } from "./qari";

/** A microphone: "who recites". */
const ReciterIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <path d="M12 18v3" />
  </svg>
);

/**
 * The reciter, beside Play: it is chosen once and seldom changed, so it sits
 * with the audio rather than above the text. On narrow phones only the icon
 * shows; the full name is always in its label.
 */
export const ReciterButton = ({ qariKey, onClick }: { qariKey: QariKey; onClick: () => void }) => {
  const qari = qaris[qariKey];
  const name = qari?.name ?? "Reciter";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Reciter: ${name}. Change reciter.`}
      title={name}
      className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-surface px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-primary"
    >
      <ReciterIcon />
      <span className="hidden min-[400px]:inline">{qari?.shortName ?? "Reciter"}</span>
    </button>
  );
};

type ReciterSheetProps = {
  open: boolean;
  onClose: () => void;
  qariKey: QariKey;
  setQariKey: (key: QariKey) => void;
};

/**
 * Bottom sheet to pick the reciter. One tap picks and closes. Reciters are
 * listed by name; the pin beside each keeps it at the top, on this device.
 */
export const ReciterSheet = ({ open, onClose, qariKey, setQariKey }: ReciterSheetProps) => {
  const [stored, setPinned] = useLocalStorage<QariKey[]>("pinnedQaris", []);
  // Saved by an older or other build, it may not be a list.
  const pinned = Array.isArray(stored) ? stored : [];
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader title="Reciter" />
      <SheetBody>
        <fieldset className="overflow-hidden rounded-lg border border-slate-200">
          <legend className="sr-only">Reciter</legend>
          {sortQaris(pinned).map((qari, index, sorted) => {
            const selected = qari.id === qariKey;
            const isPinned = pinned.includes(qari.id);
            // A firmer line under the last pinned reciter sets the group apart.
            const endsPinned = isPinned && !pinned.includes(sorted[index + 1]?.id);
            const tint = selected ? "bg-indigo-100" : isPinned ? "bg-indigo-50 hover:bg-indigo-100" : "hover:bg-slate-50";
            return (
              <div
                key={qari.id}
                className={`flex min-h-12 items-center border-b pr-1 last:border-b-0 ${tint} ${
                  endsPinned ? "border-indigo-200" : isPinned ? "border-indigo-100" : "border-slate-100"
                }`}
              >
                <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 pl-3">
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
                  <span className={`truncate text-sm font-semibold ${selected ? "text-primary" : "text-slate-900"}`}>{qari.name}</span>
                </label>
                <button
                  type="button"
                  onClick={() => setPinned(togglePinned(pinned, qari.id))}
                  aria-pressed={isPinned}
                  aria-label={`Pin ${qari.name} to the top`}
                  title={isPinned ? "Unpin" : "Pin to the top"}
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg transition-colors ${
                    isPinned ? "text-primary hover:bg-indigo-200" : "text-slate-400 hover:bg-slate-100 hover:text-primary"
                  }`}
                >
                  <PinIcon filled={isPinned} className={isPinned ? "" : "rotate-45"} />
                </button>
              </div>
            );
          })}
        </fieldset>
      </SheetBody>
    </Sheet>
  );
};
