# MIDI export: what it writes, and how it is checked

Issue #29, first engineering slice. This page says exactly what the exported MIDI is, so nothing downstream mistakes it for something else.

## What the files are

| File | Content | Source | Timing |
|---|---|---|---|
| 1 Kick, 2 Snare or clap, 3 Hi-hats | the detected drum pattern, per bar | analysis (`drumParts`) | **quantized**: whole 16th steps |
| 4 808 / Bass | the detected bass line folded to a 4-bar loop, repeated over the bars where the kick plays | analysis (`bassline`) | **quantized**, loop-repeated |
| 5 Chords (suggested) | triads built from the detected chord *names* (`chordFromName`), one per bar (the per-part and all-parts files use chord regions: docs/CHORDS.md) | **generated**, not heard in the audio | whole bars |
| 6 Hook (rough) | the detected melody folded to a 4-bar loop and repeated over the hook's section | analysis (`hook`) | **quantized**, loop-repeated |

**The full-song package is quantized.** Every note onset is a whole 16th step counted from bar 1 (24 ticks at 96 per quarter), so the file sits on a grid, not on the times the notes were actually played. Nothing is silently substituted: the file names, each file's track name and a text event inside each file say "quantized to the 16th-note grid ... not the original timing", and the chord file says "SUGGESTED voicings generated from the detected chord names, not transcribed from the audio". Original timing and a tempo map are offered for the melody, bass and chords from the piano roll (next section).

## Three timings (piano roll MIDI menu)

`domain.midiModes(a, grid, confirmed)` says which timings are available and why not; `partMidi(a, part, { timing, grid, range })` writes one part, `allPartsMidi(a, { timing, grid, range, tempo })` writes all of them as **one Type 1 file** (a tempo track, then Melody, Bass or 808, Chords (suggested)). 480 ticks per quarter.

| Timing | What the file holds | Available when |
|---|---|---|
| **Original timing** | the transcription's onsets and ends in audio seconds, written at one *reference tempo* (the export grid's tempo when beats were tracked, else the analysis tempo). Plays at the audio's time as long as the DAW uses that tempo (or imports the file's). DAW bar lines are not the song's. | the teardown has a full-track transcription (melody, bass) or chord names (chords). Not blocked by the beat grid or by a stale tempo correction: it does not use the grid for melody and bass. |
| **Follow tempo map** | notes placed on the tracked beats, with a tempo event wherever the beat length changes (microseconds carried forward, so beat k lands within 1 µs of the tracked beat). Notes play at their audio time *and* bar lines follow the song. The file starts at bar 1, or at the pickup bar when a note comes before it. | tracked beats (not the constant fallback), not stale. Tempo changes and drift are carried, not refused. Caveats when the downbeat or 4/4 are still assumptions. |
| **Quantized** | 16th-grid steps at one tempo, as before. A whole-track file starts one bar before bar 1 when the transcription has a pickup (notes in bar -1), and says so in its text, so the pickup is not dropped. An explicit range is never widened. | only when `exportGate` allows it (unchanged: stale, refused, needs confirmation). |

The gate is still the only rule for quantized MIDI and the bar-aligned WAV; it no longer blocks the other two timings. Chords are always suggested voicings of the detected chord names, each where its chord region starts and ends (see docs/CHORDS.md; one per bar for teardowns analysed before regions, and for a bar the person corrected), in every timing. A whole-track file (no range) starts at the pickup bar when the transcription has notes before bar 1, so the pickup is kept. Checked by `tests/midi-timing.test.js` (in `npm test`): original-timing and tempo-map onsets within 1 ms of the audio estimates; on `tempo_change_step`, `drift_fast` and `drift_slow` (quantized refused) a note on every tracked beat lands on a whole quarter note at its song bar and beat and within 1 ms of its audio time; Type 1 structure and track names; what is offered for a stale result, a fallback grid and a teardown with no transcription.

## Tempo, bar 1, meter

* **Tempo** is the TimeMap *export grid's* tempo (`exportGrid().bpm`, the least-squares slope through the bar-one anchor, written to microsecond precision), not the analysis' `a.bpm`, which is rounded to 0.1 BPM. At 128.0 vs a true 128.04 BPM that rounding is 130 ms of drift over 7 minutes. Without the option (`songMidiFiles(a)`) `a.bpm` is written, as before. After a tempo correction the grid is the labelled constant-tempo fallback, so the tempo is the corrected one.
* **Bar 1** is tick 0 in the full-song package. The lined-up WAV puts the first downbeat at its start, so MIDI and WAV start together. Leading silence, a pickup and a first downbeat before the audio are handled by that alignment, not by negative MIDI times (a note before bar 1 is refused). The piano-roll files keep a pickup instead (previous section).
* **Meter** is 4/4 only (other meters are refused by TimeMap). Every file now states it (time-signature event at tick 0); before, the file said nothing and a DAW assumed 4/4.
* A note ends **one tick early** (a release gap of 1/96 beat) so repeated notes re-trigger.

