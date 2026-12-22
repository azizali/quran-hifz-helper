import { useState } from "react";
import { surahs } from "../../_main/config";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import { selectFieldChevronClass, selectFieldClass, selectLabelClass } from "./selectStyles";
import SurahPickerSheet from "./SurahPickerSheet";

interface SurahSelectorProps {
  id: string;
  label: string;
  surahNumber: number;
  /** A different surah was picked. */
  onSurahChange: (surahNumber: number) => void;
}

/**
 * The surah field. It looks like the other dropdowns but opens a searchable
 * list: with 114 surahs, most people find one faster by typing its name than
 * by scrolling to where it sits in the Quran.
 */
export const SurahSelector: React.FC<SurahSelectorProps> = ({ id, label, surahNumber, onSurahChange }) => {
  const [open, setOpen] = useState(false);
  const surah = surahs[surahNumber - 1];
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className={selectLabelClass} id={`${id}-label`}>
        {label}
      </span>
      <span className="relative flex items-center">
        <button
          type="button"
          id={id}
          aria-labelledby={`${id}-label ${id}`}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          // pr-8 rather than pr-9: the name shares its row with From and To, so every pixel counts.
          className={`${selectFieldClass} !pr-8 text-left`}
        >
          {surah.number}. {surah.name}
        </button>
        <ChevronDownIcon className={selectFieldChevronClass} />
      </span>
      <SurahPickerSheet
        open={open}
        onClose={() => setOpen(false)}
        surahNumber={surahNumber}
        onPick={(n) => {
          setOpen(false);
          if (n !== surahNumber) onSurahChange(n);
        }}
      />
    </div>
  );
};

export default SurahSelector;
