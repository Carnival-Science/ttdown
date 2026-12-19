/* Seventh-chord scoring against an exact chord answer (pure functions; tested by tests/amt-seventh-scoring.test.js; the CLI is
 * bench/amt/seventh-bench.js). Research for #26, not a gate.
 *
 * A reading is a list of regions { t0, t1, c } with the app's chord names ("C", "Cm", "Cdim", "Cdim7", "Caug", "C7", "Cmaj7", "Cm7",
 * "Cm7b5", "–" for no chord). The answer is a .lab: [{ t0, t1, label }] with Harte-style labels ("C:maj", "A:min", "G:7", "C:maj7",
 * "D:min7", "B:hdim7", "F#:dim", "F#:dim7", "C:aug", "N").
 *
 * Scored on 10 ms frames from the first labelled chord's start to the last one's end. EVERY frame stays in the denominator: a frame with no
 * region, a "–" region, a name the parser does not know, or no reading at all (null) is a miss, never left out (the #77 lesson).
 *   root       the reading's root is the answer's root (any quality)
 *   majmin     root and TRIAD class, both sides reduced to their triad (7, maj7 -> maj; min7 -> min; hdim7, dim7 -> dim; aug stays aug),
 *              so a triad answer on a seventh chord is not marked wrong here
 *   sevenths   root and the exact quality in the seventh vocabulary (maj, min, dim, aug, 7, maj7, min7, hdim7, dim7)
 *   seventh recall    over the answer's SEVENTH frames: the sevenths test
 *   false seventh     over the answer's TRIAD frames: the reading names any chord with a seventh (any root)
 *   triad on triads   over the answer's TRIAD frames: majmin (what the reading did to the chords that have no seventh)
 *   confusion  answer quality -> reading quality, in frames (quality only, "N" for no chord or an unknown name)
 *   changes    chord-change F1 within +-tol s (150 ms), maximum-cardinality one-to-one (tests/metrics.js); a change is where the label (the
 *              reading's chord name) differs from the previous one; the answer's first chord is not a change, and neither is a reading
 *              change within tol of the answer's start. Regions per bar need the bar length (barSec). */
