# Chords: where they change, not one per bar

Until now the analyzer named **one chord per bar** (`chords.bars`). Real music often changes chord inside a bar: an anticipation on beat 4&, two chords per bar, a passing chord on beat 4. On the paired render "more please" (audio rendered from a MIDI file the person wrote), about 70% of the original's simultaneous note attacks fall somewhere other than a bar line.

## What the analyzer reports

`analysis.chordRegions = { method: "chords-v2", regions: [{ t0, t1, bar, beat, endBar, endBeat, c }] }` (`src/engine.js` `chordRegions`), added after every Version A field. `chords.bars` is unchanged and still used for the key check, the loop and per-bar corrections.

1. **Evidence at every 8th note** of the bar grid, including the pickup bar:
   - a pitch-class profile, with C2–B3 from 8192-sample spectra (for pitch resolution) and C4–B5 from 4096-sample spectra (for timing);
   - the bass from the **transcribed bass line**, not the spectrum, because the kick drum otherwise reads as a bass note.
2. **Scores** for every major and minor triad, plus "no chord", at each 8th, as log-probabilities. The score adds:
   - a bonus when the bass is on the root (a smaller one when it is on the third or fifth);
   - a small penalty for chords outside the key;
   - a preference for the bar's own chord (`chords.bars`, read from the whole bar), so the steady reading wins unless the 8ths clearly say otherwise.
   
   A **pedal** (one bass note held under changing chords) is ignored: where the bass in the surrounding ±2 bars is at least 85% one note, it is not used.
3. **One Viterbi pass** picks the sequence. Each change costs something, more on an off-beat 8th and less on a bar line, so a passing melody note does not become a chord.
4. **Adjacent 8ths with the same chord merge** into one region. Each region keeps its real start and end, in seconds and as bar plus beat (in 8ths). A region need not start on a bar line.

Triads only (major or minor), as before. This is the audio detector. The reader that works from Basic Pitch's notes (the default once notes exist, `docs/SYMBOLIC_CHORDS.md`) also reads diminished, augmented and seventh chords ("Sevenths" below).

## How the app uses them

`domain.chordSpans(a, grid)` returns the chords in time. It uses the regions when the teardown has them, and falls back to one chord per bar for teardowns saved before regions existed. A bar the person corrected shows their chord for the whole bar, and the region it cut keeps the rest.

Everything that shows or writes chords uses `chordSpans`:
- the piano roll's chord strip and its purple suggested voicings;
- the bar.beat · chord readout;
- the chords MIDI in all three timings (per part and all parts), cut at the exported bars: a chord that began before the range and still sounds in it is kept, and with no range and no section ("Whole track") every bar is written, from the pickup bar when there is one;
- `songNotes` (the full-song MIDI package and the Check by ear overlay);
- the copied chord names: `Eb F | F | Gm | Dm`, bars separated by `|`, with a bar's chords in order.

Clicking a chord opens the correction for its bar. When the bar holds more than one chord, the correction lists them and says a correction sets one chord for the whole bar.

## How well it works (measured, not claimed)

Tuned on the eight synthetic test songs and **one** real paired render, so treat the real-music numbers as a first reading, not a benchmark.

The two metrics:
- **Exact chord:** checked at every 8th. On "more please" the reference is the best triad on the original MIDI's sounding notes, with a bonus when the lowest note is the root. On the synthetic songs it is the truth `.lab`, sampled every 0.1 s.
- **Change boundaries F:** a detected change counts within ±150 ms of a change in that reference.

| | One chord per bar | Chord regions |
|---|---|---|
| Synthetic songs, exact chord | 0.994 | 0.994 (no worse) |
| "more please", exact chord | 0.386 | 0.655 |
| "more please", same root | 0.470 | 0.727 |
| "more please", change boundaries F | 0.27 | 0.68 (precision 0.90) |
| "more please", regions starting off a bar line | 0 of 39 | 79 of 106 |

