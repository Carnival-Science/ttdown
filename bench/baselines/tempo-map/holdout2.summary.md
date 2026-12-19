**variable-tempo fixtures** (8)

| Candidate | mean beat F | mean off-beat F | mean BPM err | mean Acc1 (committed) | mean Acc1, unknown counted wrong | octave-tolerant, unknown counted wrong | mean coverage | transitions found / truth | missed | extra | worst boundary err s (any transition) | median ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| engine | 0.938 | 0.026 | 2.485 | 0.902 | 0.891 | 0.891 | 0.988 | 11 / 12 | 1 | 3 | 0.01 | 2440 |
| const | 0.548 | 0.113 | 8.48 | 0.522 | 0.457 | 0.457 | 0.875 | 0 / 12 | 12 | 0 | - | 226 |
| dp | 0.983 | 0.001 | 0.207 | 0.993 | 0.976 | 0.976 | 0.982 | 11 / 12 | 1 | 0 | 0.58 | 404 |
| ctf | 0.985 | 0 | 0.201 | 0.992 | 0.979 | 0.979 | 0.987 | 11 / 12 | 1 | 0 | 1.03 | 313 |
| tempogram | 0.94 | 0.018 | 0.84 | 0.932 | 0.932 | 0.932 | 1 | 12 / 12 | 0 | 0 | 1.22 | 241 |

**constant-tempo controls** (4)

| Candidate | mean beat F | mean off-beat F | mean BPM err | mean Acc1 (committed) | mean Acc1, unknown counted wrong | octave-tolerant, unknown counted wrong | mean coverage | transitions found / truth | missed | extra | worst boundary err s (any transition) | median ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| engine | 0.66 | 0.406 | 21.458 | 0.75 | 0.742 | 0.989 | 0.989 | 0 / 0 | 0 | 0 | - | 2409 |
| const | 0.663 | 0.411 | 21.25 | 0.75 | 0.75 | 1 | 1 | 0 / 0 | 0 | 0 | - | 227 |
| dp | 0.663 | 0.411 | 21.25 | 0.75 | 0.75 | 1 | 1 | 0 / 0 | 0 | 0 | - | 317 |
| ctf | 0.663 | 0.411 | 21.25 | 0.75 | 0.75 | 1 | 1 | 0 / 0 | 0 | 0 | - | 315 |
| tempogram | 0.663 | 0.411 | 21.25 | 0.75 | 0.75 | 1 | 1 | 0 / 0 | 0 | 0 | - | 246 |

**By pre-registered group** (docs/TEMPO_SEGMENTATION_RESEARCH.md, "Second holdout")
**upward (H1)** (5)

| Candidate | mean beat F | mean BPM err | Acc1, unknown counted wrong | octave-tolerant, unknown counted wrong | transitions found / truth | missed | extra |
|---|---|---|---|---|---|---|---|
| engine | 0.957 | 1.522 | 0.933 | 0.933 | 8 / 8 | 0 | 1 |
| const | 0.502 | 7.775 | 0.427 | 0.427 | 0 / 8 | 8 | 0 |
| dp | 0.976 | 0.194 | 0.964 | 0.964 | 7 / 8 | 1 | 0 |
| ctf | 0.978 | 0.218 | 0.968 | 0.968 | 7 / 8 | 1 | 0 |
| tempogram | 0.939 | 0.786 | 0.933 | 0.933 | 8 / 8 | 0 | 0 |

**controls (H2)** (4)

| Candidate | mean beat F | mean BPM err | Acc1, unknown counted wrong | octave-tolerant, unknown counted wrong | transitions found / truth | missed | extra |
|---|---|---|---|---|---|---|---|
| engine | 0.66 | 21.457 | 0.742 | 0.989 | 0 / 0 | 0 | 0 |
| const | 0.663 | 21.25 | 0.75 | 1.0 | 0 / 0 | 0 | 0 |
| dp | 0.663 | 21.25 | 0.75 | 1.0 | 0 / 0 | 0 | 0 |
| ctf | 0.663 | 21.25 | 0.75 | 1.0 | 0 / 0 | 0 | 0 |
| tempogram | 0.663 | 21.25 | 0.75 | 1.0 | 0 / 0 | 0 | 0 |

**downward (H3)** (3)

| Candidate | mean beat F | mean BPM err | Acc1, unknown counted wrong | octave-tolerant, unknown counted wrong | transitions found / truth | missed | extra |
|---|---|---|---|---|---|---|---|
| engine | 0.906 | 4.09 | 0.821 | 0.821 | 3 / 4 | 1 | 2 |
| const | 0.625 | 9.42 | 0.507 | 0.507 | 0 / 4 | 4 | 0 |
| dp | 0.996 | 0.23 | 0.995 | 0.995 | 4 / 4 | 0 | 0 |
| ctf | 0.996 | 0.173 | 0.998 | 0.998 | 4 / 4 | 0 | 0 |
| tempogram | 0.942 | 0.93 | 0.929 | 0.929 | 4 / 4 | 0 | 0 |

