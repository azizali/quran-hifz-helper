#!/usr/bin/env node
/**
 * Downloads the translations listed in src/components/translations.json from
 * the Quran.com API (api.quran.com/api/v4) into
 * public/quran-text/translations/<id>/<surah>.json, one string per ayah, so
 * they work offline like the Arabic text.
 *
 * Footnote markers (<sup foot_note=…>1</sup>) are removed; the footnotes
 * themselves are not shipped. Any other markup stops the script, so nothing
 * unexpected ends up on screen.
 *
 * Usage: node scripts/fetch-translations.mjs [id ...]
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "public", "quran-text");
const api = "https://api.quran.com/api/v4/quran/translations";
const translations = JSON.parse(await readFile(join(here, "..", "src", "components", "translations.json"), "utf8"));

const entities = { quot: '"', amp: "&", apos: "'", lt: "<", gt: ">", nbsp: " " };

function clean(text) {
  const out = text
    // Footnote markers: <sup foot_note=…>1</sup>, and plain "[1]" in Al-Hilali & Khan.
    .replace(/<sup\b[^>]*>.*?<\/sup>/g, "")
    .replace(/\s*\[\d+\]/g, "")
    .replace(/&(?:#(\d+)|([a-z]+));/g, (m, code, name) =>
      code ? String.fromCodePoint(Number(code)) : entities[name] ?? m
    )
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?،۔])/g, "$1")
    .trim();
  if (/<\/?[a-z][^>]*>|&[a-z#0-9]+;/i.test(out)) throw new Error(`Unexpected markup in: ${out}`);
  return out;
}

async function fetchJson(url, attempt = 1) {
  const res = await fetch(url);
  if (res.ok) return res.json();
  if (attempt < 4) {
    await new Promise((r) => setTimeout(r, 1000 * attempt));
    return fetchJson(url, attempt + 1);
  }
  throw new Error(`${res.status} ${url}`);
}

// Pass ids to fetch only those, e.g. `node scripts/fetch-translations.mjs 20 234`.
const only = process.argv.slice(2).map(Number);
for (const { id, name } of translations.filter((t) => !only.length || only.includes(t.id))) {
  const dir = join(root, "translations", String(id));
  await mkdir(dir, { recursive: true });
  for (let surah = 1; surah <= 114; surah++) {
    const { translations: ayat } = await fetchJson(`${api}/${id}?chapter_number=${surah}`);
    // The Arabic text is the reference for how many ayat a surah has.
    const arabic = JSON.parse(await readFile(join(root, "uthmani", `${surah}.json`), "utf8"));
    if (ayat.length !== arabic.length) throw new Error(`${name} ${surah}: ${ayat.length} ayat, expected ${arabic.length}`);
    await writeFile(join(dir, `${surah}.json`), JSON.stringify(ayat.map((a) => clean(a.text))));
  }
  console.log(`${id} ${name}: 114 surahs`);
}
