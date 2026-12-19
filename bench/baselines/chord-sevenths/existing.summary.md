22 tracks (synthetic: 8, arrangement-fixtures: 2, time-fixtures: 12); 0 without a capture (scored as misses). Reader commit 7e268b3, baseline main@2c6a509.

| Reading | Root | Majmin | Sevenths | Seventh recall | False sevenths on triads | Majmin on triads | Change F1 (P / R) |
|---|---|---|---|---|---|---|---|
| audio detector (as captured) | 97.8% | 97.8% | 97.8% | – (0 frames) | 0.0% (178685 frames) | 97.8% | 97.8% (97.2% / 98.4%) |
| main reader, Basic Pitch notes | 95.9% | 95.9% | 95.9% | – (0 frames) | 0.0% (178685 frames) | 95.9% | 93.9% (94.0% / 93.8%) |
| this branch, Basic Pitch notes | 95.9% | 95.9% | 95.9% | – (0 frames) | 0.0% (178685 frames) | 95.9% | 93.9% (94.0% / 93.8%) |

| Track | main reader, Basic Pitch notes: root / majmin / sevenths / false 7th | this branch, Basic Pitch notes: root / majmin / sevenths / false 7th |
|---|---|---|
| pop127_Amaj | 91.8% / 91.8% / 91.8% / 0.0% | 91.8% / 91.8% / 91.8% / 0.0% |
| trap142_Fsmin | 83.8% / 83.8% / 83.8% / 0.0% | 83.8% / 83.8% / 83.8% / 0.6% |
| house124_Cmin | 99.1% / 99.1% / 99.1% / 0.0% | 99.1% / 99.1% / 99.1% / 0.0% |
| swing100_Dmin | 96.5% / 96.5% / 96.5% / 0.0% | 96.5% / 96.5% / 96.5% / 0.0% |
| lead120_Amin | 99.9% / 99.9% / 99.9% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% |
| fast808_142 | 99.6% / 99.6% / 99.6% / 0.0% | 99.6% / 99.6% / 99.6% / 0.0% |
| pop127_pad300 | 92.8% / 92.8% / 92.8% / 0.0% | 92.8% / 92.8% / 92.8% / 0.0% |
| pop127_pad1200 | 84.7% / 84.7% / 84.7% / 0.0% | 84.7% / 84.7% / 84.7% / 0.0% |
| arrangement_constant | 85.8% / 85.8% / 85.8% / 0.0% | 85.8% / 85.8% / 85.8% / 0.0% |
| arrangement_drift | 85.2% / 85.2% / 85.2% / 0.0% | 85.2% / 85.2% / 85.2% / 0.0% |
| leading_silence_2s | 99.9% / 99.9% / 99.9% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% |
| pickup_1beat | 100.0% / 100.0% / 100.0% / 0.0% | 100.0% / 100.0% / 100.0% / 0.0% |
| pickup_2beats_late | 99.8% / 99.8% / 99.8% / 0.0% | 99.8% / 99.8% / 99.8% / 0.0% |
| halftime_140 | 99.8% / 99.8% / 99.8% / 0.0% | 99.8% / 99.8% / 99.8% / 0.0% |
| dnb_174 | 99.8% / 99.8% / 99.8% / 0.0% | 99.8% / 99.8% / 99.8% / 0.0% |
| drift_slow | 99.9% / 99.9% / 99.9% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% |
| drift_fast | 99.9% / 99.9% / 99.9% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% |
| tempo_change_step | 98.3% / 98.3% / 98.3% / 0.0% | 98.3% / 98.3% / 98.3% / 0.0% |
| halftime_breakdown | 99.9% / 99.9% / 99.9% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% |
| meter_3_4 | 99.9% / 99.9% / 99.9% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% |
| meter_5_4 | 99.9% / 99.9% / 99.9% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% |
| long_7min | 99.2% / 99.2% / 99.2% / 0.0% | 99.2% / 99.2% / 99.2% / 0.0% |

- **H3 (Basic Pitch notes)** holds: false sevenths on triad frames 0.0% of 178685; needs at most 5%
- **H5** holds: existing songs, Basic Pitch notes: root 95.9% (main 95.9%), majmin 95.9% (main 95.9%), false sevenths 0.0% (main 0.0%); needs root and majmin no lower, false sevenths at most 5%
