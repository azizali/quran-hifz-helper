import type { MarkedPlace } from "../memorize/memorizeTaps";
import type { PageView } from "./MushafPage";
import type { MushafPage } from "./mushafLayouts";
import { ayahKey } from "./mushafView";

/** The ayat printed on a page, as [surah, ayah]; ayah 0 is a surah's banner and basmala. */
const ayatOfPage = new WeakMap<MushafPage, [surah: number, ayah: number][]>();
const ayatOn = (page: MushafPage) => {
  let ayat = ayatOfPage.get(page);
  if (!ayat) {
    const keys = page.lines.flatMap((line) =>
      line.kind === "text" ? line.groups.map((group) => ayahKey(line.surah, group.ayah)) : [ayahKey(line.surah, 0)]
    );
    ayat = [...new Set(keys)].map((key) => key.split(":").map(Number) as [number, number]);
    ayatOfPage.set(page, ayat);
  }
  return ayat;
};

/** Whether a page looks the same under both views, so a tap redraws the pages it changes and not a whole surah. */
export const looksSame = (page: MushafPage, a: PageView, b: PageView) => {
  if (a === b) return true;
  if (a.script !== b.script || a.memorize?.tool !== b.memorize?.tool) return false;
  const ayat = ayatOn(page);
  const isOn = (place: MarkedPlace | null | undefined) =>
    Boolean(place && ayat.some(([surah, ayah]) => surah === place.surah && ayah === place.ayah));
  const [openA, openB] = [a.memorize?.marking, b.memorize?.marking];
  if (openA !== openB && (isOn(openA) || isOn(openB))) return false;
  return ayat.every(
    ([surah, ayah]) =>
      a.stateOf(surah, ayah) === b.stateOf(surah, ayah) &&
      a.trackUrlOf(surah, ayah) === b.trackUrlOf(surah, ayah) &&
      // A banner stands for its surah's first ayah.
      a.passageStartAt?.(surah, ayah || 1) === b.passageStartAt?.(surah, ayah || 1) &&
      a.markLabel?.(ayah, surah) === b.markLabel?.(ayah, surah) &&
      a.memorize?.statusOf(surah, ayah) === b.memorize?.statusOf(surah, ayah) &&
      a.memorize?.mistakesOf(surah, ayah) === b.memorize?.mistakesOf(surah, ayah)
  );
};
