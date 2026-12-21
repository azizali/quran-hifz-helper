import type { QuranScript } from "../quranText";

/**
 * How the ayat are laid out: one per row (the list, with translation), or as
 * the pages of a printed mushaf, line for line. Page data comes from
 * scripts/fetch-mushaf-pages.mjs and lives in public/quran-text/pages.
 */
export type MushafLayout = "madani15" | "indopak15" | "indopak16";
export type PageLayout = "list" | MushafLayout;

export const MUSHAF_LAYOUTS: { id: MushafLayout; label: string; hint: string; script: QuranScript }[] = [
  { id: "madani15", label: "Madinah mushaf, 15 lines", hint: "604 pages, Uthmani script", script: "uthmani" },
  { id: "indopak15", label: "IndoPak mushaf, 15 lines", hint: "610 pages, Nastaleeq script", script: "indopak" },
  { id: "indopak16", label: "IndoPak mushaf, 16 lines", hint: "548 pages, Nastaleeq script", script: "indopak" },
];

export const findMushafLayout = (layout: PageLayout) => MUSHAF_LAYOUTS.find((l) => l.id === layout) ?? null;

export const mushafPagesPath = (layout: MushafLayout, surahNumber: number) =>
  `quran-text/pages/${layout}/${surahNumber}.json`;

/** A line as stored: [line number, surah, ayah of its first word (0 banner, -1 basmala), words joined by "|"]. */
export type StoredLine = [line: number, surah: number, ayah: number, text: string];
export type StoredPage = { p: number; j: number; lines: StoredLine[] };

export type MushafWord = { text: string; isEnd: boolean };

/** The words of one ayah that sit on one line. */
export type MushafGroup = {
  surah: number;
  ayah: number;
  words: MushafWord[];
  /** Its first word is the first word of the ayah. */
  startsAyah: boolean;
  /**
   * Place in the ayah of its first word (0 = the first), end marks not counted.
   * Null where the pages open in the middle of an ayah, so its place isn't known.
   */
  firstWord: number | null;
};

export type MushafLine = {
  number: number;
  kind: "text" | "name" | "basmala";
  surah: number;
  groups: MushafGroup[];
  /**
   * May sit centred at its own width when it is short: a surah's last line, or
   * a line of the two opening pages. Every other line is stretched to the page's
   * width, as in print.
   */
  mayCentre: boolean;
};

export type MushafPage = { page: number; juz: number; lines: MushafLine[] };

/** The two opening pages hold a few short lines in a frame; a full page has 15 or 16. */
const OPENING_PAGE_LINES = 12;

/** Splits the stored lines into ayah groups, following each ayah across lines and pages. */
export function toMushafPages(stored: StoredPage[], ayahCounts: number[]): MushafPage[] {
  // Whether the next word of a surah begins an ayah. A surah is first met at its ayah 1.
  const atAyahStart = new Map<number, boolean>();
  // Where a surah's next word stands: its ayah, and its place in that ayah.
  const nextWord = new Map<number, { ayah: number; place: number | null }>();

  return stored.map(({ p, j, lines }) => ({
    page: p,
    juz: j,
    lines: lines.map(([number, surah, firstAyah, text]): MushafLine => {
      const tokens = text ? text.split("|") : [];
      if (firstAyah <= 0) {
        return {
          number,
          surah,
          kind: firstAyah === 0 ? "name" : "basmala",
          mayCentre: true,
          groups: tokens.length
            ? [{ surah, ayah: 0, startsAyah: false, firstWord: null, words: tokens.map((t) => ({ text: t, isEnd: false })) }]
            : [],
        };
      }

      const groups: MushafGroup[] = [];
      let ayah = firstAyah;
      let group: MushafGroup | null = null;
      for (const token of tokens) {
        const next = nextWord.get(surah);
        // A surah first met past its ayah 1 may begin part-way through that ayah.
        const place = next ? (next.ayah === ayah ? next.place : 0) : ayah === 1 ? 0 : null;
        if (!group) {
          group = { surah, ayah, words: [], startsAyah: atAyahStart.get(surah) ?? true, firstWord: place };
          groups.push(group);
        }
        const isEnd = token.startsWith("#");
        nextWord.set(
          surah,
          isEnd ? { ayah: ayah + 1, place: 0 } : { ayah, place: place === null ? null : place + 1 }
        );
        group.words.push({ text: isEnd ? token.slice(1) : token, isEnd });
        atAyahStart.set(surah, isEnd);
        if (isEnd) {
          ayah++;
          group = null;
        }
      }
      // `ayah` has moved past the last ayah only when the line ends the surah.
      const endsSurah = ayah > ayahCounts[surah - 1];
      return { number, surah, kind: "text", groups, mayCentre: endsSurah || lines.length < OPENING_PAGE_LINES };
    }),
  }));
}