## Same-pitch notes

The SMF spec does not say what overlapping notes of one pitch mean, and players disagree, so the writer never produces them: a note still sounding when the next note of that pitch starts is cut just before it, and a second note with the same pitch and onset is written once (the longer one). Before this change an overlapping note's note-off could land after the next note's note-on, which swapped the two durations. The analyzer does not produce such notes on the current fixtures; the guard is for real recordings.

## Who may export

`domain.exportGate(a, map, confirmed)` is the single decision, used by the button *and* again at the click:

* stale (a tempo or "not 4/4" correction made without the audio) → blocked, confirmation or not;
* TimeMap `refused` (tempo changes, drift beyond the grid tolerance, other meters) → blocked; confirmation cannot lift it;
* `needs-confirmation` (the analyzer's 4/4 and downbeat are assumptions) → blocked until the person confirms both;
* `allowed` → exports, with the grid's tempo.

## How it is checked

* `tests/lib/smf.js` is an independent SMF and zip reader (no code shared with the writer).
* `tests/midi-export.test.js` (in `npm test`) decodes every file for every exportable Version A fixture and compares counts, pitches, velocities, onsets (within half a tick), durations (within 1.5 ticks), tempo (equals the export grid's), 4/4, track end, metadata and file names; plus repeated, overlapping, duplicate, octave and very long notes, bad input, and the export gate (stale, refused with confirmation, key-only correction).
* The app no longer has an Export panel or the full-song zip download (removed in 0.1.x): MIDI is downloaded from the piano roll's menu. `tests/app-part-midi.test.js` and `tests/app-pianoroll.test.js` download those files from the built app and decode them; `tests/e2e-journey.test.js` downloads the all-parts file on the production build. `songMidiFiles` is still covered at the data level by `tests/midi-export.test.js`.

## Not done (still open in #29)

* Importing into two DAWs and checking the result by ear and by eye: **manual, not done**.
* The symbolic event contract (pitch bend, voice labels, provenance and correction state per event). Original timing and tempo-map exports exist for the transcribed parts (above); the drum parts are still quantized only.
* ~~The round trip is in the unit and product tests, not yet in the product benchmark (`bench/`) as a scored dimension.~~ Done for the full-song package (next section). Not yet for the piano roll's original-timing and tempo-map files: the Version A records have no transcription, and the one transcribed fixture has no answer key in the benchmark's manifests.
* Comparing exported notes against the answer key is now done (next section). Comparing them with onsets detected in the lined-up WAV, which would also work for recordings with no answer key, is not.
* The quantized package writes straight 16ths and ignores the analysis' swing: on `swing100_Dmin` every hat plays a median 37.5 ms early (next section).
* Real-music fixtures: everything here ran on the synthetic fixtures.

## The round trip as a benchmark dimension (`npm run bench:midi`)

`bench/midi-roundtrip.js` writes the full-song package for every Version A fixture (committed predictions, no browser), reads each file back with `tests/lib/smf.js`, and reports two things apart. It is reported, not gated, and the stored result is `bench/baselines/midi-roundtrip/version-a.*`.

* **Fidelity:** the decoded notes against the internal events the writer was given, within 1 ms with equal pitch. On all 17 exportable fixtures every file matches exactly (15,757 notes, worst onset error 0 ms), and every file's tempo is the export grid's. The package writes no file for a part with no notes: that happens once (`meter_5_4`, snare, 0 internal events). An absent file is recorded, never skipped: with internal events it would be a fidelity failure (shown in the table's "no file" column), and against the answer key it is an empty prediction, so every true event of that part is a miss.
* **Against the answer key:** the decoded notes as a DAW plays them next to the lined-up WAV (tick 0 is bar 1, at audio time `firstDown`), against the generated truth. Matching is one to one within 50 ms: as many pairs as possible, closer pairs first (`tests/bench-midi-roundtrip.test.js`, 23 checks, which fail on a sign flip, on a matcher that takes a true event twice, on a closest-first greedy matcher, and on a scorer that skips a part with no file). This error is the analysis' error, quantization and the grid's error together.
* The three fixtures whose tempo moves (`drift_slow`, `drift_fast`, `tempo_change_step`) are refused by the export gate, so they are listed and not scored. Truth files are checked against their recorded SHA-256 first, and a changed one stops the run.

| Part | fixtures | true events | P | R | F | lowest F | median signed ms | p95 abs ms |
|---|---|---|---|---|---|---|---|---|
| kick | 17 | 2012 | 0.907 | 0.943 | 0.925 | 0.419 (`meter_5_4`) | -1.0 | 4.2 |
| snare or clap | 17 | 1494 | 0.972 | 0.936 | 0.954 | 0 (`meter_5_4`: no snare predicted) | -1.0 | 5.1 |
| hi-hats | 17 | 6702 | 0.997 | 0.672 | 0.802 | 0.507 (`halftime_breakdown`) | -1.2 | 37.6 |
| 808 / bass, onset | 8 | 921 | 0.813 | 0.883 | 0.846 | 0.743 (`lead120_Amin`) | -0.8 | 4.4 |
| 808 / bass, onset and pitch | 8 | 921 | 0.763 | 0.828 | 0.794 | 0.643 (`fast808_142`) | -0.8 | 4.5 |
| hook, onset and pitch | 1 | 150 | 0.949 | 1.000 | 0.974 | 0.974 | -2.7 | 5.7 |

What the numbers say, on synthetic audio only:

* **Timing is good where the grid is right:** the median signed error of every part with matched notes on every fixture is within 5 ms of the truth (most within 3 ms; `meter_3_4` -5.0, `dnb_174` -3.4), and pooled p95 is about 5 ms, with one exception. The exception is the hats of `swing100_Dmin`: the package quantizes to straight 16ths, so the swung hats play a median **37.5 ms early** (still within 50 ms, so F stays 1). That is a real loss in the file, not a scoring artefact.
* **The losses are the analysis', not the writer's:** fidelity is exact everywhere. Hat recall (0.67) is the known hi-hat detection problem: on the time fixtures about 3 of the 8 hats in each bar are found. Kick and snare fall on `meter_3_4` and `meter_5_4` (the analysis reads 4/4 only; on `meter_5_4` it predicts no snare at all, so its 48 true snares are all missed), and the kick on `dnb_174` (read at 87 BPM). The bass is a 4-bar loop repeated, so a bass line that changes after bar 4 loses notes.
* Chords are generated voicings, with nothing in the audio to compare, so they get fidelity only. Only `lead120_Amin` has a melody answer key.

## Per-part MIDI (beside the piano rolls and chords)

`domain.partMidi(a, part, { tempo, section })` writes ONE displayed part with the same `midiBytes` as the package (same grid, tempo, 4/4, same-pitch rules, labels), so there is no second writer.

| Where | Button | Writes |
|---|---|---|
| Notes tab, Top line | MIDI | the 4-bar phrase the piano roll shows (not the song-length repeat the package writes) |
| Notes tab, Bass | MIDI | the displayed 4-bar bass phrase |
| Harmony tab | Chords MIDI · bars x-y | one suggested triad per chord region (or per bar, for older teardowns) in the selected section, from that section's first bar |
| Harmony tab | Copy chord names | text only: `Am \| F G \| C \| G`, bars separated by `\|`, a bar's chords in order, `N.C.` where no chord was found |
| Export | Download the song as MIDI | the full package |

The buttons read the same gate as Export (`exportState`, wrapping `domain.exportGate`): locked until the bar lines are confirmed, locked with a reason when the grid is refused or the result is stale, and nothing on a part button can lift either. Files carry the same honesty labels (rough, quantized, suggested voicings). Checked in `tests/midi-export.test.js` (decoded notes equal the displayed notes) and `tests/app-part-midi.test.js` (the real downloads, the lock, the copied text).

## Tracks with no drums

`domain.noDrumsFound(a)`: no kick and no snare in the main pattern or any section's pattern. It says nothing about vocals or other instruments, so the page never says "instrumental". When true, the Rhythm tab and the Drums overlay button are hidden and one notice says so, with a "Show the drum tools anyway" button (the detector can be wrong, so hiding is never final). Tempo, beat clicks, arrangement, chords and notes are unchanged. Nothing is deleted and the analyzer's output is untouched.

The analyzer's section label "Groove" is its catch-all for a stretch with no clear change. It is kept in the data (Version A predictions are unchanged) but shown as "Whole track", "Steady part" or "Main part".
