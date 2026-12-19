/* bench/amt/seventh-scoring.js on hand-made readings with known scores (#26):
 *   1. names and Harte labels parse to root and quality; unknown names are null
 *   2. a perfect reading scores 1 everywhere, with no false sevenths
 *   3. a triad-only reading of seventh chords: right root and right triad (majmin 1), sevenths and seventh recall 0
 *   4. no reading at all, an empty one, "–" and an unknown name are misses that stay in the denominator
 *   5. a seventh read on a triad answer is a false seventh, and still right on majmin
 *   6. a wrong root is wrong everywhere; Am7 read for C is a false seventh with the wrong root
 *   7. chord changes: exact, 100 ms late (within 150 ms), 200 ms late (outside), and a reading change at the start is not counted
 *   8. pooling weights by frames, not by track
 *   9. the stored results (bench/baselines/chord-sevenths): each committed summary is what seventh-summary.js writes from its JSON today, and
 *      every table row of the holdout, dev and existing-song summaries appears in docs/CHORDS.md, so the docs cannot drift from the stored figures */
"use strict";
const S = require("../bench/amt/seventh-scoring"), fs = require("node:fs");
let pass = 0, fail = 0; const check = (ok, msg) => { if (ok) pass++; else { fail++; console.error("FAIL: " + msg); } };
const near = (x, y) => Math.abs(x - y) < 1e-9;
const lab = [{ t0: 0, t1: 2, label: "D:min7" }, { t0: 2, t1: 4, label: "G:7" }, { t0: 4, t1: 6, label: "C:maj7" }, { t0: 6, t1: 8, label: "C:maj" }];
const reg = names => names.map((c, i) => ({ t0: 2 * i, t1: 2 * i + 2, c }));
{ const p = S.parse; check(JSON.stringify([p("C"), p("Cm"), p("C#m7b5"), p("Cmaj7"), p("Cm7"), p("G7"), p("F#dim7"), p("Bdim"), p("Caug")].map(x => x.root + x.q)) === JSON.stringify(["0maj", "0min", "1hdim7", "0maj7", "0min7", "7" + "7", "6dim7", "11dim", "0aug"]), "1: app names");
  check(JSON.stringify([p("C:maj"), p("A:min"), p("G:7"), p("B:hdim7"), p("Eb:maj7"), p("F#:min7")].map(x => x.root + x.q)) === JSON.stringify(["0maj", "9min", "77", "11hdim7", "3maj7", "6min7"]), "1: Harte labels");
  check(p("–") === null && p("N") === null && p("Csus4") === null && p("C:sus4") === null && p("") === null && p(undefined) === null, "1: no chord and unknown names are null"); }
{ const r = S.score(reg(["Dm7", "G7", "Cmaj7", "C"]), lab);
  check(r.frames === 800 && r.root === 1 && r.majmin === 1 && r.sevenths === 1 && r.seventhRecall === 1 && r.falseSeventh === 0 && r.triadOnTriads === 1, `2: perfect (${JSON.stringify(r)})`);
  check(r.seventhFrames === 600 && r.triadFrames === 200, "2: 600 seventh frames, 200 triad frames"); }
{ const r = S.score(reg(["Dm", "G", "C", "C"]), lab);
  check(r.root === 1 && r.majmin === 1 && near(r.sevenths, 0.25) && r.seventhRecall === 0 && r.falseSeventh === 0, `3: triads for sevenths (${r.root} ${r.majmin} ${r.sevenths} ${r.seventhRecall})`);
  check(r.confusion["min7>min"] === 200 && r.confusion["7>maj"] === 200 && r.confusion["maj7>maj"] === 200, "3: confusion counts"); }
{ for (const [what, R] of [["null", null], ["empty", []], ["no chord", reg(["–", "–", "–", "–"])], ["unknown names", reg(["Dsus4", "Gsus4", "C6", "C6"])]]) {
    const r = S.score(R, lab); check(r.frames === 800 && r.root === 0 && r.majmin === 0 && r.sevenths === 0 && r.seventhRecall === 0 && r.triadOnTriads === 0, `4: ${what} is all misses, denominator 800 (${r.frames}, ${r.root})`); }
  const r = S.score([{ t0: 0, t1: 4, c: "Dm7" }], lab); check(r.frames === 800 && near(r.root, 0.25), `4: a reading that stops early: the rest is missed (${r.root})`); }
{ const r = S.score(reg(["Dm7", "G7", "Cmaj7", "Cmaj7"]), lab); check(r.falseSeventh === 1 && r.triadOnTriads === 1 && near(r.sevenths, 0.75), `5: Cmaj7 for C is a false seventh (${r.falseSeventh})`); }
{ const r = S.score(reg(["Dm7", "G7", "Cmaj7", "Am7"]), lab); check(near(r.root, 0.75) && r.falseSeventh === 1 && r.triadOnTriads === 0, `6: Am7 for C: wrong root, false seventh (${r.root} ${r.falseSeventh})`);
  const w = S.score(reg(["Fmaj7", "G7", "Cmaj7", "C"]), lab); check(near(w.root, 0.75) && near(w.majmin, 0.75) && near(w.seventhRecall, 2 / 3), "6: Fmaj7 for Dm7 is wrong on root, triad and seventh"); }
{ const ex = S.score(reg(["Dm7", "G7", "Cmaj7", "C"]), lab, { barSec: 2 }); check(ex.changes.ref === 3 && ex.changes.est === 3 && ex.changes.F === 1 && ex.changes.perBar === 0.75, `7: exact changes (${JSON.stringify(ex.changes)})`);
  const shift = d => [{ t0: 0, t1: 2 + d, c: "Dm7" }, { t0: 2 + d, t1: 4 + d, c: "G7" }, { t0: 4 + d, t1: 6 + d, c: "Cmaj7" }, { t0: 6 + d, t1: 8, c: "C" }];
  check(S.score(shift(0.1), lab).changes.F === 1, "7: 100 ms late is within 150 ms"); check(S.score(shift(0.2), lab).changes.F === 0, "7: 200 ms late is not");
  const st = S.score([{ t0: 0, t1: 0.05, c: "C" }, ...reg(["Dm7", "G7", "Cmaj7", "C"]).map((x, i) => i ? x : { ...x, t0: 0.05 })], lab); check(st.changes.est === 3, `7: a change 50 ms after the start is not counted (${st.changes.est})`);
  const same = S.score([{ t0: 0, t1: 1, c: "Dm7" }, { t0: 1, t1: 2, c: "Dm7" }, ...reg(["Dm7", "G7", "Cmaj7", "C"]).slice(1)], lab); check(same.changes.est === 3, "7: two equal regions in a row are one chord, no change"); }
{ const a = S.score(reg(["Dm7", "G7", "Cmaj7", "C"]), lab), b = S.score([{ t0: 0, t1: 2, c: "C" }], [{ t0: 0, t1: 2, label: "D:min7" }]), p = S.pool([a, b]);
  check(p.frames === 1000 && near(p.root, 0.8) && near(p.seventhRecall, 600 / 800), `8: pooled by frames (${p.root} ${p.seventhRecall})`); }
{ const path = require("node:path"), { execFileSync } = require("node:child_process"), ROOT = path.resolve(__dirname, ".."), B = path.join(ROOT, "bench", "baselines", "chord-sevenths"), doc = fs.readFileSync(path.join(ROOT, "docs", "CHORDS.md"), "utf8");
  for (const f of ["existing", "dev", "holdout", "holdout-incomplete"]) {
    const out = execFileSync(process.execPath, [path.join(ROOT, "bench", "amt", "seventh-summary.js"), path.join(B, f + ".json"), "--tracks", "--hypotheses"], { encoding: "utf8" });
    check(out === fs.readFileSync(path.join(B, f + ".summary.md"), "utf8"), `9: ${f}.summary.md is what seventh-summary.js writes from ${f}.json`);
    if (f !== "holdout-incomplete") { const rows = out.split("\n").filter(l => /^\| (audio|main|this)/.test(l)); check(rows.length >= 3 && rows.every(l => doc.includes(l)), `9: the ${f} table rows are in docs/CHORDS.md (${rows.filter(l => !doc.includes(l)).length} missing)`); } } }
console.log(`amt-seventh-scoring: ${pass} passed, ${fail} failed`); if (fail) process.exit(1);
