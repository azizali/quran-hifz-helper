import { Sheet, SheetBody, SheetHeader, sheetPrimaryButton, sheetSecondaryButton } from "../ui/Sheet";

type LeaveRangeSheetProps = {
  /** The ayah tapped outside the range, or null when closed. */
  ayatNumber: number | null;
  ayatRange: [number, number];
  numberOfAyats: number;
  onConfirm: (ayatNumber: number) => void;
  onCancel: () => void;
};

/** Asks before an ayah outside the range replaces the range and starts playing. */
export const LeaveRangeSheet = ({ ayatNumber, ayatRange, numberOfAyats, onConfirm, onCancel }: LeaveRangeSheetProps) => {
  const [start, end] = ayatRange;
  const rangeText = start === end ? `ayah ${start}` : `ayahs ${start}–${end}`;
  const n = ayatNumber ?? 0;
  const toEnd = n === numberOfAyats ? `ayah ${n}` : `ayah ${n} to ${numberOfAyats}`;

  return (
    <Sheet open={ayatNumber !== null} onClose={onCancel} role="alertdialog">
      <SheetHeader title={`Play from ayah ${n}?`} trailing={null} />
      <SheetBody>
        <p className="text-sm text-slate-600">
          Ayah {n} is outside your range ({rangeText}). Playing it clears the range and plays {toEnd}, the rest of
          the surah.
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onCancel} className={`${sheetSecondaryButton} flex-1`}>
            Keep range
          </button>
          <button type="button" autoFocus onClick={() => onConfirm(n)} className={`${sheetPrimaryButton} flex-1`}>
            Play from {n}
          </button>
        </div>
      </SheetBody>
    </Sheet>
  );
};

export default LeaveRangeSheet;
