import PinButton from "../ui/PinButton";
import { pinnedRowBorder, pinnedRowTint, usePins } from "../ui/pins";
import { RowArabic, RowText } from "../ui/RowList";
import { Sheet, SheetBody, SheetHeader } from "../ui/Sheet";
import qaris, { sortQaris, type QariKey } from "./qari";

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
  const { pinned, togglePin } = usePins<QariKey>("pinnedQaris");
  return (
    <Sheet open={open} onClose={onClose} size="tall">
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
