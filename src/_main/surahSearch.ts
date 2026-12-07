import { surahs } from "./config";
import type { SURAH } from "./types";

/**
 * Finding a surah by typing. People spell the same name many ways (Yaseen,
 * Ya-Sin, ya seen, yasin) and many surahs go by a second name (Al-Insan is
 * Ad-Dahr, Al-Masad is Lahab or Tabbat). So a search never compares raw text:
 *
 *  1. both sides are folded to one spelling (see `fold`),
 *  2. each surah is matched under its name, its other names, its Arabic name
 *     and its English meaning,
 *  3. a consonant-only form catches the vowels people disagree on (Yusuf,
 *     Yousaf; Baqarah, Baqra).
 */

/** Arabic names, surah 1 first. */
const ARABIC_NAMES =
  "الفاتحة,البقرة,آل عمران,النساء,المائدة,الأنعام,الأعراف,الأنفال,التوبة,يونس,هود,يوسف,الرعد,إبراهيم,الحجر,النحل,الإسراء,الكهف,مريم,طه,الأنبياء,الحج,المؤمنون,النور,الفرقان,الشعراء,النمل,القصص,العنكبوت,الروم,لقمان,السجدة,الأحزاب,سبأ,فاطر,يس,الصافات,ص,الزمر,غافر,فصلت,الشورى,الزخرف,الدخان,الجاثية,الأحقاف,محمد,الفتح,الحجرات,ق,الذاريات,الطور,النجم,القمر,الرحمن,الواقعة,الحديد,المجادلة,الحشر,الممتحنة,الصف,الجمعة,المنافقون,التغابن,الطلاق,التحريم,الملك,القلم,الحاقة,المعارج,نوح,الجن,المزمل,المدثر,القيامة,الإنسان,المرسلات,النبأ,النازعات,عبس,التكوير,الانفطار,المطففين,الانشقاق,البروج,الطارق,الأعلى,الغاشية,الفجر,البلد,الشمس,الليل,الضحى,الشرح,التين,العلق,القدر,البينة,الزلزلة,العاديات,القارعة,التكاثر,العصر,الهمزة,الفيل,قريش,الماعون,الكوثر,الكافرون,النصر,المسد,الإخلاص,الفلق,الناس".split(
    ","
  );

export const arabicName = (surahNumber: number) => ARABIC_NAMES[surahNumber - 1] ?? "";

/**
 * Other names a surah is known by, and spellings folding alone can't reach
 * (s for th, z for dh, the South Asian "Fateh" for Fath). `names` are real
 * second names, shown as "also called". `spellings` only help the search; one
 * written "Tauheed|At-Tawhid" is a spelling of that second name and shows it.
 */
type Alias = { names?: string[]; spellings?: string[] };

