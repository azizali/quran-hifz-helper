import { describe, expect, it } from "vitest";
import { surahs } from "../../_main/config";
import { mushafPagesPath, toMushafPages, type StoredPage } from "../mushaf/mushafLayouts";
import { textPath, type AyahText, type TextVariant } from "../quranText";
import { splitWord, wordsOfAyah } from "./letters";

const letters = (word: string) => splitWord(word).filter((p) => p.isLetter).map((p) => p.text);
const harakat = (word: string) => splitWord(word).filter((p) => p.isLetter).map((p) => p.harakat);

describe("splitWord", () => {
  it("keeps each letter with its harakat", () => {
    expect(letters("قُلُوبِهِمۡ")).toEqual(["قُ", "لُ", "و", "بِ", "هِ", "مۡ"]);
    expect(harakat("قُلُوبِهِمۡ")).toEqual(["ُ", "ُ", "", "ِ", "ِ", "ۡ"]);
  });

  it("loses no character, whatever the script", () => {
    for (const word of ["غِشَـٰوَةٌ", "رَیْبَ ۛۖۚ", "۞ وَإِذِ", "يُخَٰدِعُونَ", "اَنْۢبَآىِٕكُمْ"]) {
      expect(splitWord(word).map((p) => p.text).join("")).toBe(word);
    }
  });

  it("counts a hamza on a tatweel as a letter, and a tatweel that only stretches as none", () => {
    expect(letters("وَبِٱلْـَٔاخِرَةِ")).toHaveLength(9);
    expect(splitWord("ـَٔ")[0]).toMatchObject({ bare: "ـٔ", harakat: "َ" });
    expect(letters("غِشَـٰوَةٌ")).toEqual(["غِ", "شَـٰ", "وَ", "ةٌ"]);
  });

  it("takes the madda of an alif, a small waw and a stop sign as no letter of their own", () => {
    expect(splitWord("آ").at(-1)).toMatchObject({ text: "آ", harakat: "" });
    expect(letters("لَهُۥ")).toEqual(["لَ", "هُۥ"]);
    expect(splitWord("رَیْبَ ۛۖۚ").filter((p) => !p.isLetter).map((p) => p.text)).toEqual([" ۛۖۚ"]);
    expect(splitWord("۞ وَإِذِ").filter((p) => p.isLetter)).toHaveLength(3);
  });
});

describe("wordsOfAyah", () => {
  const texts = (ayah: AyahText) => wordsOfAyah(ayah).map((w) => w.text);

  it("joins a stop sign, ۞ and an end mark to the word beside them", () => {
    expect(texts("ذَٰلِكَ ٱلْكِتَـٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى")).toEqual(["ذَٰلِكَ", "ٱلْكِتَـٰبُ", "لَا", "رَيْبَ ۛ", "فِيهِ ۛ", "هُدًى"]);
    expect(texts("۞ وَإِذِ ٱسۡتَسۡقَىٰ")).toEqual(["۞ وَإِذِ", "ٱسۡتَسۡقَىٰ"]);
    expect(texts("الْعٰلَمِیْنَ ۟ۙ\uf500")).toHaveLength(1);
  });

  it("puts tajweed runs back into words, keeping their rules", () => {
    expect(wordsOfAyah([["madda_normal", "ذَٰ"], "لِكَ ", ["ham_wasl", "ٱ"], "لْكِتَـٰبُ"])).toEqual([
      { text: "ذَٰلِكَ", runs: [["madda_normal", "ذَٰ"], "لِكَ"] },
      { text: "ٱلْكِتَـٰبُ", runs: [["ham_wasl", "ٱ"], "لْكِتَـٰبُ"] },
    ]);
  });
});

/**
 * A mistake is kept by its word's place in the ayah, so every text of the app
 * must count an ayah's words alike. These ayat are the known exceptions: a word
 * written joined in one script and apart in another, and in the page data an end
 * mark stored as a word (2:181) and an ayah filed under the surah before (IndoPak 15:1).
 */
const EXCEPTIONS = new Set(
  "2:72 2:181 2:182 8:6 13:37 15:1 15:7 18:19 27:20 36:22 37:130 37:164 41:47 72:16 73:20".split(" ")
);

describe("word places across the scripts", () => {
  const files = import.meta.glob<string>(
    ["../../../public/quran-text/*.json", "../../../public/quran-text/{uthmani,indopak,tajweed}/*.json", "../../../public/quran-text/pages/**/*.json"],
    { query: "?raw", import: "default" }
  );
  const read = async <T,>(path: string) => JSON.parse(await files[`../../../public/${path}`]()) as T;
  const ayahCounts = surahs.map((s) => s.numberOfAyats);

  const pageCounts = async (layout: "madani15" | "indopak15" | "indopak16", surah: number) => {
    const counts = new Array<number>(ayahCounts[surah - 1]).fill(0);
    for (const page of toMushafPages(await read<StoredPage[]>(mushafPagesPath(layout, surah)), ayahCounts))
      for (const line of page.lines)
        if (line.surah === surah && line.kind === "text")
          for (const group of line.groups) {
            const words = group.words.filter((w) => !w.isEnd).length;
            if (words > 0 && group.firstWord !== null && group.ayah <= counts.length)
              expect(group.firstWord).toBe(counts[group.ayah - 1]);
            counts[group.ayah - 1] += words;
          }
    return counts;
  };

  it("are the same in every text", async () => {
    const differing = new Set<string>();
    for (const { number } of surahs) {
      const madani = await pageCounts("madani15", number);
      const others = await Promise.all([
        ...(["naskh", "uthmani", "indopak", "tajweed"] satisfies TextVariant[]).map(async (variant) =>
          (await read<AyahText[]>(textPath(variant, number))).map((ayah) => wordsOfAyah(ayah).length)
        ),
        pageCounts("indopak15", number),
        pageCounts("indopak16", number),
      ]);
      for (const counts of others)
        madani.forEach((count, i) => {
          if (counts[i] !== count) differing.add(`${number}:${i + 1}`);
        });
    }
    expect([...differing].filter((ayah) => !EXCEPTIONS.has(ayah))).toEqual([]);
  });
});
