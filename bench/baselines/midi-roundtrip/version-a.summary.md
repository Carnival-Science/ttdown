MIDI export round trip (issue #29). Full-song package (quantized), Version A predictions, onset tolerance 50 ms. Reported, not gated.

Fixtures: 20; scored 17; refused by the export gate 3 (drift_slow, drift_fast, tempo_change_step); other 0.

**Fidelity** (decoded file against the internal events, within 1 ms, pitch equal; a part with no notes has no file)

| Part | files | no file (internal events) | internal events | decoded | matched | worst onset ms | tempo = export grid |
|---|---|---|---|---|---|---|---|
| kick | 17 | 0 | 2093 | 2093 | 2093 | 0 | all |
| snare | 16 | 1 (0) | 1440 | 1440 | 1440 | 0 | all |
| hats | 17 | 0 | 4516 | 4516 | 4516 | 0 | all |
| bass | 17 | 0 | 2637 | 2637 | 2637 | 0 | all |
| chords | 17 | 0 | 2190 | 2190 | 2190 | 0 | all |
| hook | 17 | 0 | 2881 | 2881 | 2881 | 0 | all |

**Against the answer key** (what a DAW plays next to the lined-up WAV; pooled over fixtures)

| Part | match | fixtures | true events | P | R | F | mean F per fixture | lowest F | median signed ms | p95 abs ms | worst ms | true events before bar 1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| kick | onset | 17 | 2012 | 0.907 | 0.943 | 0.925 | 0.873 | 0.419 | -1 | 4.2 | 7 | 4 |
| snare | onset | 17 | 1494 | 0.972 | 0.936 | 0.954 | 0.904 | 0 | -1 | 5.1 | 7 | 3 |
| hats | onset | 17 | 6702 | 0.997 | 0.672 | 0.802 | 0.794 | 0.507 | -1.2 | 37.6 | 40.5 | 16 |
| bass | onset | 8 | 921 | 0.813 | 0.883 | 0.846 | 0.858 | 0.743 | -0.8 | 4.4 | 7 | 0 |
| bass | onset + pitch | 8 | 921 | 0.763 | 0.828 | 0.794 | 0.829 | 0.643 | -0.8 | 4.5 | 7 |  |
| hook | onset | 1 | 150 | 0.949 | 1 | 0.974 | 0.974 | 0.974 | -2.7 | 5.7 | 6 | 0 |
| hook | onset + pitch | 1 | 150 | 0.949 | 1 | 0.974 | 0.974 | 0.974 | -2.7 | 5.7 | 6 |  |

**Per fixture** (onset F; bass and hook also onset + pitch)

| Fixture | export | kick | snare | hats | bass | bass note | hook | hook note |
|---|---|---|---|---|---|---|---|---|
| pop127_Amaj | needs-confirmation | 1 (-0.5 ms) | 1 (-0.5 ms) | 0.933 (-0.5 ms) | 0.841 (-0.5 ms) | 0.841 (-0.5 ms) | - | - |
| trap142_Fsmin | needs-confirmation | 0.857 (-0.3 ms) | 1 (-0.3 ms) | 0.968 (-0.3 ms) | 0.857 (-0.3 ms) | 0.787 (-0.3 ms) | - | - |
| house124_Cmin | needs-confirmation | 0.957 (-0.6 ms) | 0.957 (-0.7 ms) | 0.957 (-0.7 ms) | 0.957 (-0.6 ms) | 0.957 (-0.6 ms) | - | - |
| swing100_Dmin | needs-confirmation | 1 (-1.5 ms) | 1 (-1.5 ms) | 1 (-37.5 ms) | 1 (-1.5 ms) | 1 (-1.5 ms) | - | - |
| lead120_Amin | needs-confirmation | 0.971 (-2.9 ms) | 0.971 (-2.9 ms) | 0.904 (-2.9 ms) | 0.743 (-2.9 ms) | 0.743 (-2.9 ms) | 0.974 (-2.7 ms) | 0.974 (-2.7 ms) |
| fast808_142 | needs-confirmation | 1 (-0.3 ms) | 1 (-0.3 ms) | 0.968 (-0.3 ms) | 0.799 (-0.3 ms) | 0.643 (-0.3 ms) | - | - |
| pop127_pad300 | needs-confirmation | 1 (-0.8 ms) | 1 (-0.8 ms) | 0.933 (-0.8 ms) | 0.841 (-0.8 ms) | 0.841 (-0.8 ms) | - | - |
| pop127_pad1200 | needs-confirmation | 0.778 (-2.6 ms) | 0.973 (-2.5 ms) | 0.908 (-2.5 ms) | 0.823 (-2.6 ms) | 0.823 (-2.6 ms) | - | - |
| leading_silence_2s | needs-confirmation | 0.98 (-2.8 ms) | 0.98 (-2.7 ms) | 0.539 (-2.7 ms) | - | - | - | - |
| pickup_1beat | needs-confirmation | 1 (-2.8 ms) | 1 (-2.8 ms) | 0.545 (-2.8 ms) | - | - | - | - |
| pickup_2beats_late | needs-confirmation | 0.98 (-1.5 ms) | 0.99 (-1.5 ms) | 0.539 (-1.5 ms) | - | - | - | - |
| halftime_140 | needs-confirmation | 0.943 (-0.6 ms) | 0.943 (-0.5 ms) | 0.716 (-0.5 ms) | - | - | - | - |
| dnb_174 | needs-confirmation | 0.582 (-3.4 ms) | 0.895 (-3.4 ms) | 0.898 (-3.4 ms) | - | - | - | - |
| drift_slow | refused: tempo-drift | - | - | - | - | - | - | - |
| drift_fast | refused: tempo-changes | - | - | - | - | - | - | - |
| tempo_change_step | refused: tempo-changes | - | - | - | - | - | - | - |
| halftime_breakdown | needs-confirmation | 0.88 (0.3 ms) | 0.873 (0.4 ms) | 0.507 (-0.2 ms) | - | - | - | - |
| meter_3_4 | needs-confirmation | 0.489 (-5 ms) | 0.784 (-5 ms) | 0.971 (-5 ms) | - | - | - | - |
| meter_5_4 | needs-confirmation | 0.419 (-1.8 ms) | 0 | 0.659 (-1.8 ms) | - | - | - | - |
| long_7min | needs-confirmation | 1 (-0.6 ms) | 1 (-0.6 ms) | 0.545 (-0.6 ms) | - | - | - | - |

Synthetic fixtures with exact answers: this measures the export path and the analysis together on generated audio, not accuracy on real music.
