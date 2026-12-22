import { surahs } from "../../_main/config";
import type { FocusedAyah } from "./memorizeTaps";

/** The ayah after this one in the mushaf, running on into the next surah. Null after the last. */
export const nextInMushaf = ({ surah, ayah }: FocusedAyah): FocusedAyah | null => {
  if (ayah < surahs[surah - 1].numberOfAyats) return { surah, ayah: ayah + 1, revealKey: `${surah}:${ayah + 1}` };
  return surah < surahs.length ? { surah: surah + 1, ayah: 1, revealKey: `${surah + 1}:1` } : null;
};

type Passage = { surahNumber: number; ayatRange: [number, number] };

/** The ayah after this one in a playlist, running on into the next passage. Null after the last. */
export const nextInPlaylist = ({ ayah, revealKey }: FocusedAyah, items: Passage[]): FocusedAyah | null => {
  const item = Number(revealKey.split(":")[0]);
  const here = items[item];
  if (!here) return null;
  if (ayah < here.ayatRange[1]) return { surah: here.surahNumber, ayah: ayah + 1, revealKey: `${item}:${ayah + 1}` };
  const after = items[item + 1];
  if (!after) return null;
  return { surah: after.surahNumber, ayah: after.ayatRange[0], revealKey: `${item + 1}:${after.ayatRange[0]}` };
};