const ALIASES: Record<number, Alias> = {
  1: { names: ["Al-Hamd", "Umm al-Kitab", "Umm al-Quran", "As-Sab' al-Mathani"], spellings: ["Alhamdu|Al-Hamd", "Alhamdulillah|Al-Hamd"] },
  2: { spellings: ["Bakara", "Baqra"] },
  3: { names: ["Aal Imran"], spellings: ["Al Imran", "Aale Imran", "Imran", "Imraan"] },
  5: { names: ["Al-Uqud"], spellings: ["Maida", "Maidah"] },
  7: { spellings: ["Aaraf", "Araf"] },
  9: { names: ["Bara'ah"], spellings: ["Tauba", "Taubah", "Toba", "Baraat|Bara'ah"] },
  10: { spellings: ["Younus", "Yunoos"] },
  12: { spellings: ["Yousuf", "Yousaf", "Yusaf", "Yoosuf"] },
  14: { spellings: ["Ibraheem", "Ebrahim"] },
  17: { names: ["Bani Isra'il"], spellings: ["Bani Israel|Bani Isra'il", "Bani Israeel|Bani Isra'il", "Asra"] },
  18: { spellings: ["Kahaf", "Kehf"] },
  19: { spellings: ["Mariam", "Maryum", "Meryem"] },
  20: { spellings: ["Ta Ha", "Toha", "Tuaha"] },
  21: { spellings: ["Anbiya", "Ambiya", "Anbiyaa"] },
  23: { spellings: ["Mominoon", "Mominun", "Muminoon"] },
  24: { spellings: ["Noor"] },
  29: { spellings: ["Ankaboot"] },
  30: { spellings: ["Room", "Rome"] },
  32: { names: ["Alif Lam Mim Sajdah"], spellings: ["Sajda", "Sijdah", "Alif Laam Meem Sajda|Alif Lam Mim Sajdah"] },
  35: { names: ["Al-Mala'ikah"], spellings: ["Faatir", "Malaika|Al-Mala'ikah"] },
  36: { spellings: ["Yaseen", "Yasin", "Ya Seen", "Yasseen", "Yaasin"] },
  38: { spellings: ["Saad", "Suad", "Swad", "Sod"] },
  40: { names: ["Al-Mu'min"], spellings: ["Momin|Al-Mu'min", "Mumin|Al-Mu'min", "Ghafar", "Gafir"] },
  41: { names: ["Ha Mim Sajdah"], spellings: ["Hamim Sajda|Ha Mim Sajdah", "Haa Meem Sajdah|Ha Mim Sajdah", "Fusilat"] },
  42: { spellings: ["Shura", "Shoora"] },
  45: { spellings: ["Jasiya", "Jasiyah", "Jathiya"] },
  47: { names: ["Al-Qital"], spellings: ["Mohammad", "Mohammed", "Muhammed"] },
  48: { spellings: ["Fateh", "Fatah", "Fatha"] },
  50: { spellings: ["Qaaf", "Kaf"] },
  51: { spellings: ["Zariyat", "Zariat", "Dhariyat", "Dariyat"] },
  52: { spellings: ["Toor"] },
  55: { spellings: ["Rehman", "Rahmaan"] },
  56: { spellings: ["Waqia", "Waqiah", "Waqiya", "Waqeah"] },
  58: { spellings: ["Mujadilah", "Mujadalah", "Mujadala"] },
  61: { spellings: ["Saff", "Suff"] },
  62: { spellings: ["Juma", "Jummah", "Jumah", "Jumuah", "Friday"] },
  63: { spellings: ["Munafiqoon", "Munafiqeen"] },
  65: { spellings: ["Talaaq"] },
  66: { spellings: ["Tehreem", "Tahreem"] },
  67: { names: ["Tabarak"], spellings: ["Tabarakallazi|Tabarak", "Tabarak alladhi|Tabarak"] },
  68: { names: ["Nun"], spellings: ["Noon|Nun", "Nun wal Qalam|Nun"] },
  70: { names: ["Sa'ala Sa'il"], spellings: ["Maarij", "Mearaj"] },
  73: { spellings: ["Muzammil", "Muzzamil", "Muzamil"] },
  74: { spellings: ["Mudassir", "Muddassir", "Mudathir", "Muddathir"] },
  75: { spellings: ["Qiyamat", "Qayamat", "Qiyama"] },
  76: { names: ["Ad-Dahr", "Hal Ata"], spellings: ["Dahar|Ad-Dahr"] },
  78: { names: ["Amma", "Amma Yatasa'alun"] },
  81: { names: ["Kuwwirat"], spellings: ["Takweer"] },
  82: { names: ["Infatarat"], spellings: ["Infitaar"] },
  83: { names: ["At-Tatfif"], spellings: ["Mutaffifeen", "Mutafifin"] },
  84: { names: ["Inshaqqat"] },
  85: { spellings: ["Burooj"] },
  87: { names: ["Sabbih"], spellings: ["Aala", "Ala", "Sabbihisma"] },
  88: { names: ["Hal Ataka"], spellings: ["Ghashiya", "Gashiya"] },
  92: { spellings: ["Lail", "Layl", "Wal Lail"] },
  93: { spellings: ["Duha", "Dhuha", "Zuha", "Wad Duha", "Wadduha"] },
  94: { names: ["Al-Inshirah", "Alam Nashrah"], spellings: ["Inshira|Al-Inshirah", "Alam Nashra|Alam Nashrah"] },
  95: { spellings: ["Teen", "Wat Tin", "Watteen"] },
  96: { names: ["Iqra"], spellings: ["Iqra bismi|Iqra"] },
  97: { names: ["Inna Anzalna"], spellings: ["Qadar"] },
  98: { names: ["Lam Yakun"], spellings: ["Bayyina", "Bayinah", "Lam Yakunil|Lam Yakun"] },
  99: { names: ["Az-Zilzal"], spellings: ["Zalzala", "Iza Zulzilat", "Idha Zulzilat"] },
  100: { spellings: ["Aadiyat", "Adiyat", "Wal Adiyat"] },
  101: { spellings: ["Qaria", "Qariah", "Qariyah"] },
  102: { names: ["Alhakum"], spellings: ["Takasur", "Alhakumut Takasur|Alhakum"] },
  103: { spellings: ["Wal Asr", "Asar"] },
  104: { spellings: ["Humaza", "Wailul"] },
  105: { names: ["Alam Tara"], spellings: ["Feel"] },
  106: { names: ["Li-Ilaf"], spellings: ["Quraish", "Quresh", "Qureysh", "Li Ilafi Quraish"] },
  107: { names: ["Ara'ayta", "Ad-Din"], spellings: ["Maun", "Maoon", "Araaytallazi|Ara'ayta"] },
  108: { spellings: ["Kausar", "Kauthar", "Kosar", "Kawsar", "Inna Atayna"] },
  109: { spellings: ["Kafiroon", "Kafirun", "Qul Ya Ayyuhal Kafirun"] },
  110: { names: ["Al-Fath", "Fateh", "Idha Ja'a"], spellings: ["Nasar", "Iza Jaa|Idha Ja'a", "Iza Ja a Nasrullah|Idha Ja'a"] },
  111: { names: ["Lahab", "Tabbat"], spellings: ["Abu Lahab|Lahab", "Tabbat Yada|Tabbat"] },
  112: { names: ["Qul Huwa Allahu Ahad", "At-Tawhid"], spellings: ["Qul Hu Allah|Qul Huwa Allahu Ahad", "Qul Huwallah|Qul Huwa Allahu Ahad", "Akhlas", "Tauheed|At-Tawhid", "Samad"] },
  113: { names: ["Qul A'udhu bi-Rabbil-Falaq"], spellings: ["Falak", "Qul Auzu bi Rabbil Falaq|Qul A'udhu bi-Rabbil-Falaq"] },
  114: { names: ["Qul A'udhu bi-Rabbin-Nas"], spellings: ["Qul Auzu bi Rabbin Nas|Qul A'udhu bi-Rabbin-Nas"] },
};

