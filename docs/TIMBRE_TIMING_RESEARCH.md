# Tempo, beat phase and bar phase across sounds

## STATUS

Research for [#36](https://github.com/Carnival-Science/ttdown/issues/36), following [#57](https://github.com/Carnival-Science/ttdown/issues/57). No production or gate changes. No sanity-set evaluation. The implementation below is a proposal.

## COMPLETED

Replayed the 140 BPM rehearsal, then paired each of the 36 frozen development compositions with six renders. The rehearsal is outside the development totals. The repeated sounds are correlated observations of 36 compositions. Keep them together in any resampling or split.

## EVIDENCE

### Where the 140 BPM result changes

The first decision already differs. The table gives raw scores from the engine scan, comparable **within each row**, and matched events for automatic analysis. The reference spans 65 beats and 17 bar starts.

| Sound | 93.25 | 139.75 | 140 | Winning seed → output BPM | Beat hits at 20 ms | Downbeat hits at 70 ms |
|---|---:|---:|---:|---|---:|---:|
| Sine | 1.061 | 1.285 | 1.231 | 139.75 → 140 | 64 | 17 |
| Saw | .890 | .819 | .781 | 93.25 → 91.3 | 20 | 2 |
| Distorted saw | .658 | .446 | .425 | 93.25 → 93.3 | 16 | 2 |

The full-band onset envelope is detrended positive spectral flux on log magnitudes. At 22050 Hz and 256 samples per hop, a quarter at 140 is about 37 frames and a dotted quarter about 55. Normalizing lagged dot products by zero-lag energy gives .523/.634 for sine, .297/.530 for saw and .145/.377 for distorted saw at those lags. The longer lag wins even for sine. The final ranking also depends on multiples, subdivisions and the rate prior.

1. The scan in [engine.js](../src/engine.js) runs from 70 through 180 BPM in quarter-BPM steps. For beat lag L, it sums autocorrelation at kL weighted by 1/k for k = 1…4, plus half the score at L/2 and a quarter at L/4, with a log-rate prior centered on 125 BPM.
2. On saw the high band alone favors 139.75 while low and mid favor 92.5 and 93. On distorted saw all four bands favor roughly 93. Even the normalized low/mid/high envelope used later favors the slower rate on sine when put through this same scan. A universal swap of onset envelopes would lose evidence.
3. Dynamic programming penalizes deviations from the winning interval. The constant fit searches only a narrow neighborhood (at most ±2.9 BPM), so a seed at 93.25 cannot reach 140. All three automatic runs kept the dynamic tracker. The reported rate is refined from intervals within 15% of the median when the resulting rate is within 3 BPM of the seed. This explains why 91.3 is not the original periodicity peak.
4. Both saw grids have 40 beats and start around 647 ms. Supplying the authored rate recovered 65/65 beats at 20 ms and 17/17 downbeats for both. First downbeats were 5 and 2 ms late respectively. This supports a competing three-eighth-note pulse for these renders. It does not establish the intended meter of arbitrary audio.

### Measurement contract

Use the [frozen controls](CONTROLLED_RENDER_BASELINE.md) and unchanged engine sources at 64f0e1e. For each development MIDI, keep pitch, onset, offset, velocity, envelope, audio origin and duration fixed. Compare the additive baseline, sine, triangle, synthetic piano, saw and distorted saw described in the rehearsal. Exclude octave doubling because it changes the authored notes. Use mono 44100 Hz PCM16. Score from sample zero through the tail, including initial silence.

Call the shared engine's analyzeDecoded twice per input, first automatic, then with the exact MIDI quarter rate in forced.bpm. Supply no bar shift. Local in-memory instrumentation records the candidate scan, onset bands and tracker decisions. Replay the same scan separately on the detrended bands. The extra band scans are outside the reported engine times. No Basic Pitch, UI, rendering or decoding cost is included. Timings are elapsed on a Ryzen 5 7600X with four concurrent Node workers. Cache state and order can affect small differences.

Apply maximum-cardinality matching from tests/metrics.js. Pool counts before computing F1. Strict rate means relative error ≤0.1%. Historical rate and ratio categories use ±4% relative to the respective target. Measure absolute first-downbeat error from MIDI zero. Absolute cumulative drift is the change in signed error from first to last indexed beat of the common prefix, taken in magnitude. Missing pulses can inflate this diagnostic. A precise rate does not imply the right phase.

### Paired development results

F1 columns are percentages, automatic / supplied. Strict and historical counts measure automatic BPM out of 36. Supplied BPM is correct by construction.

| Sound | Within 0.1% | Within 4% | Beat 20 ms | Beat 70 ms | Downbeat 70 ms |
|---|---:|---:|---:|---:|---:|
| Additive | 25 | 30 | 77.71 / 90.70 | 80.02 / 90.99 | 68.88 / 77.01 |
| Sine | 27 | 31 | 74.19 / 86.87 | 77.30 / 87.69 | 59.07 / 72.03 |
| Triangle | 27 | 29 | 74.43 / 85.31 | 77.55 / 85.66 | 60.55 / 68.18 |
| Synthetic piano | 26 | 29 | 80.37 / 91.87 | 82.09 / 92.75 | 64.11 / 73.36 |
| Saw | 26 | 29 | 80.58 / 93.28 | 83.82 / 93.98 | 65.95 / 73.42 |
| Distorted saw | 16 | 26 | 66.58 / 82.20 | 72.82 / 89.42 | 53.87 / 68.79 |
| All 216 | 147 | 174 | 75.68 / 88.37 | 78.96 / 90.09 | 62.12 / 72.13 |

**Tempo.** Only 14/36 met strict accuracy on all six sounds. Seven never did. Among 42 historical misses, 27 landed near two-thirds tempo across seven compositions, ten near half, none near double and five elsewhere. All 27 two-thirds cases already had a two-thirds seed. One composition exceeded the 180 BPM search ceiling. Worst absolute relative error was 57.1%.

**Band evidence.** Within 4% the initial full-band scan got 174/216, versus 88 low, 162 mid, 169 upper mid, 173 high and 162 using the normalized tracker blend. The boundaries were approximately 150 Hz, 2 kHz and 5 kHz. High alone rescued nine full-band misses and lost ten successes. These are diagnostic seed scores before tracking.

**Beat placement.** Even with the rate supplied, 29 renders scored below 0.5 beat F1 at 70 ms. At 20 ms, locking improved 65, tied 138 and worsened 13. On the 147 already within 0.1%, the lock moved 20 ms F1 from 89.16 to 92.26%, while downbeat F1 moved from 74.08 to 74.01%. The lock also imposes a constant grid with fitted phase. Its effect cannot be attributed solely to rate correction.

**Bar placement.** Zero downbeat hits occurred on 67 automatic renders including 20 empty downbeat grids. With BPM supplied, 51 had zero hits, including six empty grids. Of 185 locked renders with beat F1 at least 0.90 at 70 ms, 24 had zero downbeat hits. One had no downbeat predictions and 23 placed bars incorrectly. These are failures against written MIDI bars. Some musical accents may permit other readings.

| Absolute error or elapsed time | Auto median | Auto worst | Supplied median | Supplied worst |
|---|---:|---:|---:|---:|
| First downbeat anchor, ms | 14 | 1346 | 9 | 1140 |
| Indexed cumulative drift, ms | 9.1 | 19388 | 5.0 | 304 |
| Engine time, ms | 841 | 4207 | 851 | 4076 |

The first anchor is the engine's firstDown field, which can be present without a tracked downbeat list. The extreme drift includes metrical mismatch. Do not read it as clock instability.

## RISKS

A symmetric PCM conversion (sample divided by 32768) changed one reported tempo across 216 renders compared with Chromium-compatible scaling. For the primary run multiply by the float32 reciprocal of 32768 for negative samples and 32767 otherwise, then round to float32. Verified sample equality on the discrepant input. All 36 original control grids and six paired rehearsal grids reproduced browser BPM, beat and downbeat arrays exactly. The expanded variants were engine replays. No private inputs are distributed.

These constant-tempo controls cannot validate transitions, mastered audio or ambiguous pickups. The private development set has been inspected repeatedly. Do not infer unseen performance.

## NEXT STEP

1. Prototype **offline** candidate comparison in bench/tempo. Keep the existing winner and local peaks near 3/2 and 2/3 of it alongside half and double alternatives. Include reverse cases so the experiment can expose mistaken promotions. Never multiply every slow result by 1.5.
2. Reuse the overlapping local comb evidence from [#57 research](TEMPO_SEGMENTATION_RESEARCH.md). Compare phase continuity and support across independent windows and bands, withholding windows from fitting when scoring. Keep the original winner on weak or conflicting evidence. Test constant-rate alternatives before introducing splits. The segmentation research found spurious metrical changes on steady material.
3. Evaluate beat phase independently at fixed rate. On well-aligned beats compare the four bar rotations using existing accents and repeated phrase boundaries. Count absent grids separately. Keep changes isolated to distinguish rate selection from phase and bar effects.
4. Before using any sanity data, freeze candidate code and acceptance criteria. Proposed development requirements are gains in strict rate and 20 ms beat F1, no pooled 70 ms beat or downbeat loss, fewer two-thirds failures, and review of every new rate miss and worst drift regression. Report by composition, sound and runtime. Require existing synthetic, parity and variable-tempo controls to pass. Keep the sanity run for a single frozen comparison.

## APPROVAL REQUIRED

Review the proposed experiment before production changes. Independent review before merge.

## HANDOFF TO

Timing and benchmark maintainers. Start with the offline candidate comparison. Model and harmonic filtering remain with #24.
