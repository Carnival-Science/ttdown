8 tracks (seventh-fixtures-holdout: 8); 0 without a capture (scored as misses). Reader commit 7e268b3, baseline main@2c6a509.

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

- **H1** holds: exact notes, seventh recall 99.4% (main 0.0%); needs above 50% and above main
- **H2** holds: exact notes, root 99.3% (main 99.3%), majmin 99.3% (main 96.4%); needs both no lower
- **H3 (exact notes)** holds: false sevenths on triad frames 0.6% of 13014; needs at most 5%
- **H3 (Basic Pitch notes)** holds: false sevenths on triad frames 0.0% of 13014; needs at most 5%
- **H4** holds: Basic Pitch notes, seventh recall 84.4% (main 0.0%), majmin 99.3% (main 94.8%); needs recall above main and majmin no lower
