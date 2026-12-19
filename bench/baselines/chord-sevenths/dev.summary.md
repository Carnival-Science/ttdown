8 tracks (seventh-fixtures-dev: 8); 0 without a capture (scored as misses). Reader commit 7e268b3, baseline main@2c6a509.

| Reading | Root | Majmin | Sevenths | Seventh recall | False sevenths on triads | Majmin on triads | Change F1 (P / R) |
|---|---|---|---|---|---|---|---|
| audio detector (as captured) | 98.2% | 96.1% | 42.8% | 0.0% (15712 frames) | 0.0% (11827 frames) | 99.7% | 97.3% (95.5% / 99.2%) |
| main reader, Basic Pitch notes | 96.1% | 96.1% | 42.7% | 0.0% (15712 frames) | 0.0% (11827 frames) | 99.5% | 98.4% (98.4% / 98.4%) |
| this branch, Basic Pitch notes | 98.7% | 98.7% | 97.8% | 96.5% (15712 frames) | 0.0% (11827 frames) | 99.5% | 94.2% (93.1% / 95.3%) |
| main reader, exact notes | 99.4% | 96.7% | 42.4% | 0.0% (15712 frames) | 0.0% (11827 frames) | 98.8% | 96.1% (96.1% / 96.1%) |
| this branch, exact notes | 99.4% | 99.4% | 99.4% | 99.9% (15712 frames) | 0.5% (11827 frames) | 98.8% | 96.1% (96.1% / 96.1%) |

| Track | main reader, Basic Pitch notes: root / majmin / sevenths / false 7th | this branch, Basic Pitch notes: root / majmin / sevenths / false 7th | main reader, exact notes: root / majmin / sevenths / false 7th | this branch, exact notes: root / majmin / sevenths / false 7th |
|---|---|---|---|---|
| dev_ii_V_I | 99.8% / 99.8% / 0.0% / – | 99.8% / 99.8% / 99.8% / – | 99.8% / 99.8% / 0.0% / – | 99.8% / 99.8% / 99.8% / – |
| dev_minor_ii_V | 75.0% / 75.0% / 50.0% / 0.0% | 95.2% / 95.2% / 95.2% / 0.1% | 99.9% / 81.2% / 50.0% / 0.0% | 99.9% / 99.9% / 99.9% / 0.1% |
| dev_half_bar | 99.7% / 99.7% / 49.9% / 0.0% | 99.7% / 99.7% / 99.7% / 0.0% | 99.7% / 99.7% / 49.9% / 0.0% | 99.7% / 99.7% / 99.7% / 0.0% |
| dev_no_fifth | 99.8% / 99.8% / 0.0% / – | 96.7% / 96.7% / 96.7% / – | 99.8% / 99.8% / 0.0% / – | 99.8% / 99.8% / 99.8% / – |
| dev_open_dom | 99.9% / 99.9% / 0.0% / – | 99.9% / 99.9% / 93.7% / – | 99.9% / 99.9% / 0.0% / – | 99.9% / 99.9% / 99.9% / – |
| dev_passing7 | 99.8% / 99.8% / 99.8% / 0.0% | 99.8% / 99.8% / 99.8% / 0.0% | 97.6% / 97.6% / 97.6% / 0.0% | 97.6% / 97.6% / 97.6% / 0.0% |
| dev_subset_root | 99.8% / 99.8% / 49.9% / 0.0% | 99.8% / 99.8% / 99.8% / 0.1% | 98.3% / 98.3% / 48.3% / 0.0% | 98.3% / 98.3% / 98.3% / 3.2% |
| dev_triad_scale | 98.4% / 98.4% / 98.4% / 0.0% | 98.4% / 98.4% / 98.4% / 0.0% | 100.0% / 100.0% / 100.0% / 0.0% | 100.0% / 100.0% / 100.0% / 0.0% |

- **H1** holds: exact notes, seventh recall 99.9% (main 0.0%); needs above 50% and above main
- **H2** holds: exact notes, root 99.4% (main 99.4%), majmin 99.4% (main 96.7%); needs both no lower
- **H3 (exact notes)** holds: false sevenths on triad frames 0.5% of 11827; needs at most 5%
- **H3 (Basic Pitch notes)** holds: false sevenths on triad frames 0.0% of 11827; needs at most 5%
- **H4** holds: Basic Pitch notes, seventh recall 96.5% (main 0.0%), majmin 98.7% (main 96.1%); needs recall above main and majmin no lower
