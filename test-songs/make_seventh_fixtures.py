"""Seventh-chord fixtures (#26): synthetic songs whose chords include dominant, major, minor and half-diminished sevenths, mixed with
triads, with changes on the bar line and in the middle of the bar, and triad-only traps that must NOT be read as sevenths.
Run:  python test-songs/make_seventh_fixtures.py        (needs numpy)
Writes test-songs/seventh-fixtures/<id>.wav, truth/<id>.* answer files, manifest-dev.json and manifest-holdout.json. Nothing is committed.

Why a separate generator: test-songs/make_test_songs.py (one triad per bar) is the regression set and its bytes must not change. These
fixtures use their own random seed and are never used to tune anything but the chord reader's seventh constants, and only the DEV split:
the HOLDOUT split (other keys, tempi, voicings and melody seed, same shapes) is scored once, after the hypotheses in docs/CHORDS.md
("Sevenths") are committed.

The answers are exact by construction: every pitched sound is placed from the same list that is written as the answer, at the same
sample instant (floor sample). Files:
  truth/<id>.chords.lab    start end label, Harte style (C:maj, A:min, G:7, C:maj7, D:min7, B:hdim7), one line per chord span
  truth/<id>.notes.json    every pitched note as [onset s, offset s, MIDI] (pad, bass and melody; drums are not pitched)
  truth/<id>.beats.txt     time and beat number in the bar
Notes' offsets are the notional length each sound was given; the synthetic tones decay before that, as the regression songs' do."""
import os, json, hashlib, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "seventh-fixtures")
os.makedirs(os.path.join(OUT, "truth"), exist_ok=True); os.chdir(OUT)
SR = 44100; NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
QUAL = {"maj": [0, 4, 7], "min": [0, 3, 7], "dim": [0, 3, 6], "7": [0, 4, 7, 10], "maj7": [0, 4, 7, 11], "min7": [0, 3, 7, 10], "hdim7": [0, 3, 6, 10]}

# ---- sounds: the regression songs' recipes (make_test_songs.py), mono, with a fixed seed of their own ----
_rng = np.random.default_rng(20261219)
tk = np.arange(int(0.35 * SR)) / SR
KICK = np.sin(2 * np.pi * (45 * tk + (110 / 30) * (1 - np.exp(-30 * tk)))) * np.exp(-tk * 9) * 0.9 + _rng.standard_normal(len(tk)) * np.exp(-tk * 900) * 0.25
tc = np.arange(int(0.2 * SR)) / SR
_nz = _rng.standard_normal(len(tc)); _F = np.fft.rfft(_nz); _fr = np.fft.rfftfreq(len(tc), 1 / SR)
_F *= np.exp(-0.5 * ((np.log2(np.maximum(_fr, 1) / 2500)) / 1.6) ** 2); _nz = np.fft.irfft(_F, len(tc)); _nz /= np.max(np.abs(_nz))
CLAP = (_nz * (np.exp(-tc * 30) + 0.6 * np.exp(-np.maximum(0, tc - 0.011) * 120) * (tc > 0.011) + 0.5 * np.exp(-np.maximum(0, tc - 0.022) * 120) * (tc > 0.022))
        + np.sin(2 * np.pi * 200 * tc) * np.exp(-tc * 40) * 0.3) * 0.6
th = np.arange(int(0.05 * SR)) / SR
_hn = _rng.standard_normal(len(th)); _H = np.fft.rfft(_hn); _H *= (np.fft.rfftfreq(len(th), 1 / SR) > 6500); _hn = np.fft.irfft(_H, len(th)); _hn /= np.max(np.abs(_hn))
HAT = _hn * np.exp(-th * 70) * 0.22
def tone(m, length, amp, harm=5):
    t = np.arange(int(length * SR)) / SR; f = 440 * 2 ** ((m - 69) / 12)
    return sum(np.sin(2 * np.pi * f * h * t) / h for h in range(1, harm + 1)) * np.minimum(1, t / 0.02) * np.exp(-t * 0.8) * amp
def e808(m, length):
    t = np.arange(int(length * SR)) / SR; f = 440 * 2 ** ((m - 69) / 12)
    ph = 2 * np.pi * (f * t + (f * 1.0 / 60) * (1 - np.exp(-60 * t)))
    return (np.sin(ph) + 0.25 * np.sin(2 * ph)) * np.minimum(1, t / 0.003) * np.exp(-t * 2.2) * 0.45

def pc_of(name): return NOTE.index(name)
def voicing(root, q, style, inv):
    """MIDI notes of the pad. style: close (stacked in thirds from the root, F3..E4), no5 (a seventh without its fifth), open (root and
    fifth low, third and seventh an octave up). inv rotates the lowest pad tones up an octave (the bass still plays the root)."""
    iv = QUAL[q]; base = 53 + ((root - 53) % 12)
    if style == "no5" and len(iv) == 4: iv = [0, iv[1], iv[3]]
    if style == "open": ns = [base + iv[0], base + iv[2]] + [base + 12 + d for d in iv[1:2] + iv[3:]]
    else: ns = [base + d for d in iv]
    ns = sorted(ns)
    for _ in range(inv % len(ns)): ns = sorted(ns[1:] + [ns[0] + 12])
    return ns

