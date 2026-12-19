8 tracks (seventh-fixtures-holdout: 8); 3 without a capture (scored as misses). Reader commit 7e268b3, baseline main@2c6a509.

| Reading | Root | Majmin | Sevenths | Seventh recall | False sevenths on triads | Majmin on triads | Change F1 (P / R) |
|---|---|---|---|---|---|---|---|
| audio detector (as captured) | 61.5% | 57.6% | 14.5% | 0.0% (14612 frames) | 0.0% (13014 frames) | 30.8% | 77.2% (95.4% / 64.8%) |
| main reader, Basic Pitch notes | 61.2% | 57.3% | 14.5% | 0.0% (14612 frames) | 0.0% (13014 frames) | 30.8% | 78.1% (100.0% / 64.1%) |
| this branch, Basic Pitch notes | 61.8% | 61.8% | 56.6% | 79.5% (14612 frames) | 0.0% (13014 frames) | 30.8% | 78.7% (100.0% / 64.8%) |
| main reader, exact notes | 61.8% | 58.9% | 14.5% | 0.0% (14612 frames) | 0.0% (13014 frames) | 30.8% | 78.7% (100.0% / 64.8%) |
| this branch, exact notes | 61.8% | 61.8% | 61.8% | 89.4% (14612 frames) | 0.0% (13014 frames) | 30.8% | 78.7% (100.0% / 64.8%) |

| Track | main reader, Basic Pitch notes: root / majmin / sevenths / false 7th | this branch, Basic Pitch notes: root / majmin / sevenths / false 7th | main reader, exact notes: root / majmin / sevenths / false 7th | this branch, exact notes: root / majmin / sevenths / false 7th |
|---|---|---|---|---|
| hol_ii_V_I | 93.6% / 93.6% / 0.0% / – | 99.8% / 99.8% / 56.1% / – | 99.8% / 99.8% / 0.0% / – | 99.8% / 99.8% / 99.8% / – |
| hol_minor_ii_V | 99.9% / 74.9% / 50.0% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% | 99.9% / 81.2% / 50.0% / 0.0% | 99.9% / 99.9% / 99.9% / 0.0% |
| hol_half_bar | 99.8% / 99.8% / 49.9% / 0.0% | 99.8% / 99.8% / 99.8% / 0.1% | 99.8% / 99.8% / 49.9% / 0.0% | 99.8% / 99.8% / 99.8% / 0.1% |
| hol_no_fifth | 99.9% / 99.9% / 0.0% / – | 99.9% / 99.9% / 99.9% / – | 99.9% / 99.9% / 0.0% / – | 99.9% / 99.9% / 99.9% / – |
| hol_open_dom | 99.9% / 99.9% / 0.0% / – | 99.9% / 99.9% / 93.6% / – | 99.9% / 99.9% / 0.0% / – | 99.9% / 99.9% / 99.9% / – |
| hol_passing7 (no capture) | 0.0% / 0.0% / 0.0% / 0.0% | 0.0% / 0.0% / 0.0% / 0.0% | 0.0% / 0.0% / 0.0% / 0.0% | 0.0% / 0.0% / 0.0% / 0.0% |
| hol_subset_root (no capture) | 0.0% / 0.0% / 0.0% / 0.0% | 0.0% / 0.0% / 0.0% / 0.0% | 0.0% / 0.0% / 0.0% / 0.0% | 0.0% / 0.0% / 0.0% / 0.0% |
| hol_triad_scale (no capture) | 0.0% / 0.0% / 0.0% / 0.0% | 0.0% / 0.0% / 0.0% / 0.0% | 0.0% / 0.0% / 0.0% / 0.0% | 0.0% / 0.0% / 0.0% / 0.0% |

- **H1** holds: exact notes, seventh recall 89.4% (main 0.0%); needs above 50% and above main
- **H2** holds: exact notes, root 61.8% (main 61.8%), majmin 61.8% (main 58.9%); needs both no lower
- **H3 (exact notes)** holds: false sevenths on triad frames 0.0% of 13014; needs at most 5%
- **H3 (Basic Pitch notes)** holds: false sevenths on triad frames 0.0% of 13014; needs at most 5%
- **H4** holds: Basic Pitch notes, seventh recall 79.5% (main 0.0%), majmin 61.8% (main 57.3%); needs recall above main and majmin no lower
