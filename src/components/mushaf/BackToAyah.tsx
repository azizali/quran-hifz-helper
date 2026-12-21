import { surahs } from "../../_main/config";
import { ArrowDownIcon, ArrowUpIcon } from "../icons/ControlIcons";
import type { AyahRef } from "./mushafFlow";

/**
 * Floats over the foot of the pages once the reader has scrolled away from
 * what Play plays, and takes them back to it. Filled like Play, with an arrow
 * the way it goes, so it reads as a button to press and not a passing notice.
 */
const BackToAyah = ({ to, isAbove, onBack }: { to: AyahRef; isAbove: boolean; onBack: () => void }) => {
  const Arrow = isAbove ? ArrowUpIcon : ArrowDownIcon;
  return (
    <div className="mushaf-float" data-at="bottom">
      <button
        type="button"
        data-way={isAbove ? "up" : "down"}
        // The pages treat a tap inside them as one on an ayah.
        onClick={(e) => {
          e.stopPropagation();
          onBack();
        }}
        className="mushaf-back inline-flex min-h-11 items-center gap-2 rounded-full bg-primary pr-5 pl-4 text-[15px] font-semibold text-on-primary tabular-nums hover:bg-indigo-700"
      >
        <Arrow width={18} height={18} className="shrink-0" />
        Back to {surahs[to.surah - 1].name} {to.ayah}
      </button>
    </div>
  );
};

export default BackToAyah;
