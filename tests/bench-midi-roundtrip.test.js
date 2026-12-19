#!/usr/bin/env node
/* The MIDI round-trip benchmark's scorer (bench/midi-roundtrip.js) on inputs whose answer is known exactly. */
"use strict";
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), crypto = require("node:crypto");
const B = require("../bench/midi-roundtrip");
const { decodeMidi } = require("./lib/smf");
const TM = require("../src/timemap"), TS = require("../src/timing-store"), eng = require("../src/engine")({ TimeMap: TM }), D = require("../src/domain")({ TimingStore: TS, engine: eng });
let pass = 0, fail = 0; const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL: " + msg); } };
const ev = ts => ts.map(t => ({ t, pitch: 60 }));
const T = ev([0, 0.5, 1, 1.5, 2]);

// 1. a perfect copy, then one note 7 ms late: reported as exactly +7 ms, still matched
let s = B.stats(B.match(T, ev([0, 0.5, 1, 1.5, 2])));
check(s.F === 1 && s.medianSignedMs === 0 && s.worstAbsMs === 0, "a perfect copy scores F 1 with no error: " + JSON.stringify(s));
s = B.stats(B.match(T, ev([0, 0.5, 1.007, 1.5, 2])));
check(s.tp === 5 && s.worstAbsMs === 7 && s.medianSignedMs === 0, "one note 7 ms late: matched, worst error exactly 7 ms: " + JSON.stringify(s));
s = B.stats(B.match(T, ev([0.007, 0.507, 1.007, 1.507, 2.007])));
check(s.medianSignedMs === 7, "every note 7 ms late: median signed error +7 ms (predicted minus true): " + s.medianSignedMs);
s = B.stats(B.match(T, ev([-0.004, 0.496, 0.996, 1.496, 1.996])));
check(s.medianSignedMs === -4, "every note 4 ms early: median signed error -4 ms: " + s.medianSignedMs);

// 2. a dropped note is a miss, an extra one a false positive
s = B.stats(B.match(T, ev([0, 0.5, 1.5, 2])));
check(s.tp === 4 && s.fn === 1 && s.fp === 0 && s.R === 0.8 && s.P === 1, "a dropped note: recall 4/5, precision 1: " + JSON.stringify(s));
s = B.stats(B.match(T, ev([0, 0.25, 0.5, 1, 1.5, 2])));
check(s.tp === 5 && s.fp === 1 && s.fn === 0, "an extra note: one false positive: " + JSON.stringify(s));

// 3. one to one: two predictions near one true event count once; the closer one is taken
let m = B.match(ev([1]), ev([0.99, 1.02]));
check(m.tp === 1 && m.fp === 1 && m.fn === 0 && Math.abs(m.errs[0] + 0.01) < 1e-12, "two predictions near one true event: one match (the closer, -10 ms), one false positive: " + JSON.stringify(m));
m = B.match(ev([0, 0.04]), ev([0.03]));
check(m.tp === 1 && m.fn === 1 && Math.abs(m.errs[0] + 0.01) < 1e-12, "one prediction between two true events goes to the closer one: " + JSON.stringify(m));
m = B.match(ev([0, 0.03]), ev([0.02, 0.05]));
check(m.tp === 2 && m.fp === 0, "closest first must not strand a match: 0.02->0.03 is closest, then 0.05 is too far from 0 (50 ms is the edge, kept): " + JSON.stringify(m));

m = B.match(ev([0, 0.09]), ev([0.046, 0.135]));
check(m.tp === 2 && m.fp === 0 && m.fn === 0, "a near rival does not cost a match: 0.046 could go to either, 0.135 only to 0.09, so both are matched (closest-first greedy finds one): " + JSON.stringify(m));

// 4. tolerance edge and pitch
check(B.match(ev([0]), ev([0.05])).tp === 1 && B.match(ev([0]), ev([0.0501])).tp === 0, "50 ms is matched, 50.1 ms is not");
const P1 = [{ t: 0, pitch: 45 }, { t: 1, pitch: 45 }], P2 = [{ t: 0, pitch: 45 }, { t: 1, pitch: 57 }];
check(B.match(P1, P2).tp === 2 && B.match(P1, P2, { pitch: true }).tp === 1, "an octave error is an onset match but not a note match");
s = B.stats(B.match([], []));
check(s.F === null && s.P === null && s.R === null, "nothing to score gives no F, not 0 or 1: " + JSON.stringify(s));

// 5. fidelity reads the file back: a file written from the internal events matches them; a file from other events does not
const notes = [{ t: 0, dur: 2, midi: 36 }, { t: 4, dur: 2, midi: 36 }, { t: 6, dur: 1, midi: 38 }];
let f = B.fidelity(notes, decodeMidi(D.midiBytes(notes, 120)), 120);
check(f.internal === 3 && f.decoded === 3 && f.matched === 3 && f.worstOnsetMs <= 1, "fidelity: a file of exactly the internal events matches all of them: " + JSON.stringify(f));
f = B.fidelity(notes, decodeMidi(D.midiBytes(notes.map(n => Object.assign({}, n, { t: n.t + 1 })), 120)), 120);
check(f.matched === 0, "fidelity: a file shifted by one 16th matches none of them: " + JSON.stringify(f));
f = B.fidelity(notes, decodeMidi(D.midiBytes(notes.slice(1), 120)), 120);
check(f.matched === 2 && f.decoded === 2, "fidelity: a file missing a note shows it: " + JSON.stringify(f));

