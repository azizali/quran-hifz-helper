/**
 * The Quran text styles the reader can choose, and the tajweed colour rules.
 * Text files live in public/quran-text (see scripts/fetch-quran-text.mjs).
 */
import translations from "./translations.json";

export type QuranScript = "uthmani" | "indopak" | "naskh";

/** A run of tajweed text: plain, or [rule, letters] to colour. */
export type TajweedSegment = string | [rule: string, text: string];
/** One ayah: plain text, or tajweed runs when colours are on. */
export type AyahText = string | TajweedSegment[];

export type TextVariant = QuranScript | "tajweed";

export const QURAN_SCRIPTS: { id: QuranScript; label: string; hint: string; sample: string }[] = [
  {
    id: "uthmani",
    label: "Uthmani",
    hint: "Madani mushaf, King Fahd Complex font",
    sample: "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ",
  },
  {
    id: "indopak",
    label: "IndoPak",
    hint: "South Asian mushaf, Nastaleeq font",
    sample: "بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ",
  },
  {
    id: "naskh",
    label: "Naskh",
    hint: "Plain Naskh, Amiri font",
    sample: "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ",
  },
];

/** Tajweed colours follow the Uthmani text, so they need that script. */
export const textVariantFor = (script: QuranScript, tajweed: boolean): TextVariant =>
  script === "uthmani" && tajweed ? "tajweed" : script;

/** The file for one surah. Naskh keeps its original location. */
export const textPath = (variant: TextVariant, surahNumber: number) =>
  variant === "naskh" ? `quran-text/${surahNumber}.json` : `quran-text/${variant}/${surahNumber}.json`;

export type Translation = {
  /** Quran.com translation resource id; also the folder in public/quran-text/translations. */
  id: number;
  language: string;
  /** BCP 47 tag, so the browser picks the right font and line breaking. */
  lang: string;
  dir: "ltr" | "rtl";
  name: string;
};

/** Translations bundled with the app (see scripts/fetch-translations.mjs), grouped by language. */
export const TRANSLATIONS = translations as Translation[];

export const findTranslation = (id: number | null) => TRANSLATIONS.find((t) => t.id === id) ?? null;

/**
 * The translation shown until the reader chooses one: in the device's language
 * when one is bundled, otherwise English. Arabic readers start with Arabic only.
 */
export const defaultTranslationId = (): number | null => {
  const lang = (typeof navigator !== "undefined" ? navigator.language : "en").slice(0, 2).toLowerCase();
  if (lang === "ar") return null;
  return (TRANSLATIONS.find((t) => t.lang === lang) ?? TRANSLATIONS[0])?.id ?? null;
};

export const translationPath = (id: number, surahNumber: number) => `quran-text/translations/${id}/${surahNumber}.json`;

/** Legend for the colours in global.css (.tj-<rule>), in the order a reader learns them. */
export const TAJWEED_LEGEND: { label: string; rules: string[] }[] = [
  { label: "Ghunnah", rules: ["ghunnah"] },
  { label: "Ikhfa", rules: ["ikhafa", "ikhafa_shafawi"] },
  { label: "Idgham with ghunnah", rules: ["idgham_ghunnah", "idgham_shafawi"] },
  { label: "Idgham without ghunnah", rules: ["idgham_wo_ghunnah"] },
  { label: "Iqlab", rules: ["iqlab"] },
  { label: "Qalqalah", rules: ["qalaqah"] },
  { label: "Madd, 2 counts", rules: ["madda_normal"] },
  { label: "Madd, 2, 4 or 6", rules: ["madda_permissible"] },
  { label: "Madd, 4 or 5", rules: ["madda_obligatory"] },
  { label: "Madd, 6 counts", rules: ["madda_necessary"] },
  { label: "Not pronounced", rules: ["ham_wasl", "laam_shamsiyah", "slnt"] },
];
