"""
Builds public/quran-text/timings/<reciter id>/<surah>.json: when each word starts
in each ayah's recording on everyayah.com, for "Repeat words".

Source: https://huggingface.co/datasets/quranlab/quran-audio (CC BY 4.0), which
carries timings from https://github.com/cpfair/quran-align (CC BY 4.0) and its own.

  python3 -m venv venv && venv/bin/pip install pyarrow
  venv/bin/python scripts/build-word-timings.py <folder for the downloads>

An ayah is [start of word 1, then how much later each next word starts], in
hundredths of a second. A word later by 0 was not timed on its own: it belongs to
the word before it. An ayah whose timings go backwards is null: they are wrong.
"""
import json
import sys
import urllib.request
from pathlib import Path

import pyarrow.parquet as parquet

URL = "https://huggingface.co/datasets/quranlab/quran-audio/resolve/main/{}/train-00000-of-00001.parquet"
OUT = Path(__file__).resolve().parent.parent / "public/quran-text/timings"
# Our reciter ids (src/components/controls/qari.ts) and the dataset's.
RECITERS = {
    "mishary": "mishary-alafasy",
    "sudais": "abdul-rahman-al-sudais",
    "abdulbasit": "abdul-basit",
    "ghamdi": "saad-al-ghamdi",
    "muaiqly": "maher-al-muaiqly",
    "shuraim": "saud-al-shuraim",
    "husary": "husary",
    "minshawi": "minshawi",
    "hudhaify": "ali-al-hudhaify",
    "dossari": "yasser-al-dosari",
    "shatri": "abu-bakr-al-shatri",
    "ajmi": "ahmad-al-ajmi",
    "qatami": "nasser-al-qatami",
    "rifai": "hani-ar-rifai",
    "ayyub": "muhammad-ayyub",
    "basfar": "abdullah-basfar",
    "suwayd": "ayman-suwaid",
}
# A word is heard a little before the aligner marks it, so the cut goes into the gap before it.
LEAD_MS = 80


def starts_of(segments):
    if not segments:
        return None
    if any(b["start_ms"] < a["start_ms"] for a, b in zip(segments, segments[1:])):
        return None
    starts = [None] * max(s["word_position"] for s in segments)
    end = 0
    for s in segments:
        gap = max(0, s["start_ms"] - end)
        starts[s["word_position"] - 1] = round((s["start_ms"] - min(gap / 2, LEAD_MS)) / 10)
        end = s["end_ms"]
    out, at = [], 0
    for start in starts:
        later = max(0, start - at) if start is not None else 0
        out.append(later)
        at += later
    return out


def main(downloads: Path):
    downloads.mkdir(parents=True, exist_ok=True)
    for reciter, source in RECITERS.items():
        file = downloads / f"{source}.parquet"
        if not file.exists():
            urllib.request.urlretrieve(URL.format(source), file)
        surahs = {}
        for row in sorted(parquet.read_table(file).to_pylist(), key=lambda r: (r["surah"], r["ayah"])):
            surahs.setdefault(row["surah"], []).append(starts_of(row["segments"]))
        folder = OUT / reciter
        folder.mkdir(parents=True, exist_ok=True)
        for surah, ayat in surahs.items():
            (folder / f"{surah}.json").write_text(json.dumps(ayat, separators=(",", ":")))
        print(reciter, "ayat without timings:", sum(a is None for s in surahs.values() for a in s))


main(Path(sys.argv[1]))