"use strict";
const metrics = require("../../tests/metrics");
const PC = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
const APP_Q = { "": "maj", m: "min", dim: "dim", dim7: "dim7", aug: "aug", "7": "7", maj7: "maj7", m7: "min7", m7b5: "hdim7" };
const HARTE_Q = { maj: "maj", min: "min", dim: "dim", dim7: "dim7", aug: "aug", "7": "7", maj7: "maj7", min7: "min7", hdim7: "hdim7" };
const TRIAD = { maj: "maj", min: "min", dim: "dim", aug: "aug", "7": "maj", maj7: "maj", min7: "min", hdim7: "dim", dim7: "dim" };
const HAS7 = q => q === "7" || q === "maj7" || q === "min7" || q === "hdim7" || q === "dim7";
/** An app chord name or a Harte label as { root, q } (q in the seventh vocabulary), or null for no chord / a name this does not know. */
function parse(name) {
  if (!name || name === "–" || name === "N" || name === "X") return null; let m = /^([A-G][#b]?):([a-z0-9]+)$/.exec(name);
  if (m) return m[1] in PC && m[2] in HARTE_Q ? { root: PC[m[1]], q: HARTE_Q[m[2]] } : null;
  m = /^([A-G]#?)(m7b5|maj7|m7|dim7|dim|aug|m|7)?$/.exec(name); return m ? { root: PC[m[1]], q: APP_Q[m[2] || ""] } : null;
}
function readLab(text) { return text.trim().split(/\r?\n/).filter(Boolean).map(r => { const [a, b, l] = r.split("\t"); return { t0: +a, t1: +b, label: l }; }); }
/** Changes: the start of each span whose label differs from the one before (spans in time order; "–"/"N" spans are not chords). */
function changes(spans, key) { const out = []; let prev; for (const s of spans) { const k = key(s); if (k === null) { prev = null; continue; } if (prev !== undefined && k !== prev) out.push(s.t0); prev = k; } return out; }
function score(regions, lab, opts = {}) {
  const step = opts.step || 0.01, tol = opts.tol || 0.15, R = (regions || []).slice().sort((x, y) => x.t0 - y.t0);
  const T0 = lab[0].t0, T1 = lab[lab.length - 1].t1; let ri = 0, li = 0;
  const c = { n: 0, root: 0, majmin: 0, sevenths: 0, n7: 0, rec7: 0, n3: 0, false7: 0, tri3: 0, confusion: {} };
  for (let t = T0 + step / 2; t < T1; t += step) {
    while (li < lab.length - 1 && t >= lab[li].t1) li++; const L = lab[li]; if (!(t >= L.t0 && t < L.t1)) continue;   // a gap in the answer is not scored
    const A = parse(L.label); if (!A) continue;   // an "N" answer span is outside the chord vocabulary scored here (none in the fixtures)
    while (ri < R.length - 1 && t >= R[ri].t1) ri++; const reg = R[ri] && t >= R[ri].t0 && t < R[ri].t1 ? R[ri] : null, P = reg ? parse(reg.c) : null;
    c.n++; const okRoot = !!P && P.root === A.root, okTri = okRoot && TRIAD[P.q] === TRIAD[A.q], ok7 = okRoot && P.q === A.q;
    if (okRoot) c.root++; if (okTri) c.majmin++; if (ok7) c.sevenths++;
    if (HAS7(A.q)) { c.n7++; if (ok7) c.rec7++; } else { c.n3++; if (P && HAS7(P.q)) c.false7++; if (okTri) c.tri3++; }
    const ck = `${A.q}>${P ? P.q : "N"}`; c.confusion[ck] = (c.confusion[ck] || 0) + 1;
  }
  const refCh = changes(lab, s => { const p = parse(s.label); return p ? `${p.root}:${p.q}` : null; });
  const estCh = changes(R, s => (parse(s.c) ? s.c : null)).filter(t => t > T0 + tol && t < T1);
  const hit = metrics.match(estCh, refCh, tol).length, P = estCh.length ? hit / estCh.length : 0, Rc = refCh.length ? hit / refCh.length : 0;
  const bars = opts.barSec ? (T1 - T0) / opts.barSec : null;
  return { frames: c.n, root: c.root / c.n, majmin: c.majmin / c.n, sevenths: c.sevenths / c.n,
    seventhFrames: c.n7, seventhRecall: c.n7 ? c.rec7 / c.n7 : null, triadFrames: c.n3, falseSeventh: c.n3 ? c.false7 / c.n3 : null, triadOnTriads: c.n3 ? c.tri3 / c.n3 : null,
    counts: { root: c.root, majmin: c.majmin, sevenths: c.sevenths, rec7: c.rec7, false7: c.false7, tri3: c.tri3 },
    changes: { ref: refCh.length, est: estCh.length, hit, P, R: Rc, F: P + Rc ? 2 * P * Rc / (P + Rc) : 0, perBar: bars ? estCh.length / bars : null },
    confusion: c.confusion };
}
/** Pooled over tracks: frame-weighted, from the stored counts (never an average of percentages). */
function pool(results) {
  const s = { frames: 0, root: 0, majmin: 0, sevenths: 0, n7: 0, rec7: 0, n3: 0, false7: 0, tri3: 0, ref: 0, est: 0, hit: 0 };
  for (const r of results) { s.frames += r.frames; s.root += r.counts.root; s.majmin += r.counts.majmin; s.sevenths += r.counts.sevenths; s.n7 += r.seventhFrames; s.rec7 += r.counts.rec7;
    s.n3 += r.triadFrames; s.false7 += r.counts.false7; s.tri3 += r.counts.tri3; s.ref += r.changes.ref; s.est += r.changes.est; s.hit += r.changes.hit; }
  const P = s.est ? s.hit / s.est : 0, R = s.ref ? s.hit / s.ref : 0;
  return { tracks: results.length, frames: s.frames, root: s.root / s.frames, majmin: s.majmin / s.frames, sevenths: s.sevenths / s.frames,
    seventhFrames: s.n7, seventhRecall: s.n7 ? s.rec7 / s.n7 : null, triadFrames: s.n3, falseSeventh: s.n3 ? s.false7 / s.n3 : null, triadOnTriads: s.n3 ? s.tri3 / s.n3 : null,
    changes: { ref: s.ref, est: s.est, hit: s.hit, P, R, F: P + R ? 2 * P * R / (P + R) : 0 } };
}
module.exports = { parse, readLab, score, pool, TRIAD, HAS7 };