The opening of "more please" now reads E♭ → F on beat 4& of bar 1, then a change on beat 4 of bar 2. The original has E♭ → F (beat 4&) → F7 → D7/F♯. The second F and the D7 are out of reach for a triad-only reader: it reads them as F and F♯m.

`tests/chord-regions.test.js` (in `npm test`) covers:
- a synthetic track whose chord changes on beat 3 of every other bar;
- the spans, corrections and the pickup;
- the chord names text and the chords MIDI.

`tests/app-pianoroll.test.js` §7 covers the strip, the voicings and the correction in the page.

## Sevenths (#26): pre-registration, 2026-12-19, written before any holdout capture or any change to the reader

**What changes.** The chord reader that works from Basic Pitch's notes (`chordRegionsFromNotes`, the app's default once notes exist) gets dominant, major, minor and half-diminished sevenths (`G7`, `Cmaj7`, `Dm7`, `Bm7b5`) next to its major, minor, diminished, diminished seventh and augmented chords. The audio detector (above, `chords-v2`, used when there are no notes, and the only reader that `npm run benchmark`, `bench:synthetic` and `bench:parity` score) is **not changed**: it stays major and minor.

**Fixtures.** `npm run songs:sevenths` (`test-songs/make_seventh_fixtures.py`, seed 20261219, not committed) writes 16 songs of 16 bars, each with its exact chord answer (`.lab`), every pitched note (`notes.json`) and beats. Eight shapes, each once in `manifest-dev.json` (`dev_*`) and once in `manifest-holdout.json` (`hol_*`). The holdout uses other keys (+5 semitones), other tempi, the pad's first inversion in `ii_V_I` and `subset_root`, the other bass style (808 or held), and another melody seed:
- `ii_V_I` (ii7 V7 Imaj7 vi7), `minor_ii_V` (iiø7 V7 i), `half_bar` (two chords per bar, sevenths and triads), `no_fifth` (sevenths without their fifth), `open_dom` (dominant sevenths in an open voicing under a random scale melody);
- traps whose answer has no seventh in some or all chords: `passing7` (triads; the melody passes through each one's seventh as an off-beat 8th), `subset_root` (C, Am7, Cmaj7, Em: the same upper notes with another root, which only the bass tells apart), `triad_scale` (triads under the regression songs' random scale melody).