def build(fid, split, bpm, key, prog, bars, style="close", inv=0, bass="808", drums=True, melody=None, seed=1, tags=None):
    """prog: list of (root name, quality, beats, bass name or None for the root); it repeats until `bars` bars are filled.
    melody: None, "passing7" (on every TRIAD, chord tones on the beat and a passing note a seventh above the root on one off-beat 8th),
    or "scale" (three random notes of the key's scale per bar, an 8th each, like the regression songs' filler melody)."""
    step = 60 / bpm / 4; dur = bars * 16 * step + 1.5; n = int(SR * dur) + 1; x = np.zeros(n); rng = np.random.default_rng(seed)
    at = lambda t: int(t * SR) / SR
    def add(sig, t):
        i = int(t * SR); j = min(n, i + len(sig))
        if i < n: x[i:j] += sig[:j - i]
    notes, chords, beats = [], [], []
    def note(m, t, length, kind):
        if kind == "pad": add(tone(m, length, 0.08, 5), t)
        elif kind == "bass": add(e808(m, length), t)
        else: add(tone(m, length, 0.16, 6) * np.exp(-np.arange(int(length * SR)) / SR * 2), t)
        notes.append([round(at(t), 6), round(at(t) + length, 6), m])
    for b in range(bars):
        t0 = b * 16 * step
        for q in range(4): beats.append((at(t0 + q * 4 * step), q + 1))
        if drums:
            for s in (0, 10) if bass == "808" else (0, 8):
                add(KICK, t0 + s * step)
            for s in (4, 12): add(CLAP, t0 + s * step)
            for s in range(0, 16, 2): add(HAT * (1 if s % 4 == 0 else 0.6), t0 + s * step)
    total = bars * 4; pos = 0; k = 0
    while pos < total:
        r, q, beats_len, bn = prog[k % len(prog)]; k += 1; beats_len = min(beats_len, total - pos)
        t0, t1 = pos * 4 * step, (pos + beats_len) * 4 * step; root = pc_of(r); length = t1 - t0
        for m in voicing(root, q, style, inv): note(m, t0, length, "pad")
        bm = 36 + pc_of(bn if bn else r)                      # C2..B2: below C3, where the reader takes the bass
        if bass == "808":                                     # on the kick (beat 1 and the "and" of 3 in a bar), each held to the next hit or the chord's end
            hits = [s for s in range(int(round(pos * 4)), int(round((pos + beats_len) * 4))) if s % 16 in (0, 10)] or [int(round(pos * 4))]
            if hits[0] != int(round(pos * 4)): hits = [int(round(pos * 4))] + hits
            for i, s in enumerate(hits):
                e = hits[i + 1] if i + 1 < len(hits) else int(round((pos + beats_len) * 4)); note(bm, s * step, (e - s) * step, "bass")
        elif bass == "held": note(bm, t0, length, "bass")
        if melody == "passing7" and len(QUAL[q]) == 3:
            third = QUAL[q][1]; sev = 11 if q == "maj" else 10                 # the seventh of the triad's own seventh chord: Cmaj7's B, Am7's G
            for bt in range(int(beats_len)):
                s0 = (pos + bt) * 4; m = 72 + ((root + (0, third, 7, 0)[bt % 4] - 72) % 12)
                note(m, s0 * step, 2 * step, "lead")
                if bt % 2 == 1: note(72 + ((root + sev - 72) % 12), (s0 + 2) * step, 2 * step, "lead")   # one passing 8th, off the beat, every other beat
        chords.append((at(t0), at(t1), f"{r}:{q}")); pos += beats_len
    if melody == "scale":
        kr = pc_of(key.split()[0]); sc = [0, 2, 3, 5, 7, 8, 10] if key.endswith("minor") else [0, 2, 4, 5, 7, 9, 11]
        for b in range(bars):
            for _ in range(3): note(72 + ((kr + sc[rng.integers(7)] - 72) % 12), b * 16 * step + rng.integers(16) * step, 2 * step, "lead")
    x /= np.max(np.abs(x)) * 1.05
    y = (x * 32767).astype(np.int16)
    with wave.open(f"{fid}.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.stack([y, y], 1).tobytes())
    W = lambda p: open(p, "w", newline="\n")
    f6 = lambda v: f"{v:.6f}"
    with W(f"truth/{fid}.chords.lab") as f: f.writelines(f"{f6(a)}\t{f6(b)}\t{l}\n" for a, b, l in chords)
    with W(f"truth/{fid}.beats.txt") as f: f.writelines(f"{f6(t)}\t{q}\n" for t, q in beats)
    with W(f"truth/{fid}.notes.json") as f: json.dump(sorted(notes), f)
    sha = lambda p: hashlib.sha256(open(p, "rb").read()).hexdigest()
    ann = {"chords": f"truth/{fid}.chords.lab", "notes": f"truth/{fid}.notes.json", "beats": f"truth/{fid}.beats.txt"}
    return {"id": fid, "audio": f"{fid}.wav", "sha256": sha(f"{fid}.wav"), "split": split, "tempo": bpm, "key": key,
            "rights": {"source": "generated by test-songs/make_seventh_fixtures.py", "licence": "project-owned synthetic audio"},
            "tags": {"style": style, "inversion": inv, "bass": bass, "drums": drums, "melody": melody or "none", **(tags or {})},
            "annotations": ann, "annotationSha256": {k: sha(p) for k, p in ann.items()}}

# ---- the shapes. Each appears once in DEV and once in HOLDOUT, with another key, tempo, voicing and melody seed. ----
# (root, quality, beats, bass or None = the root)
def shapes(T, v):
    """T(name): transposes a chord root name by the split's offset; v: the split's voicing choices."""
    return [
        ("ii_V_I", [(T("D"), "min7", 4, None), (T("G"), "7", 4, None), (T("C"), "maj7", 4, None), (T("A"), "min7", 4, None)],
         dict(style=v["close"], inv=v["inv"]), "major", {"shape": "ii7 V7 Imaj7 vi7, one per bar"}),
        ("minor_ii_V", [(T("B"), "hdim7", 4, None), (T("E"), "7", 4, None), (T("A"), "min", 8, None)],
         dict(style="close"), "minor", {"shape": "iiø7 V7 i (two bars), mixed with a triad"}),
        ("half_bar", [(T("C"), "maj7", 2, None), (T("A"), "min7", 2, None), (T("D"), "min7", 2, None), (T("G"), "7", 2, None),
                      (T("C"), "maj", 2, None), (T("F"), "maj", 2, None), (T("G"), "maj", 4, None)],
         dict(style="close"), "major", {"shape": "two chords per bar, sevenths and triads"}),
        ("no_fifth", [(T("F"), "maj7", 4, None), (T("E"), "min7", 4, None), (T("D"), "min7", 4, None), (T("G"), "7", 4, None)],
         dict(style="no5"), "major", {"shape": "sevenths voiced root, third, seventh (no fifth)"}),
        ("open_dom", [(T("C"), "7", 4, None), (T("F"), "7", 4, None), (T("C"), "7", 4, None), (T("G"), "7", 4, None)],
         dict(style="open", melody="scale"), "major", {"shape": "dominant sevenths, open voicing, filler melody"}),
        ("passing7", [(T("C"), "maj", 4, None), (T("F"), "maj", 4, None), (T("A"), "min", 4, None), (T("G"), "maj", 4, None)],
         dict(style="close", melody="passing7"), "major", {"shape": "TRAP: triads, the melody passes through each one's seventh", "trap": "triad"}),
        ("subset_root", [(T("C"), "maj", 4, None), (T("A"), "min7", 4, None), (T("C"), "maj7", 4, None), (T("E"), "min", 4, None)],
         dict(style="close", inv=v["inv2"]), "major", {"shape": "TRAP for the root: C vs Am7 (same upper notes but A), Cmaj7 vs Em; only the bass decides"}),
        ("triad_scale", [(T("A"), "min", 4, None), (T("F"), "maj", 4, None), (T("C"), "maj", 4, None), (T("G"), "maj", 4, None)],
         dict(style="close", melody="scale"), "minor", {"shape": "TRAP: triads under a random scale melody (the regression songs' filler)", "trap": "triad"}),
    ]

def split_set(split, offset, bpms, v, seed0, bass_cycle):
    T = lambda name: NOTE[(pc_of(name) + offset) % 12]
    out = []
    for i, (sid, prog, kw, mode, tags) in enumerate(shapes(T, v)):
        tonic = T("A") if mode == "minor" else T("C")
        out.append(build(f"{'dev' if split == 'dev' else 'hol'}_{sid}", split, bpms[i], f"{tonic} {mode}", prog, 16,
                         bass=bass_cycle[i % len(bass_cycle)], seed=seed0 + i, tags=tags, **kw))
    return out

DEV = split_set("dev", 0, [120, 96, 110, 124, 100, 118, 105, 128], {"close": "close", "inv": 0, "inv2": 0}, 101, ["808", "held"])
HOL = split_set("holdout", 5, [132, 90, 102, 115, 136, 98, 126, 108], {"close": "close", "inv": 1, "inv2": 1}, 201, ["held", "808"])
for name, tracks in [("dev", DEV), ("holdout", HOL)]:
    with open(f"manifest-{name}.json", "w", newline="\n") as f:
        json.dump({"name": f"seventh-fixtures-{name}", "version": 1, "annotationProtocol": "synthetic-exact",
                   "note": "Generated answers, exact by construction. Seventh-chord reading research (#26); not a gate.", "tracks": tracks}, f, indent=1)
print(f"ok: {len(DEV)} dev, {len(HOL)} holdout")