// 6. a changed answer key is refused, not scored
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "midi-rt-")), w = (rel, data) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), data); };
  const drums = "0.000000\tkick\n", h = crypto.createHash("sha256").update(drums).digest("hex");
  w("test-songs/truth/x.drums.txt", drums + "0.5\tkick\n");   // the file on disk is not the one hashed
  w("test-songs/manifest.json", JSON.stringify({ tracks: [{ id: "x", annotations: { drums: "truth/x.drums.txt" }, annotationSha256: { drums: h } }] }));
  w("test-songs/time-fixtures/manifest.json", JSON.stringify({ tracks: [] }));
  w("bench/baselines/version-a/predictions.json", JSON.stringify({ tracks: [{ id: "x", status: "ok", annotationSha256: { drums: h }, full: {}, grid: null }] }));
  w("bench/baselines/version-a/time-fixtures/predictions.json", JSON.stringify({ tracks: [] }));
  let err = null; try { B.run({ root }); } catch (e) { err = e; }
  check(err && /differs from its manifest hash/.test(err.message), "a truth file that differs from its recorded hash stops the run: " + (err && err.message));
  fs.rmSync(root, { recursive: true, force: true });
}

// 7. a part with no file is an empty prediction, not a part that is skipped (Codex P1 on PR #77). The committed meter_5_4 record
//    predicts no snare at all, so the package has no snare file; a hash-checked answer key with snares must count every one as a miss.
//    The CLI must also write its outputs into folders that do not exist yet (Codex P2).
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "midi-rt-")), w = (rel, data) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), data); };
  const rec = JSON.parse(JSON.stringify(require("../bench/baselines/version-a/time-fixtures/predictions.json").tracks.find(t => t.id === "meter_5_4")));
  delete rec.annotationSha256;                                          // our answer key is not the one Version A was scored on
  const fd = rec.full.firstDown, snares = Array.from({ length: 10 }, (_, i) => (fd + 1 + i * 2).toFixed(6));
  const drums = snares.map(t => `${t}\tsnare\n`).join(""), h = crypto.createHash("sha256").update(drums).digest("hex");
  w("test-songs/manifest.json", JSON.stringify({ tracks: [] }));
  w("test-songs/time-fixtures/truth/meter_5_4.drums.txt", drums);
  w("test-songs/time-fixtures/manifest.json", JSON.stringify({ tracks: [{ id: "meter_5_4", annotations: { drums: "truth/meter_5_4.drums.txt" }, annotationSha256: { drums: h } }] }));
  w("bench/baselines/version-a/predictions.json", JSON.stringify({ tracks: [] }));
  w("bench/baselines/version-a/time-fixtures/predictions.json", JSON.stringify({ tracks: [rec] }));
  const res = B.run({ root }), row = res.rows[0], sn = row.parts && row.parts.snare;
  check(row.status === "scored" && sn && sn.file === null, "meter_5_4 is scored and its package has no snare file: " + JSON.stringify(sn));
  const o = sn && sn.truth && sn.truth.onset;
  check(o && o.tp === 0 && o.fp === 0 && o.fn === 10 && o.R === 0 && o.F === 0, "an absent file scores every true snare as a miss (10 of 10, F 0): " + JSON.stringify(sn && sn.truth));
  check(sn && sn.fidelity && sn.fidelity.missingFile === true && sn.fidelity.internal === 0 && sn.fidelity.matched === 0, "the absent file is recorded in fidelity: " + JSON.stringify(sn && sn.fidelity));
  const md = B.summary(res), line = md.split("\n").find(l => l.startsWith("| snare | onset |"));
  check(line && line.split("|").map(c => c.trim())[3] === "1" && line.split("|").map(c => c.trim())[4] === "10", "the pooled snare row counts the fixture and its 10 true events: " + line);
  // an absent file while the analysis has events for that part is a fidelity failure, and the summary says so
  check(typeof B.fidelityOfMissing === "function" && B.fidelityOfMissing(5).missingFile === true && B.fidelityOfMissing(5).internal === 5 && B.fidelityOfMissing(5).matched === 0, "a missing file with 5 internal events matches none of them");
  const out = path.join(root, "not", "yet", "there");
  const cli = require("node:child_process").spawnSync(process.execPath, [path.join(__dirname, "..", "bench", "midi-roundtrip.js"), "--root", root, "--json", path.join(out, "r.json"), "--summary", path.join(out, "r.md")], { encoding: "utf8" });
  check(cli.status === 0 && fs.existsSync(path.join(out, "r.json")) && fs.existsSync(path.join(out, "r.md")), "the CLI creates its output folders: exit " + cli.status + " " + (cli.stderr || "").split("\n")[0]);
  fs.rmSync(root, { recursive: true, force: true });
}

console.log(`bench-midi-roundtrip: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
