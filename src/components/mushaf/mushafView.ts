import type { MushafPage } from "./mushafLayouts";

export const ayahKey = (surah: number, ayah: number) => `${surah}:${ayah}`;

/** Whether the playing ayah is printed on this page. */
export const pageHasAyah = (page: MushafPage, surah: number, ayah: number) =>
  page.lines.some((l) => l.surah === surah && l.kind === "text" && l.groups.some((g) => g.ayah === ayah));

/** A word as these pages print it, by its place in its ayah. */
export const findWord = (pages: MushafPage[], surah: number, ayah: number, place: number): string | undefined => {
  for (const page of pages)
    for (const line of page.lines) {
      if (line.surah !== surah || line.kind !== "text") continue;
      for (const { ayah: n, firstWord, words } of line.groups) {
        const word = n === ayah && firstWord !== null ? words[place - firstWord] : undefined;
        if (word && !word.isEnd) return word.text;
      }
    }
};

/** The ayah a tap or key press landed on, or null. */
export const ayahAt = (target: EventTarget): { surah: number; ayah: number; el: HTMLElement } | null => {
  const el = (target as HTMLElement).closest<HTMLElement>("[data-ayah]");
  if (!el) return null;
  return { surah: Number(el.dataset.surah), ayah: Number(el.dataset.ayah), el };
};
