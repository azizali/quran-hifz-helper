export type QariKey = string & { readonly brand: unique symbol };

export type Qari = {
  id: QariKey;
  name: string;
  /** The name the reciter is known by, beside Play: "Sudais", "Abdul Basit". */
  shortName: string;
  /** The reciter's folder on everyayah.com, one MP3 per ayah. */
  urlPath: string;
};

type Qaris = {
  [key: QariKey]: Qari;
};

const qari = (id: string, name: string, shortName: string, urlPath: string): [QariKey, Qari] => [
  id as QariKey,
  { id: id as QariKey, name, shortName, urlPath },
];

/**
 * The most listened-to reciters, every one complete ayah by ayah on
 * everyayah.com. Ids are stable: a saved choice must survive reordering.
 */
const qaris: Qaris = Object.fromEntries([
  qari("mishary", "Mishary Alafasy", "Alafasy", "Alafasy_128kbps"),
  qari("sudais", "Abdur-Rahman As-Sudais", "Sudais", "Abdurrahmaan_As-Sudais_192kbps"),
  qari("abdulbasit", "Abdul Basit (Murattal)", "Abdul Basit", "Abdul_Basit_Murattal_192kbps"),
  qari("ghamdi", "Saad Al-Ghamdi", "Ghamdi", "Ghamadi_40kbps"),
  qari("muaiqly", "Maher Al-Muaiqly", "Muaiqly", "MaherAlMuaiqly128kbps"),
  qari("shuraim", "Saud Ash-Shuraim", "Shuraim", "Saood_ash-Shuraym_128kbps"),
  qari("husary", "Mahmoud Al-Husary", "Husary", "Husary_128kbps"),
  qari("minshawi", "Muhammad Al-Minshawi (Murattal)", "Minshawi", "Minshawy_Murattal_128kbps"),
  qari("hudhaify", "Ali Al-Hudhaify", "Hudhaify", "Hudhaify_128kbps"),
  qari("dossari", "Yasser Ad-Dossari", "Dossari", "Yasser_Ad-Dussary_128kbps"),
  qari("shatri", "Abu Bakr Ash-Shatri", "Shatri", "Abu_Bakr_Ash-Shaatree_128kbps"),
  qari("ajmi", "Ahmed Al-Ajmi", "Ajmi", "Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net"),
  qari("qatami", "Nasser Al-Qatami", "Qatami", "Nasser_Alqatami_128kbps"),
  qari("rifai", "Hani Ar-Rifai", "Rifai", "Hani_Rifai_192kbps"),
  qari("ayyub", "Muhammad Ayyub", "Ayyub", "Muhammad_Ayyoub_128kbps"),
  qari("basfar", "Abdullah Basfar", "Basfar", "Abdullah_Basfar_192kbps"),
  qari("suwayd", "Ayman Suwayd", "Suwayd", "Ayman_Sowaid_64kbps"),
]);

export const defaultQariKey = "mishary" as QariKey;

const byName = (a: Qari, b: Qari) => a.name.localeCompare(b.name, "en");

/**
 * The reciters in the order the picker shows them: the pinned ones first, then
 * the rest, each group by name. Pinned ids that no longer exist are ignored.
 */
export const sortQaris = (pinned: readonly QariKey[]): Qari[] => {
  const pinnedIds = new Set(pinned);
  const all = Object.values(qaris).sort(byName);
  return [...all.filter((q) => pinnedIds.has(q.id)), ...all.filter((q) => !pinnedIds.has(q.id))];
};

/** Pins the reciter, or unpins one that is pinned. */
export const togglePinned = (pinned: readonly QariKey[], id: QariKey): QariKey[] =>
  pinned.includes(id) ? pinned.filter((key) => key !== id) : [...pinned, id];

export default qaris;
