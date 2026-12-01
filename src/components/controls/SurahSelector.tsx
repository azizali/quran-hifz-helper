import { surahs } from "../../_main/config";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import { selectFieldChevronClass, selectFieldClass, selectLabelClass } from "./selectStyles";

interface SurahSelectorProps {
  surahNumber: number;
  setSurahNumber: React.Dispatch<React.SetStateAction<number>>;
  setAyatRange: React.Dispatch<React.SetStateAction<[number, number]>>;
}

/**
 * Labelled, boxed dropdown. A new surah starts with all its ayat selected. The
 * ayat count is not in the option text: the range bar already shows it.
 */
export const SurahSelector: React.FC<SurahSelectorProps> = ({
  surahNumber,
  setSurahNumber,
  setAyatRange,
}) => (
  <label className="flex min-w-0 flex-1 flex-col gap-0.5" htmlFor="surah">
    <span className={selectLabelClass}>Surah</span>
    <span className="relative flex items-center">
      <select
        className={selectFieldClass}
        name="surah"
        id="surah"
        value={surahNumber}
        onChange={(e) => {
          const selectedSurahNumber = parseInt(e.target.value);
          setSurahNumber(selectedSurahNumber);
          setAyatRange([1, surahs[selectedSurahNumber - 1].numberOfAyats]);
        }}
      >
        {surahs.map(({ number, name }) => (
          <option key={number} value={number}>
            {number}. {name}
          </option>
        ))}
      </select>
      <ChevronDownIcon className={selectFieldChevronClass} />
    </span>
  </label>
);

export default SurahSelector;