/** The first other name of a surah, when it has one: "Ad-Dahr" for Al-Insan. */
export const otherNames = (surahNumber: number): string[] => ALIASES[surahNumber]?.names ?? [];

const ARABIC_MARKS = /[ً-ٰٟـ]/g;

/**
 * One spelling for the many ways a name is written in Latin letters:
 * no case, accents, spaces or punctuation; long vowels as short ones
 * (ee → i, oo → u, aa → a); e and o as a and u (Rehman, Momin); q as k;
 * doubled letters as one. Arabic text loses its marks and hamza forms.
 */
export const fold = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(ARABIC_MARKS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^a-z0-9ء-ي]/g, "")
    .replace(/ph/g, "f")
    .replace(/q/g, "k")
    .replace(/ck/g, "k")
    .replace(/ee|ea|ie/g, "i")
    .replace(/oo|ou/g, "u")
    .replace(/ai|ei|ey/g, "ay")
    .replace(/au/g, "aw")
    .replace(/e/g, "a")
    .replace(/o/g, "u")
    .replace(/(.)\1+/g, "$1");

/** The consonants of a folded name: vowels are where spellings disagree most. */
const skeleton = (folded: string) => folded.replace(/[aiuyw]/g, "").replace(/h$/, "");

const TITLE = /^(surah?|surat|soorah?|sorah?|suratul?)\s+/i;
/** "Al-", "An-", "Ash-"…: the article, written as it sounds before each letter. */
const ARTICLE = /^(?:a[lnrstdz]|ash|adh|ath)[-\s]+/i;
const ARABIC_ARTICLE = /^ال/;

/** One name of a surah, folded every way it may be typed. */
type Forms = {
  /** As written, without the article, and with a plain "al". */
  whole: string[];
  /** Its separate words ("ya", "sin"), so the second word can be typed first. */
  words: string[];
};

type Entry = {
  surah: SURAH;
  name: Forms;
  /** Each other name or spelling, beside the text to show for it. */
  aliases: (Forms & { label?: string })[];
  arabic: string[];
  /** Words of the English meaning, folded. */
  meaning: string[];
};

