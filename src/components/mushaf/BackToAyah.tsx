import { surahs } from "../../_main/config";
import type { AyahRef } from "./mushafFlow";

/**
 * Floats over the foot of the pages once the reader has scrolled away from
 * what Play plays, and takes them back to it.
 */
const BackToAyah = ({ to, onBack }: { to: AyahRef; onBack: () => void }) => (
  <div className="mushaf-float" data-at="bottom">
    <button
      type="button"
      // The pages treat a tap inside them as one on an ayah.
      onClick={(e) => {
        e.stopPropagation();
        onBack();
      }}
      className="mushaf-back min-h-11 rounded-full px-4 text-sm font-semibold tabular-nums"
    >
      Back to {surahs[to.surah - 1].name} {to.ayah}
    </button>
  </div>
);

export default BackToAyah;
