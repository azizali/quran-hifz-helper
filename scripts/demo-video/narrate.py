"""Reads the narration aloud with Chatterbox, a free, expressive voice that runs on this computer.

usage: narrate.py <lines.json> <out dir> [seed]
Needs the package chatterbox-tts. Each seed gives another take, and some takes garble a word:
listen, and keep the good ones as voice/<line>.flac.
"""
import json
import sys
from pathlib import Path

import torch
import torchaudio
from chatterbox.tts import ChatterboxTTS

# Spelled as they sound, or it says "moo-shaf" and "eye-er".
SPOKEN = {"Hifz": "Hifs", "mushaf": "moos-hoff", "ayah": "ah-yah", "Ayah": "Ah-yah"}

lines, out = map(Path, sys.argv[1:3])
seed = int(sys.argv[3]) if len(sys.argv) > 3 else 12
model = ChatterboxTTS.from_pretrained(device="mps" if torch.backends.mps.is_available() else "cpu")
out.mkdir(parents=True, exist_ok=True)
for name, text in json.loads(lines.read_text()).items():
    torch.manual_seed(seed)
    spoken = text.replace("’", "'")
    for word, sound in SPOKEN.items():
        spoken = spoken.replace(word, sound)
    torchaudio.save(str(out / f"{name}.wav"), model.generate(spoken, exaggeration=0.6, cfg_weight=0.5), model.sr)
