#!/usr/bin/env node
/**
 * Writes src/components/mushaf/mushafIndex.json: what the app must know about
 * every page of a mushaf before loading any, so the surah view can place all of
 * them in one long scroll and nothing moves when a page arrives.
 *
 *   surahs    [first page, last page] of each surah
 *   measures  per page, the width its lines are fitted to at 20px. A page's
 *             height follows from it (see mushafFlow.ts).
 *   lines     lines on a page, and the few pages that hold another number
 *
 * The measures come from the app itself: a playlist of each whole surah is
 * opened in the mushaf layout, where every page is fitted as it is shown. Run
 * it again after fetch-mushaf-pages.mjs, or after changing a mushaf font or
 * the space between words.
 *
 * Usage: start the app (pnpm dev), then
 *   APP_URL=http://localhost:5173 node scripts/measure-mushaf-pages.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const app = process.env.APP_URL ?? "http://localhost:5173";
const LAYOUTS = { madani15: 15, indopak15: 15, indopak16: 16 };
const SURAHS = Array.from({ length: 114 }, (_, i) => i + 1);

const config = await readFile(join(root, "src/_main/config.ts"), "utf8");
const ayahCounts = [...config.matchAll(/numberOfAyats: (\d+)/g)].map((match) => Number(match[1]));

/** The printed pages of one layout, and the pages each surah is on. */
async function readLayout(layout) {
  const pages = new Map();
  const surahs = [];
  for (const surah of SURAHS) {
    const stored = JSON.parse(await readFile(join(root, "public/quran-text/pages", layout, `${surah}.json`), "utf8"));
    for (const page of stored) pages.set(page.p, page.lines);
    surahs.push([stored[0].p, stored.at(-1).p]);
  }
  return { pages, surahs };
}

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 412, height: 892 } });
await tab.goto(app);

/** The measure of every page of a surah, as the app fits it once its font is in. */
async function measureSurah(layout, surah, ayahCount) {
  await tab.evaluate(
    ([pageLayout, surahNumber, lastAyah]) => {
      const passage = { surahNumber, ayatRange: [1, lastAyah] };
      localStorage.setItem("pageLayout", JSON.stringify(pageLayout));
      localStorage.setItem("activePlaylist", JSON.stringify({ id: "measure", name: "Measure", items: [passage] }));
    },
    [layout, surah, ayahCount]
  );
  await tab.reload();
  await tab.waitForSelector('.mushaf[data-fit="done"] .mushaf-page');
  await tab.evaluate(() => document.fonts.ready);
  await tab.waitForTimeout(60);
  return tab.$$eval(".mushaf-page", (els) =>
    els.map((el) => [Number(el.dataset.page), Number(el.style.getPropertyValue("--natural"))])
  );
}

const index = {};
for (const [layout, lineCount] of Object.entries(LAYOUTS)) {
  const { pages, surahs } = await readLayout(layout);
  const measures = Array(pages.size).fill(0);
  for (const surah of SURAHS) {
    for (const [page, measure] of await measureSurah(layout, surah, ayahCounts[surah - 1])) {
      measures[page - 1] = Math.round(measure);
    }
  }
  const missing = measures.flatMap((m, i) => (m ? [] : [i + 1]));
  if (missing.length) throw new Error(`${layout}: pages not measured: ${missing.join(", ")}`);
  const uneven = [...pages].filter(([, lines]) => lines.length !== lineCount).sort(([a], [b]) => a - b);
  index[layout] = {
    lines: lineCount,
    unevenPages: Object.fromEntries(uneven.map(([page, lines]) => [page, lines.length])),
    surahs,
    measures,
  };
  console.log(`${layout}: ${measures.length} pages, measures ${Math.min(...measures)} to ${Math.max(...measures)}`);
}
await browser.close();

const body = JSON.stringify(index).replace(/("(?:madani|indopak)\d+":)/g, "\n$1");
await writeFile(join(root, "src/components/mushaf/mushafIndex.json"), `${body}\n`);
