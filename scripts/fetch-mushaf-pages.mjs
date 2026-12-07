#!/usr/bin/env node
/**
 * Downloads the page layouts of printed mushafs, so the app can show the ayat
 * line for line as they are printed: which words are on which line of which
 * page. From the Quran.com API (api.qurancdn.com/api/qdc), which records a
 * page and line for every word of each mushaf.
 *
 *   madani15   Madinah mushaf, 15 lines, 604 pages (KFGQPC Uthmanic Hafs text)
 *   indopak15  South Asian mushaf, 15 lines, 610 pages (IndoPak Nastaleeq text)
 *   indopak16  South Asian mushaf, 16 lines, 548 pages (IndoPak Nastaleeq text)
 *
 * Output: public/quran-text/pages/<layout>/<surah>.json, one file per surah
 * holding every page the surah is printed on, whole (a page shared with the
 * surah before or after carries their lines too, as in print):
 *
 *   [{ p: page, j: juz, lines: [[line, surah, ayah, text], ...] }, ...]
 *
 *   ayah > 0   a line of text. `text` is its words joined by "|"; a word that
 *              starts with "#" is the end-of-ayah mark. `ayah` is the ayah the
 *              line's first word belongs to; it goes up by one after each mark.
 *   ayah = 0   the surah's name banner (no text).
 *   ayah = -1  the basmala line above a surah (text as above, no mark).
 *
 * Usage: node scripts/fetch-mushaf-pages.mjs [--cache <dir>] [layout ...]
 * The cache holds the raw API pages, so a second run needs no network.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "quran-text", "pages");
const api = "https://api.qurancdn.com/api/qdc/verses/by_page";

// Where each of the 30 parts starts, as [surah, ayah]. Mirrors src/_main/juz.ts.
const MADANI_JUZ = [[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],[9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],[29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];
const INDOPAK_JUZ = [[1,1],[2,142],[2,253],[3,92],[4,24],[4,148],[5,83],[6,111],[7,88],[8,41],[9,94],[11,6],[12,53],[15,2],[17,1],[18,75],[21,1],[23,1],[25,21],[27,60],[29,45],[33,31],[36,22],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];

const LAYOUTS = {
  madani15: { mushaf: 5, pages: 604, juz: MADANI_JUZ },
  indopak15: { mushaf: 6, pages: 610, juz: INDOPAK_JUZ },
  indopak16: { mushaf: 7, pages: 548, juz: INDOPAK_JUZ },
};

const args = process.argv.slice(2);
const cacheFlag = args.indexOf("--cache");
const cacheDir = cacheFlag >= 0 ? args.splice(cacheFlag, 2)[1] : join(tmpdir(), "mushaf-pages-cache");
const wanted = args.length ? args : Object.keys(LAYOUTS);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // retried below
    }
    await sleep(800 * (attempt + 1));
  }
  throw new Error(`Failed: ${url}`);
}

/** One page as [{ k: "2:5", w: [[type, line, , , , text, page], ...] }], cached on disk. */
async function rawPage(mushaf, page) {
  const file = join(cacheDir, String(mushaf), `${page}.json`);
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    // not cached yet
  }
  const json = await getJson(`${api}/${page}?words=true&mushaf=${mushaf}&word_fields=line_number,page_number&per_page=all`);
  const verses = json.verses.map((v) => ({
    k: v.verse_key,
    w: v.words.map((w) => [w.char_type_name, w.line_number, null, null, null, w.text, w.page_number]),
  }));
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(verses));
  return verses;
}

const juzOf = (starts, surah, ayah) => {
  let juz = 1;
  starts.forEach(([s, a], i) => {
    if (surah > s || (surah === s && ayah >= a)) juz = i + 1;
  });
  return juz;
};

