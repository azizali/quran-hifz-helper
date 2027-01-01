import PinButton from "../ui/PinButton";
import { pinnedRowBorder, pinnedRowTint, usePins } from "../ui/pins";
import { RowArabic, RowText } from "../ui/RowList";
import { Sheet, SheetBody, SheetHeader } from "../ui/Sheet";
import qaris, { sortQaris, type QariKey } from "./qari";

/** A person reciting: head and shoulders, with the voice going out. */
const ReciterIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3 20a6 6 0 0 1 12 0" />
    <path d="M16.5 6.5a4.5 4.5 0 0 1 0 6" />
    <path d="M19.5 4a8 8 0 0 1 0 11" />
  </svg>
);

/**
 * The reciter, beside Play: it is chosen once and seldom changed, so it sits
 * with the audio rather than above the text. Only the icon shows, to leave Play
 * room; the full name is in its label and tooltip.
 */
export const ReciterButton = ({ qariKey, onClick }: { qariKey: QariKey; onClick: () => void }) => {
  const qari = qaris[qariKey];
  const name = qari?.name ?? "Reciter";
  return (
    <button
      type="button"
      data-tour="reciter"
      onClick={onClick}
      aria-label={`Reciter: ${name}. Change reciter.`}
      title={name}
      className="grid min-h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-200 bg-surface text-slate-700 hover:bg-slate-50 hover:text-primary"
    >
      <ReciterIcon />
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
  const { pinned, togglePin } = usePins<QariKey>("pinnedQaris");
  return (
    <Sheet open={open} onClose={onClose} size="tall" name="reciters">
      <SheetHeader title="Reciter" />
      <SheetBody className="!px-0 !pb-2 !pt-0">
        <fieldset className="min-w-0">
          <legend className="sr-only">Reciter</legend>
          {sortQaris(pinned).map((qari, index, sorted) => {
            const selected = qari.id === qariKey;
            const isPinned = pinned.includes(qari.id);
            const nextPinned = pinned.includes(sorted[index + 1]?.id);
            return (
              <div
                key={qari.id}
                data-current={selected || undefined}
                className={`group/row flex items-center border-b pr-1 last:border-b-0 ${pinnedRowTint({ selected, pinned: isPinned })} ${pinnedRowBorder({ pinned: isPinned, nextPinned })}`}
              >
                <label className="relative flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4 pr-1 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-primary">
                  <input
                    type="radio"
                    name="qari"
                    value={qari.id}
                    checked={selected}
                    onChange={() => {
                      setQariKey(qari.id);
                      onClose();
                    }}
                    onClick={() => selected && onClose()} // the one in use changes nothing, but it is picked too
                    className="sr-only"
                  />
                  <RowText title={qari.name} />
                  <RowArabic>{qari.arabicName}</RowArabic>
                </label>
                <PinButton name={qari.name} pinned={isPinned} onToggle={() => togglePin(qari.id)} />
              </div>
            );
          })}
        </fieldset>
      </SheetBody>
    </Sheet>
  );
};
