# Controlled-render baseline for #36

## STATUS

Private evaluation at `686a720a0c4fdc4166a0b0622e73bd747788dfc6`. Issue #36 remains open. These are real compositions played by a controlled synthesizer. Produced sessions remain unmeasured.

## COMPLETED

Two rehearsal pieces repeated with identical worker notes, app notes, grids, chords and MIDI hashes. Development covered 36 compositions. Two further inputs failed the eight-second UI minimum. Fourteen compositions remain reserved for frozen candidates. Family grouping preceded development inference. Source material and per-track evidence stay private.

## EVIDENCE

The Svelte bench build ran Basic Pitch 1.0.1 on TF.js CPU in Chromium 159.0.8154.6. A six-partial additive voice used 4 ms attack, 100 ms release, mono PCM16 at 44.1 kHz and a 250 ms tail. MIDI tick zero maps to sample zero. Score the MIDI grid through the render tail including initial rests. No score-optimized shifts.

Use maximum-cardinality one-to-one matching from `bench/amt/note-matching.js` and `tests/metrics.js`. Count simultaneous notes separately. Pitch must match exactly within 50 ms of onset. Offset tolerance is the greater of 50 ms and 20% of reference duration.

| Pooled app result | Matches | Reference | Predictions | F1 |
| --- | ---: | ---: | ---: | ---: |
| Onset | 4891 | 4983 | 8741 | 71.3% |
| Onset and pitch | 4696 | 4983 | 8741 | 68.4% |
| Including offset | 2127 | 4983 | 8741 | 31.0% |
| Beat within 70 ms | 1312 | 1713 | 1566 | 80.0% |
| Beat within 20 ms | 1274 | 1713 | 1566 | 77.7% |
| Downbeat within 70 ms | 291 | 454 | 391 | 68.9% |

Pitch precision was 53.7% and recall 94.2%. Of 4,045 extras, 3,079 fell 12, 19, 24, 28 or 31 semitones above a reference active at the prediction or starting within 50 ms. This association alone cannot identify overtones. There were 287 misses.

30/36 BPM estimates landed within 4%, 25/36 within 0.1%. Using the historical 4% window first, there was one half tempo, zero doubles and five other rate errors. Among the 30 remaining tracks, six had beat F1 below 0.5 and two more had downbeat F1 below 0.5 at 70 ms. These are phase screening flags. Drift or sparse coverage can also cause low F1. Across all rates, 12 tracks had no matched downbeats.

Median absolute first-downbeat error was 11.5 ms (mean 222.5). Median absolute cumulative drift was 8.3 ms (mean 732.1), measured as change in indexed beat error over the common prefix. Median integrated processing time was 18.33 s under three concurrent jobs, including 17.48 s median Basic Pitch time.

Independent decoding checked 95 development downloads. Original timing retained all 8,741 app onsets and pitches within 1 ms. Tempo maps were available on 33 tracks and quantization on 26. Tempo-map pitch F1 versus source was 37.4% at file zero and 68.3% at the grid-defined origin. Seventeen maps started over 70 ms before audio zero. DAW import remains unverified.

## RISKS

One timbre, constant 4/4, mostly short excerpts. Written note ends differ from audible releases. Harmony, pickup interpretation and production performance are unknown. Private inputs prevent independent public reproduction. No analyzer change or gate adjustment.

## NEXT STEP

Report paired deltas against the frozen development controls for analysis changes, including coverage and regressions. Investigate rate, beat phase and bar phase separately with the stricter diagnostics alongside historical metrics. Coordinate model and duration work with #24. Obtain aligned mastered and unmastered mixes, stems, MIDI, tempo maps and measured start offsets for #36. Compare stems and mixes on identical references.

## APPROVAL REQUIRED

Independent review before merge. No authorization to release private data.

## HANDOFF TO

Benchmark reviewers should verify matching, origin handling and family separation before candidate evaluation. Reserve the sanity split until candidate settings are fixed.

### Paired timbre rehearsal

The two rehearsal pieces were rendered again at the pinned build with the same velocity, common envelope, peak normalization, timing and sample rate. Only integrated app notes are compared here. The synthetic piano adds stretched partials and frequency-dependent decay. Saw and triangle use up to 32 partials below 19 kHz. Distortion applies tanh at gain four to the saw before the envelope. The octave condition adds a real sine voice 12 semitones above each note and expands the reference accordingly.

| Sound | Hits / authored | Extras | Precision | Recall | Pitch F1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original six-partial control | 250/252 | 169 | 59.7% | 99.2% | 74.5% |
| Sine | 228/252 | 36 | 86.4% | 90.5% | 88.4% |
| Triangle | 221/252 | 33 | 87.0% | 87.7% | 87.4% |
| Synthetic piano | 252/252 | 69 | 78.5% | 100% | 88.0% |
| Saw | 241/252 | 62 | 79.5% | 95.6% | 86.8% |
| Distorted saw | 244/252 | 37 | 86.8% | 96.8% | 91.6% |
| Genuine octave doubles | 372/504 | 91 | 80.3% | 73.8% | 76.9% |

Timbre matters, but extras persist on sine and distortion reduced extras versus saw. The six-partial control appears particularly difficult. Avoid inferring a monotonic relationship or deleting octaves. The same 140 BPM reference returned 140 on sine, 91.3 on saw and 93.3 on distorted saw. Include timbre sensitivity in the timing investigation. These two known pieces cannot establish unseen performance.
