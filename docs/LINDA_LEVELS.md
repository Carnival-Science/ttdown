# Experiment: level, crest, width and balance measured by Linda

**Off by default.** Add `?linda=1` to the address to turn it on. Nothing changes for anyone who does not, except that the analysis worker's script is 9 kB larger.

[Linda](https://github.com/samanshaiza004/punks/tree/main/docs/research/linda) is an audio measurement library in Rust, built here as WebAssembly (`src/linda/`, see its `SOURCE.txt`). The question is whether Teardown can use it in place of its own measurement code and get better numbers.

## What it replaces, and what it does not

It replaces nothing. With the experiment on, the worker runs `src/engine.js` as always, then measures the same samples with Linda and returns its values **beside** the result. The findings show them in their own block, "Experiment: Linda's measurements". The result itself, and so everything saved, exported or compared, is identical with it on or off (`tests/app-linda.test.js`). Linda's values are gone once the page is reloaded.

**Why they are not put in the result.** A saved teardown is compared later, on the legacy page, with a file that the engine measures, and nothing in the record says which method made its numbers. An earlier version of this experiment wrote Linda's values into the result: a wide stereo file compared with its own saved teardown then scored 92 % and was called 6.6 dB quieter. The same test now scores 100 % with the experiment on or off.

If Linda cannot load or fails, the console says why and nothing else changes.

`src/linda-levels.js` holds what belongs to this app: regions are bars of the engine's tempo, "the loud part" is the loudest 30 % of 8-bar blocks (4-bar in short songs), and the bands are the engine's. Linda only measures regions.

## What differs, and why

| Value | Engine | Linda | Effect |
|---|---|---|---|
| All | Mono mix at 22,050 Hz made by averaging pairs of frames | Every frame at the full rate | Level up to 0.6 dB higher on real tracks |
| Level, crest, balance | Energy of the mono mix, which cancels what differs between the channels | Energy of both channels | Level up to 2.7 dB higher on wide tracks, nothing on mono ones |
| Width | √(side / mid), every second frame | The same from Linda's side-energy fraction *f*: √(*f* / (1 − *f*)) | None at two decimals |
| Balance | Windows that do not overlap, so a hit counts more or less depending on where it falls | Overlapping windows in which every sample counts equally | Up to 14 points, see below |
| Bars | Exact tempo | Bar length from the result, which is rounded to a millisecond | Bar lines up to 0.12 s off at the end of an 8-minute song |

## Which balance is right?

`bench/linda-exact.py` works out the exact answer separately: one Fourier transform per whole bar, which loses and weights nothing. It shares no code with either.

| | Worst band, average over tracks | Worst band, worst track |
|---|---|---|
| 20 generated songs, engine | 6.3 points off | 14.0 |
| 20 generated songs, Linda | **0.5** | **1.5** |
| 14 real stereo tracks, engine | 3.1 (against the exact balance of its own mono mix) | 11.4 |
| 14 real stereo tracks, Linda | **0.3** (against both channels) | **2.4** |

The engine mostly moves energy from Sub (20-60 Hz) to Bass (60-250 Hz). On `pop127_Amaj` it reports 42 % and 49 %. The exact shares are 53 % and 39 %, and Linda reports 53 % and 39 %.

The real tracks are from a private library, chosen at random and unnamed here. They are not in the repository and the table's second half cannot be repeated from it.

## Cost

Chromium 159 on Windows 10 (Ryzen 5 7600X), a generated 7.9-minute stereo song (159 MiB of samples), medians of 3 (`node bench/linda-browser.mjs`):

| | Off | On |
|---|---|---|
| Whole analysis | 9.0 s | 10.1 s |
| Linda alone | | 0.83 s, and 5 ms to load |
| WebAssembly memory | | 2.4 MiB, whatever the song's length: samples are copied 16,384 frames at a time |
| Longest stall of the page | 65 ms | 48 ms |
| Cancel | | 1 ms |
| Download | 0 | 247 kB, 88 kB compressed, once |

The time is added, because the engine still measures everything too.

## Repeat it

```
npm run songs && npm run songs:time
node bench/linda-differential.mjs --json out.json test-songs/*.wav test-songs/time-fixtures/*.wav
python bench/linda-exact.py out.json                  # needs numpy
npm run app:build && node bench/linda-browser.mjs
node tests/linda-levels.test.js                       # known answers; also in npm test
node tests/run-app-tests.js app-linda.test.js         # the app; TT_BROWSER=firefox|webkit
```

## Before it could become the default

1. **Record the measurement method in saved teardowns** (a version field), and give no score or advice across methods until they are made comparable. Teardowns saved before a switch keep the engine's numbers.
2. **Retune what reads these numbers.** `src/domain.js` compares them with fixed limits (crest below 9 dB, width above 0.45, the `REF` balance). Those were set on the engine's values, so with the same limits some songs would be described differently. Not checked.
3. **Give the fingerprint its own field**, then use Linda's peak too. A saved teardown recognises re-attached audio by `peakDb`, within 0.3 dB, measured the engine's way; Linda's peak differs by up to 1.1 dB on the real tracks above.
4. **Remove the engine's copy** of these measurements, so the work is not done twice. Sections use the engine's band energies, so that part has to be measured again against the benchmark.
5. **Mobile is untested.** So is any browser without WebAssembly, where the engine's values would stay.

## Provenance

No engine code was copied into Linda. Its author (Claude Code) had read `src/engine.js`, which is MIT-licensed, and chose different definitions, listed above. `src/linda-levels.js` repeats the engine's way of choosing the loud part, within this repository.