**Metrics** (`bench/amt/seventh-scoring.js`, tested in `tests/amt-seventh-scoring.test.js`), on 10 ms frames, every frame in the denominator (no reading, "no chord" or an unknown name is a miss):
- root;
- majmin (both sides reduced to their triad, so a triad answer on a seventh chord is right here);
- sevenths (root and the exact quality);
- seventh recall (on the answer's seventh frames);
- false-seventh rate (on the answer's triad frames, any chord with a seventh is read);
- chord-change F1 within ±150 ms.

**Inputs.** Each song is captured once with `bench/amt/app-chord-check.js capture` (the engine's own grid and Basic Pitch's notes, from the app in Chromium, built from the commit that adds this section; captures stay outside the repository). `bench/amt/seventh-bench.js` then reads each capture with main's reader (`2c6a509`) and this branch's, on the captured notes (`bp`) and on the generator's exact notes on the same grid (`exact`). It also scores the captured audio detector regions and stores every figure in one JSON file. `bench/amt/seventh-summary.js` makes the tables from that file.

**Tuning** uses only the dev fixtures and the 22 existing annotated synthetic songs (`test-songs/manifest.json`, the time and arrangement fixtures). The holdout is captured and scored **once**, after the reader is final, and reported as it comes out.

**Hypotheses** (each is checked on the holdout; this branch against main, identical input):
- **H1.** Exact notes: this branch's seventh recall is above 50%, and higher than main's.
- **H2.** Exact notes: root and majmin are no lower than main's.
- **H3.** False-seventh rate on triad frames is at most 5%, on exact notes and on Basic Pitch notes.
- **H4.** Basic Pitch notes: seventh recall is higher than main's, and majmin is no lower than main's.
- **H5.** The 22 existing annotated synthetic songs (Basic Pitch notes, not holdout, but not used to choose the seventh constants except as this guard): root and majmin pooled no lower than main's, and false-seventh rate pooled at most 5%.
- **H6.** `npm run benchmark`, `bench:synthetic` and `bench:parity` give the same results as main: the audio detector does not change.

**Expected weak spots:**
- `subset_root` in the holdout's inversion, where the pad's lowest note is not the root.
- `open_dom`, where the random melody adds sixths and ninths.
- `no_fifth` on Basic Pitch notes.
- Basic Pitch overtones read as sevenths. The synthetic tones have no 7th harmonic, so these fixtures understate that risk for real instruments.

### Sevenths: results (run on 2026-12-19, reader at `7e268b3`, against main `2c6a509` on identical input)

Every figure below is copied from `bench/baselines/chord-sevenths/*.summary.md`, which `bench/amt/seventh-summary.js` writes from the stored results (`*.json`, one per set). Nothing was changed between the holdout run and this report.

**Holdout** (`holdout.json`; scored after the reader was final; see "Holdout runs" below):

| Reading | Root | Majmin | Sevenths | Seventh recall | False sevenths on triads | Majmin on triads | Change F1 (P / R) |
|---|---|---|---|---|---|---|---|
| audio detector (as captured) | 99.2% | 95.3% | 47.0% | 0.0% (14612 frames) | 0.0% (13014 frames) | 99.8% | 95.4% (93.9% / 96.9%) |
| main reader, Basic Pitch notes | 98.7% | 94.8% | 46.7% | 0.0% (14612 frames) | 0.0% (13014 frames) | 99.2% | 95.7% (96.1% / 95.3%) |
| this branch, Basic Pitch notes | 99.3% | 99.3% | 91.3% | 84.4% (14612 frames) | 0.0% (13014 frames) | 99.2% | 96.1% (96.1% / 96.1%) |
| main reader, exact notes | 99.3% | 96.4% | 46.8% | 0.0% (14612 frames) | 0.0% (13014 frames) | 99.3% | 95.3% (95.3% / 95.3%) |
| this branch, exact notes | 99.3% | 99.3% | 99.3% | 99.4% (14612 frames) | 0.6% (13014 frames) | 99.3% | 95.3% (95.3% / 95.3%) |

| Track | main reader, Basic Pitch notes: root / majmin / sevenths / false 7th | this branch, Basic Pitch notes: root / majmin / sevenths / false 7th | main reader, exact notes: root / majmin / sevenths / false 7th | this branch, exact notes: root / majmin / sevenths / false 7th |
|---|---|---|---|---|
| hol_ii_V_I | 93.6% / 93.6% / 0.0% / – | 99.8% / 99.8% / 56.1% / – | 99.8% / 99.8% / 0.0% / – | 99.8% / 99.8% / 99.8% / – |
| hol_minor_ii_V | 99.9% / 74.9% / 50.0% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% | 99.9% / 81.2% / 50.0% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% |
| hol_half_bar | 99.8% / 99.8% / 49.9% / 0.0% | 99.8% / 99.8% / 99.8% / 0.1% | 99.8% / 99.8% / 49.9% / 0.0% | 99.8% / 99.8% / 99.8% / 0.1% |
| hol_no_fifth | 99.9% / 99.9% / 0.0% / – | 99.9% / 99.9% / 99.9% / – | 99.9% / 99.9% / 0.0% / – | 99.9% / 99.9% / 99.9% / – |
| hol_open_dom | 99.9% / 99.9% / 0.0% / – | 99.9% / 99.9% / 93.6% / – | 99.9% / 99.9% / 0.0% / – | 99.9% / 99.9% / 99.9% / – |
| hol_passing7 | 97.5% / 97.5% / 97.5% / 0.0% | 97.5% / 97.5% / 97.5% / 0.0% | 99.8% / 99.8% / 99.8% / 0.0% | 99.8% / 99.8% / 99.8% / 0.0% |
| hol_subset_root | 98.3% / 98.3% / 49.9% / 0.0% | 98.3% / 98.3% / 73.3% / 0.0% | 95.3% / 95.3% / 47.6% / 0.0% | 95.3% / 95.3% / 95.3% / 4.7% |
| hol_triad_scale | 99.8% / 99.8% / 99.8% / 0.0% | 99.8% / 99.8% / 99.8% / 0.0% | 99.8% / 99.8% / 99.8% / 0.0% | 99.8% / 99.8% / 99.8% / 0.0% |

**Hypotheses on the holdout:** all hold. These lines come from `seventh-summary.js --hypotheses`:
- **H1** holds: exact notes, seventh recall 99.4% (main 0.0%); needs above 50% and above main
- **H2** holds: exact notes, root 99.3% (main 99.3%), majmin 99.3% (main 96.4%); needs both no lower
- **H3 (exact notes)** holds: false sevenths on triad frames 0.6% of 13014; needs at most 5%
- **H3 (Basic Pitch notes)** holds: false sevenths on triad frames 0.0% of 13014; needs at most 5%
- **H4** holds: Basic Pitch notes, seventh recall 84.4% (main 0.0%), majmin 99.3% (main 94.8%); needs recall above main and majmin no lower

**Dev** (`dev.json`; the seventh constants were chosen on these, so this flatters the reader):

| Reading | Root | Majmin | Sevenths | Seventh recall | False sevenths on triads | Majmin on triads | Change F1 (P / R) |
|---|---|---|---|---|---|---|---|
| audio detector (as captured) | 98.2% | 96.1% | 42.8% | 0.0% (15712 frames) | 0.0% (11827 frames) | 99.7% | 97.3% (95.5% / 99.2%) |
| main reader, Basic Pitch notes | 96.1% | 96.1% | 42.7% | 0.0% (15712 frames) | 0.0% (11827 frames) | 99.5% | 98.4% (98.4% / 98.4%) |
| this branch, Basic Pitch notes | 98.7% | 98.7% | 97.8% | 96.5% (15712 frames) | 0.0% (11827 frames) | 99.5% | 94.2% (93.1% / 95.3%) |
| main reader, exact notes | 99.4% | 96.7% | 42.4% | 0.0% (15712 frames) | 0.0% (11827 frames) | 98.8% | 96.1% (96.1% / 96.1%) |
| this branch, exact notes | 99.4% | 99.4% | 99.4% | 99.9% (15712 frames) | 0.5% (11827 frames) | 98.8% | 96.1% (96.1% / 96.1%) |

**The 22 existing annotated synthetic songs** (`existing.json`: `test-songs/manifest.json`, the arrangement and time fixtures; Basic Pitch notes; triads only, so there are no seventh frames):

| Reading | Root | Majmin | Sevenths | Seventh recall | False sevenths on triads | Majmin on triads | Change F1 (P / R) |
|---|---|---|---|---|---|---|---|
| audio detector (as captured) | 97.8% | 97.8% | 97.8% | – (0 frames) | 0.0% (178685 frames) | 97.8% | 97.8% (97.2% / 98.4%) |
| main reader, Basic Pitch notes | 95.9% | 95.9% | 95.9% | – (0 frames) | 0.0% (178685 frames) | 95.9% | 93.9% (94.0% / 93.8%) |
| this branch, Basic Pitch notes | 95.9% | 95.9% | 95.9% | – (0 frames) | 0.0% (178685 frames) | 95.9% | 93.9% (94.0% / 93.8%) |

- **H5** holds: existing songs, Basic Pitch notes: root 95.9% (main 95.9%), majmin 95.9% (main 95.9%), false sevenths 0.0% (main 0.0%); needs root and majmin no lower, false sevenths at most 5% It is **not blind**: the rule that a seventh's root and seventh must be heard at or above C3 was added because `trap142_Fsmin` read its A bars over the F# 808 as F#m7. At the final constants without that rule, `trap142_Fsmin` has 24.4% false sevenths and `swing100_Dmin` 8.6%, 4.1% pooled over `test-songs/manifest.json`; with the rule, `trap142_Fsmin` has 0.6%. Every other existing song reads exactly as on main.

**H6** holds. These are the Version A runs on `7e268b3`, against the same runs on `41abc63` (src identical to main):
- `npm run benchmark`: 15 gates passed, chords 213/213, before and after.
- `npm run bench:synthetic`: the analysis result (`full`) of all 8 tracks is identical in `predictions.json`; only the page's bytes differ, because `index.html` inlines `src/domain.js`.
- `npm run bench:parity`: 104/104 before and after.

These gates score the audio detector, which this change does not touch. So they show it did not move; they do not measure sevenths.

**How the constants were chosen** (dev and the existing songs only):
- seventh cost 0.12, seventh at least 8% of the evidence, held at least one beat.
- A sweep gave dev seventh recall with Basic Pitch notes of 56.2% / 87.4% / 96.5% / 99.2% for (cost, minimum) = (0.2, 0.1) / (0.15, 0.1) / (0.12, 0.08) / (0.1, 0.06). Every setting gave 0.0% false sevenths on the existing songs, so that set could not choose between them.
- I took the middle one, which keeps some margin against false sevenths that these fixtures cannot provoke (below).
- Three rules came from dev failures, each found by looking at the notes:
  - An 8th without the seventh scores the seventh chord as its triad less the cost, instead of ruling it out. Without this, Dm7 was read as Dm, because the window's last 8th takes in the next chord.
  - Only a held note counts as the seventh, and a note model's back-to-back pieces are joined. Without this, Basic Pitch's octave-doubled passing G in `dev_passing7` made Am7.
  - The root and seventh must be heard at or above C3. This one came from `trap142_Fsmin`, above.

**Holdout runs.** Each was scored on the same commit (`7e268b3`); nothing changed between them.
- The first run, at 21:01 UTC, started before the last three holdout captures had finished: `passing7`, `subset_root` and `triad_scale`, the triad traps. They were scored as misses, as the scorer does for a missing reading, and the run is kept as `holdout-incomplete.json`. Its five other tracks are identical to the complete run.
- The complete run, at 21:08 UTC, is the one reported above.

**What this does not show, and the limits:**
- **All of this is synthetic.** Clean tones with five harmonics, so no 7th harmonic, constant tempo, and one generator family. Real instruments' overtones and Basic Pitch's errors on real mixes may give false sevenths these numbers cannot show.
- **"more please" not run.** That piece is the one with annotated F7, D7 and Gm7. Its capture and annotation are private and were not available to this run.
- **Inversions with Basic Pitch notes are the weak spot:** `hol_ii_V_I` 56.1% sevenths, `hol_subset_root` 73.3%. With exact notes, `hol_subset_root` has 4.7% false sevenths.
- **Change timing regresses on dev with Basic Pitch notes:** chord-change F1 94.2% against main's 98.4%, from two tracks:
  - `dev_minor_ii_V`: the last beat of each Bm7b5 bar reads Dm once the 808's B fades, which adds 3 changes.
  - `dev_no_fifth`: G7 after Dm7 (they share the F) starts one 8th early, 4 times.

  On the holdout, change F1 is 96.1% against main's 95.7%.
- **Rootless voicings** (root in the bass only) are read as triads.
- **Not read:** sus, 6, 9 and other extensions, slash chords and inversions as such.
- **The audio detector** (no notes) still names only major and minor.
- **Corrections** still set one triad per bar.

**Reproduce** (synthetic audio only; captures are written outside the repository by the capture tool):
```
npm run songs && npm run songs:time && npm run songs:sevenths
npm run app:build                      # a bench build of the commit you capture from
node bench/amt/app-chord-check.js capture --audio test-songs/seventh-fixtures/hol_ii_V_I.wav --out CAPTURES/hol_ii_V_I.capture.json   # one per track
node bench/amt/seventh-bench.js --captures CAPTURES --out holdout.json --manifest test-songs/seventh-fixtures/manifest-holdout.json --baseline-repo MAIN_CHECKOUT --baseline-label main@2c6a509
node bench/amt/seventh-summary.js holdout.json --tracks --hypotheses
```