const nameForms = (name: string): Forms => {
  const bare = name.replace(ARTICLE, "");
  return {
    whole: [...new Set([fold(name), fold(bare), fold(`al${bare}`)])],
    words: bare
      .split(/[\s-]+/)
      .map(fold)
      .filter((w) => w.length > 1),
  };
};

const INDEX: Entry[] = surahs.map((surah) => {
  const alias = ALIASES[surah.number] ?? {};
  const arabic = fold(arabicName(surah.number));
  return {
    surah,
    name: nameForms(surah.name),
    aliases: [
      ...(alias.names ?? []).map((n) => ({ ...nameForms(n), label: n })),
      ...(alias.spellings ?? []).map((n) => {
        const [spelling, label] = n.split("|");
        return { ...nameForms(spelling), label };
      }),
    ],
    arabic: [arabic, arabic.replace(ARABIC_ARTICLE, "")],
    meaning: surah.nameEnglish
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 2 && w !== "the")
      .map(fold),
  };
});

export type SurahMatch = {
  surah: SURAH;
  /** The other name the search matched on, to show beside the surah's own. */
  matchedName?: string;
};

const starts = (forms: string[], q: string) => forms.some((f) => f.startsWith(q));

/** How well a query fits one name: 0 the whole name, 1 its start, 2 the start of a later word, 3 inside it. */
const fit = (forms: Forms, q: string): number => {
  if (forms.whole.includes(q)) return 0;
  if (starts(forms.whole, q)) return 1;
  if (starts(forms.words, q)) return 2;
  if (q.length >= 4 && forms.whole.some((f) => f.includes(q))) return 3;
  return Infinity;
};

/** Same consonants from the same first letter: "ysf" for Yusuf, Yousaf, Yoosuf. */
const sameBones = (forms: Forms, q: string, bones: string) =>
  forms.whole.some((f) => f[0] === q[0] && skeleton(f).startsWith(bones));

/**
 * Surahs matching what was typed, best first. An empty query gives all 114 in
 * order. A number finds that surah, then the ones starting with its digits.
 */
export function searchSurahs(query: string): SurahMatch[] {
  const typed = query.trim().replace(TITLE, "");
  if (!typed) return surahs.map((surah) => ({ surah }));

  const asNumber = /^\d+$/.test(typed) ? typed.replace(/^0+/, "") : null;
  if (asNumber !== null) {
    return surahs
      .filter((s) => String(s.number).startsWith(asNumber))
      .sort((a, b) => Number(String(b.number) === asNumber) - Number(String(a.number) === asNumber))
      .map((surah) => ({ surah }));
  }

  // "al kahf" and "kahf" are the same question.
  const q = fold(typed);
  const bare = fold(typed.replace(ARTICLE, "").replace(ARABIC_ARTICLE, ""));
  const queries = [...new Set([q, bare])].filter(Boolean);
  if (queries.length === 0) return [];
  const boneQuery = bare || q;
  const bones = skeleton(boneQuery);

  const ranked: { match: SurahMatch; rank: number }[] = [];
  for (const entry of INDEX) {
    let rank = Infinity;
    let matchedName: string | undefined;
    const consider = (r: number, label?: string) => {
      if (r < rank) {
        rank = r;
        matchedName = label;
      }
    };

    // A surah's own name comes first, then its other names, then mere spellings
    // (which say nothing worth showing), each by how well the query fits.
    for (const query of queries) {
      consider(fit(entry.name, query));
      if (entry.arabic.some((a) => a.startsWith(query))) consider(1);
      for (const alias of entry.aliases) consider(fit(alias, query) + 0.2, alias.label);
      if (query.length >= 3 && entry.meaning.some((word) => word.startsWith(query))) consider(2.5);
    }
    // Consonants only, for vowels spelled another way. Needs three to mean anything.
    if (rank === Infinity && bones.length >= 3) {
      if (sameBones(entry.name, boneQuery, bones)) consider(5);
      else {
        const alias = entry.aliases.find((a) => sameBones(a, boneQuery, bones));
        if (alias) consider(6, alias.label);
      }
    }
    if (rank < Infinity) ranked.push({ match: { surah: entry.surah, matchedName }, rank });
  }

  return ranked.sort((a, b) => a.rank - b.rank || a.match.surah.number - b.match.surah.number).map((r) => r.match);
}
