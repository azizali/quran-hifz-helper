import { pinnedFirst } from "../ui/pins";

export type QariKey = string & { readonly brand: unique symbol };

export type Qari = {
  id: QariKey;
  name: string;
  /** The name the reciter is known by, beside Play: "Sudais", "Abdul Basit". */
  shortName: string;
  /** The same in Arabic. */
  arabicName: string;
  /** The reciter's folder on everyayah.com, one MP3 per ayah. */
  urlPath: string;
};

type Qaris = {
  [key: QariKey]: Qari;
};

const qari = (
  id: string,
  name: string,
  shortName: string,
  arabicName: string,
  urlPath: string
): [QariKey, Qari] => [
  id as QariKey,
  { id: id as QariKey, name, shortName, arabicName, urlPath },
];

/**
 * The most listened-to reciters, every one complete ayah by ayah on
 * everyayah.com. Ids are stable: a saved choice must survive reordering.
 */
const qaris: Qaris = Object.fromEntries([
  qari("mishary", "Mishary Alafasy", "Alafasy", "العفاسي", "Alafasy_128kbps"),
  qari("sudais", "Abdur-Rahman As-Sudais", "Sudais", "السديس", "Abdurrahmaan_As-Sudais_192kbps"),
  qari("abdulbasit", "Abdul Basit (Murattal)", "Abdul Basit", "عبد الباسط", "Abdul_Basit_Murattal_192kbps"),
  qari("ghamdi", "Saad Al-Ghamdi", "Ghamdi", "الغامدي", "Ghamadi_40kbps"),
  qari("muaiqly", "Maher Al-Muaiqly", "Muaiqly", "المعيقلي", "MaherAlMuaiqly128kbps"),
  qari("shuraim", "Saud Ash-Shuraim", "Shuraim", "الشريم", "Saood_ash-Shuraym_128kbps"),
  qari("husary", "Mahmoud Al-Husary", "Husary", "الحصري", "Husary_128kbps"),
  qari("minshawi", "Muhammad Al-Minshawi (Murattal)", "Minshawi", "المنشاوي", "Minshawy_Murattal_128kbps"),
  qari("hudhaify", "Ali Al-Hudhaify", "Hudhaify", "الحذيفي", "Hudhaify_128kbps"),
  qari("dossari", "Yasser Ad-Dossari", "Dossari", "الدوسري", "Yasser_Ad-Dussary_128kbps"),
  qari("shatri", "Abu Bakr Ash-Shatri", "Shatri", "الشاطري", "Abu_Bakr_Ash-Shaatree_128kbps"),
  qari("ajmi", "Ahmed Al-Ajmi", "Ajmi", "العجمي", "Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net"),
  qari("qatami", "Nasser Al-Qatami", "Qatami", "القطامي", "Nasser_Alqatami_128kbps"),
  qari("rifai", "Hani Ar-Rifai", "Rifai", "الرفاعي", "Hani_Rifai_192kbps"),
  qari("ayyub", "Muhammad Ayyub", "Ayyub", "محمد أيوب", "Muhammad_Ayyoub_128kbps"),
  qari("basfar", "Abdullah Basfar", "Basfar", "بصفر", "Abdullah_Basfar_192kbps"),
  qari("suwayd", "Ayman Suwayd", "Suwayd", "أيمن سويد", "Ayman_Sowaid_64kbps"),
]);

export const defaultQariKey = "mishary" as QariKey;

const byName = (a: Qari, b: Qari) => a.name.localeCompare(b.name, "en");

/**
 * The reciters in the order the picker shows them: the pinned ones first, then
 * the rest, each group by name. Pinned ids that no longer exist are ignored.
 */
export const sortQaris = (pinned: readonly QariKey[]): Qari[] => {
  return pinnedFirst(Object.values(qaris).sort(byName), (q) => pinned.includes(q.id));
};

export default qaris;
