import ChevronDownIcon from "../icons/ChevronDownIcon";
import qaris, { type QariKey } from "./qari";
import { selectFieldChevronClass, selectFieldClass, selectLabelClass } from "./selectStyles";

interface QariSelectorProps {
  qariKey: QariKey;
  setQariKey: React.Dispatch<React.SetStateAction<QariKey>>;
}

/** The reciter. Labelled and boxed so it reads as a dropdown; one tap opens the system picker. */
export const QariSelector: React.FC<QariSelectorProps> = ({ qariKey, setQariKey }) => (
  <label className="flex min-w-0 flex-col gap-0.5" htmlFor="qari">
    <span className={selectLabelClass}>Reciter</span>
    <span className="relative flex items-center">
      <select
        className={selectFieldClass}
        name="qari"
        id="qari"
        value={qariKey}
        onChange={(e) => setQariKey(e.target.value as QariKey)}
      >
        {Object.keys(qaris).map((key) => (
          <option key={key} value={key}>
            {qaris[key as QariKey].name}
          </option>
        ))}
      </select>
      <ChevronDownIcon className={selectFieldChevronClass} />
    </span>
  </label>
);

export default QariSelector;
