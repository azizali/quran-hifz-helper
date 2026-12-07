import { surahs } from "../../_main/config";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import { selectFieldChevronClass, selectFieldClass, selectLabelClass } from "./selectStyles";
import SurahPickerSheet from "./SurahPickerSheet";

interface SurahSelectorProps {
  surahNumber: number;
  /** A surah was picked; the parent selects all its ayat. */
  onSurahChange: (surahNumber: number) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The surah field. It looks like the other dropdowns but opens a searchable
 * list: with 114 surahs, most people find one faster by typing its name than
 * by scrolling to where it sits in the Quran.
 */
export const SurahSelector: React.FC<SurahSelectorProps> = ({ surahNumber, onSurahChange, open, onOpenChange }) => {
  const surah = surahs[surahNumber - 1];
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className={selectLabelClass} id="surah-label">
        Surah
      </span>
      <span className="relative flex items-center">
        <button
          type="button"
          id="surah"
          aria-labelledby="surah-label surah"
          aria-haspopup="dialog"
          onClick={() => onOpenChange(true)}
          className={`${selectFieldClass} text-left`}
        >
          {surah.number}. {surah.name}
        </button>
        <ChevronDownIcon className={selectFieldChevronClass} />
      </span>
      <SurahPickerSheet
        open={open}
        onClose={() => onOpenChange(false)}
        surahNumber={surahNumber}
        onPick={(n) => {
          onOpenChange(false);
          if (n !== surahNumber) onSurahChange(n);
        }}
      />
    </div>
  );
};

export default SurahSelector;
