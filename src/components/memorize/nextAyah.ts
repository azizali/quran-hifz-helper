import { surahs } from "../../_main/config";
import type { PlaylistItem } from "../playlists/playlists";
import type { AyahPlace } from "./shownAyat";

/** The ayah after this one in the mushaf, running on into the next surah. Null after the last. */
export const nextInMushaf = ({ surah, ayah }: AyahPlace): AyahPlace | null => {
  if (ayah < surahs[surah - 1].numberOfAyats) return { surah, ayah: ayah + 1 };
  return surah < surahs.length ? { surah: surah + 1, ayah: 1 } : null;
};

/** The ayah after this one in a playlist, running on into the next passage. Null after the last. */
export const nextInPlaylist = ({ ayah, passage }: AyahPlace, items: PlaylistItem[]): AyahPlace | null => {
  if (passage === undefined || !items[passage]) return null;
  const { surahNumber, ayatRange } = items[passage];
  if (ayah < ayatRange[1]) return { surah: surahNumber, ayah: ayah + 1, passage };
  const after = items[passage + 1];
  return after ? { surah: after.surahNumber, ayah: after.ayatRange[0], passage: passage + 1 } : null;
};