async function build(name) {
  const { mushaf, pages: pageCount, juz } = LAYOUTS[name];

  const raw = new Array(pageCount);
  const queue = Array.from({ length: pageCount }, (_, i) => i + 1);
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let page = queue.shift(); page; page = queue.shift()) raw[page - 1] = await rawPage(mushaf, page);
    })
  );

  // pages[p] = Map(line → [line, surah, ayah, words[]]), from the words on that page only
  // (a verse that runs over a page is returned with both pages).
  const pages = raw.map(() => new Map());
  const firstWord = new Map(); // surah → { page, line }
  let lineCount = 0;
  raw.forEach((verses, index) => {
    const page = index + 1;
    for (const verse of verses) {
      const [surah, ayah] = verse.k.split(":").map(Number);
      for (const [type, line, , , , text, wordPage] of verse.w) {
        if (wordPage !== page) continue;
        if (/[|#]/.test(text)) throw new Error(`Separator inside a word: ${verse.k}`);
        if (!pages[index].has(line)) pages[index].set(line, [line, surah, ayah, []]);
        pages[index].get(line)[3].push(type === "end" ? `#${text}` : text);
        if (!firstWord.has(surah)) firstWord.set(surah, { page, line });
        lineCount = Math.max(lineCount, line);
      }
    }
  });

  // The basmala in this mushaf's own spelling: the first ayah of Al-Fatihah without its mark.
  const basmala = raw[0][0].w.filter(([type]) => type !== "end").map((w) => w[5]);

  // A surah's banner and basmala take the free lines just above its first line,
  // or the last lines of the page before when it starts at the top of a page.
  const firstPageOf = new Map();
  for (const [surah, { page, line }] of firstWord) {
    const free = [];
    for (let l = line - 1; l >= 1 && !pages[page - 1].has(l) && free.length < 2; l--) free.unshift({ page, line: l });
    if (free.length < 2 && line - 1 === free.length && page > 1) {
      for (let l = lineCount; l >= 1 && !pages[page - 2].has(l) && free.length < 2; l--) free.unshift({ page: page - 1, line: l });
    }
    // Al-Fatihah opens with the basmala as its first ayah and At-Tawbah has none: a banner only.
    const parts = surah === 1 || surah === 9 ? [0] : free.length >= 2 ? [0, -1] : [-1];
    const slots = free.slice(-parts.length);
    slots.forEach((slot, i) => {
      const kind = parts[parts.length - slots.length + i];
      pages[slot.page - 1].set(slot.line, [slot.line, surah, kind, kind === -1 ? basmala : []]);
    });
    firstPageOf.set(surah, slots[0]?.page ?? page);
  }

  const lastPageOf = new Map();
  pages.forEach((lines, index) => {
    for (const [, surah, ayah] of lines.values()) if (ayah > 0) lastPageOf.set(surah, index + 1);
  });

  const pageRecord = (page) => {
    const lines = [...pages[page - 1].values()].sort((a, b) => a[0] - b[0]);
    const firstText = lines.find((l) => l[2] > 0);
    return {
      p: page,
      j: firstText ? juzOf(juz, firstText[1], firstText[2]) : 0,
      lines: lines.map(([line, surah, ayah, words]) => [line, surah, ayah, words.join("|")]),
    };
  };

  const dir = join(root, name);
  await mkdir(dir, { recursive: true });
  let bytes = 0;
  for (let surah = 1; surah <= 114; surah++) {
    const records = [];
    for (let page = firstPageOf.get(surah); page <= lastPageOf.get(surah); page++) records.push(pageRecord(page));
    const body = JSON.stringify(records);
    bytes += body.length;
    await writeFile(join(dir, `${surah}.json`), body);
  }
  console.log(`${name}: ${pageCount} pages, ${lineCount} lines a page, ${(bytes / 1024 / 1024).toFixed(1)} MB`);
}

for (const name of wanted) {
  if (!LAYOUTS[name]) throw new Error(`Unknown layout: ${name}`);
  await build(name);
}
