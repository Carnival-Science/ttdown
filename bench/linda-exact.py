#!/usr/bin/env python3
"""How far the engine's and Linda's frequency balance are from the exact one. Report only. Needs numpy; 16-bit WAV.

    node bench/linda-differential.mjs --json out.json songs/*.wav && python bench/linda-exact.py out.json

The exact balance comes from one Fourier transform of each whole bar, without windows: by Parseval's theorem its bins hold exactly the
bar's energy, so nothing is sampled, overlapped or weighted. The same loud bars are used for all three. It shares no code with either.
"""
import json, sys, wave
import numpy as np

EDGES = [20, 60, 250, 800, 2500, 6000, 11000]


def exact(x, rate):
    f, power = np.fft.rfftfreq(len(x), 1 / rate), sum(np.abs(np.fft.rfft(c)) ** 2 for c in x.T)
    return np.array([power[(f >= a) & (f < b)].sum() for a, b in zip(EDGES, EDGES[1:])])


errors = {"engine": [], "linda": []}
for row in json.load(open(sys.argv[1], encoding="utf-8"))["rows"]:
    with wave.open(row["file"]) as w:
        rate, x = w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, w.getnchannels()) / 32768
    bars, total = row["bars"], np.zeros(len(EDGES) - 1)
    size, at = 8 if bars["nBars"] >= 48 else 4, lambda b: int(round(b * bars["barSec"] * rate))
    for block in bars["loudBlocks"]:
        for b in range(block * size, min(bars["nBars"], (block + 1) * size)):
            total += exact(x[at(b):at(b + 1)], rate)
    share = 100 * total / total.sum()
    print(f"{row['name']:26s} exact {' / '.join(f'{v:4.1f}' for v in share)}")
    for who in errors:
        off = np.abs(np.array(row[who]["balance"]) - share).max()
        errors[who].append(off)
        print(f"{who:>26s}       {' / '.join(f'{v:4.1f}' for v in row[who]['balance'])}   worst band {off:.1f} points off")
print()
for who, off in errors.items():
    print(f"{who}: worst band {np.mean(off):.1f} points off on average, {max(off):.1f} at most, over {len(off)} tracks")
