#!/usr/bin/env node
/* MIDI export round trip as a benchmark dimension (issue #29). Reported, not gated.
 *
 * For every Version A fixture (committed predictions, no browser), write the full-song MIDI package the way the app's data layer does
 * (domain.songMidiFiles at the export grid's tempo), read every file back with the INDEPENDENT decoder tests/lib/smf.js (no code shared
 * with the writer), and report two things that must not be mixed:
 *
 *   fidelity - the decoded notes against the internal events the writer was given (does the file say what the analysis said?)
 *   truth    - the decoded notes, played as a DAW plays them next to the lined-up WAV, against the fixture's answer key (does the file
 *              match the song?). Tick 0 is bar 1, which the lined-up WAV puts at its start, so a note at tick k sounds at audio time
 *              firstDown + seconds(k) at the file's tempo. This error is the analysis' error plus quantization plus the grid's error.
 *
 * Truth files come from `npm run songs` and `npm run songs:time` (generated, not committed). Each is checked against the SHA-256 the
 * manifest records and, where the Version A record has one, the hash it was scored on: a changed answer key is refused, not scored.
 *
 *   node bench/midi-roundtrip.js [--root dir] [--json out.json] [--summary out.md]        (npm run bench:midi)
 */
"use strict";
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const { decodeMidi, tickToSec } = require("../tests/lib/smf");

const TOL = 0.05;                                          // onset tolerance, s (the usual 50 ms for onsets)
const PARTS = [                                            // file prefix -> what it is scored against
  { n: 1, key: "kick", truth: "drums", cls: ["kick"] },
  { n: 2, key: "snare", truth: "drums", cls: ["snare", "clap"] },
  { n: 3, key: "hats", truth: "drums", cls: ["hihat", "hat", "openhat"] },
  { n: 4, key: "bass", truth: "bass", pitched: true },
  { n: 5, key: "chords", truth: null },                    // generated voicings of chord names: nothing in the audio to compare with
  { n: 6, key: "hook", truth: "melody_lead", pitched: true },
];

/* One-to-one matching of predicted to true events: a pair is possible when the two are within `tol` (and, if `pitch`, of equal pitch).
 * The matching has the most pairs possible (augmenting paths), so no true event is lost to a nearby rival; predictions are placed in
 * order of their closest possible pair, and each tries its closer partners first, so among equally large matchings the closer pairs win.
 * An event is used once. Errors are signed, predicted minus true, in seconds. */
function match(truth, pred, { tol = TOL, pitch = false } = {}) {
  const adj = pred.map(p => truth.map((t, j) => [Math.abs(p.t - t.t), j]).filter(([d, j]) => d <= tol + 1e-12 && (!pitch || p.pitch === truth[j].pitch)).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[1]));
  const ownerOf = new Array(truth.length).fill(-1), order = pred.map((_, i) => i).filter(i => adj[i].length)
    .sort((x, y) => Math.abs(pred[x].t - truth[adj[x][0]].t) - Math.abs(pred[y].t - truth[adj[y][0]].t) || x - y);
  const place = (i, seen) => { for (const j of adj[i]) { if (seen.has(j)) continue; seen.add(j); if (ownerOf[j] < 0 || place(ownerOf[j], seen)) { ownerOf[j] = i; return true; } } return false; };
  for (const i of order) place(i, new Set());
  const errs = []; ownerOf.forEach((i, j) => { if (i >= 0) errs.push(pred[i].t - truth[j].t); });
  return { tp: errs.length, fp: pred.length - errs.length, fn: truth.length - errs.length, errs };
}
const quantile = (v, q) => { if (!v.length) return null; const s = v.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]; };
const r3 = v => v == null ? null : +v.toFixed(3), ms = v => v == null ? null : +(v * 1000).toFixed(1);
/* The raw signed errors ride along, not enumerable, so pooled timing can be computed without writing every error to the JSON. */
function stats(m) {
  const P = m.tp + m.fp ? m.tp / (m.tp + m.fp) : null, R = m.tp + m.fn ? m.tp / (m.tp + m.fn) : null;
  const F = P != null && R != null && P + R > 0 ? 2 * P * R / (P + R) : (m.tp + m.fp + m.fn === 0 ? null : 0), abs = m.errs.map(Math.abs);
  const out = { tp: m.tp, fp: m.fp, fn: m.fn, P: r3(P), R: r3(R), F: r3(F), medianSignedMs: ms(quantile(m.errs, 0.5)), p95AbsMs: ms(quantile(abs, 0.95)), worstAbsMs: ms(abs.length ? Math.max(...abs) : null) };
  Object.defineProperty(out, "errs", { value: m.errs, enumerable: false });
  return out;
}

/* Fidelity: decoded notes against the internal events, both in seconds from bar 1. Internal steps are 16ths at the file's stated tempo. */
function fidelity(internal, d, bpm) {
  const step = 15 / bpm, exp = internal.map(n => ({ t: n.t * step, pitch: n.midi })), got = d.notes.map(n => ({ t: tickToSec(d, n.onTick), pitch: n.pitch }));
  const m = match(exp, got, { tol: 1e-3, pitch: true }), abs = m.errs.map(Math.abs);   // 1 ms: far below a tick (4.9 ms at 127 BPM)
  return { internal: exp.length, decoded: got.length, matched: m.tp, worstOnsetMs: abs.length ? +(Math.max(...abs) * 1000).toFixed(3) : null, unmatchedNoteOnOff: d.unmatched.length };
}
/* The package writes no file for a part with no notes. That is recorded, never skipped: with internal events it is a fidelity failure
 * (the analysis said something the package does not carry), and against the answer key it is an empty prediction. */
const fidelityOfMissing = n => ({ internal: n, decoded: 0, matched: 0, worstOnsetMs: null, unmatchedNoteOnOff: 0, missingFile: true });

const readTruth = (file, kind) => fs.readFileSync(file, "utf8").split(/\r?\n/).filter(l => l.trim() && !l.startsWith("#")).map(l => l.split(/\s+/)).map(c =>
  kind === "drums" ? { t: +c[0], cls: c[1] } : { t: +c[0], off: +c[1], pitch: Math.round(+c[2]) });

function run({ root = path.resolve(__dirname, "..") } = {}) {
  const TM = require("../src/timemap"), TS = require("../src/timing-store"), eng = require("../src/engine")({ TimeMap: TM }), D = require("../src/domain")({ TimingStore: TS, engine: eng });
  const sets = [["test-songs/manifest.json", "bench/baselines/version-a/predictions.json"], ["test-songs/time-fixtures/manifest.json", "bench/baselines/version-a/time-fixtures/predictions.json"]];
  const rows = [];
  for (const [mp, pp] of sets) {
    const man = JSON.parse(fs.readFileSync(path.join(root, mp), "utf8")), preds = JSON.parse(fs.readFileSync(path.join(root, pp), "utf8")).tracks, base = path.dirname(path.join(root, mp));
    for (const rec of preds) {
      const row = { id: rec.id, set: path.basename(path.dirname(mp)) === "test-songs" ? "songs" : "time-fixtures" };
      rows.push(row);
      if (rec.status !== "ok") { row.status = "analysis-failed"; continue; }
      const tr = man.tracks.find(t => t.id === rec.id);
      if (!tr) { row.status = "no-truth"; continue; }
      const truthOf = {};
      for (const [kind, rel] of Object.entries(tr.annotations)) {
        const file = path.join(base, rel); if (!fs.existsSync(file)) throw new Error(`${rec.id}: ${rel} missing; run npm run songs && npm run songs:time`);
        const h = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
        if (tr.annotationSha256 && tr.annotationSha256[kind] && tr.annotationSha256[kind] !== h) throw new Error(`${rec.id}: ${rel} differs from its manifest hash`);
        if (rec.annotationSha256 && rec.annotationSha256[kind] && rec.annotationSha256[kind] !== h) throw new Error(`${rec.id}: ${rel} differs from the answer key Version A was scored on`);
        if (kind === "drums" || kind === "bass" || kind === "melody_lead") truthOf[kind] = readTruth(file, kind);
      }
      const a = Object.assign({}, rec.full); a.grid = rec.grid;
      const el = TM.forAnalysis(a).map.exportEligibility();
      row.exportState = el.state; row.exportReasons = el.reasons;
      if (el.state === "refused") { row.status = "refused"; continue; }   // the app does not offer this package: reported, never scored
      const bpm = el.exportGrid.bpm, fd = a.firstDown || 0, N = D.songNotes(a), files = D.songMidiFiles(a, { tempo: bpm });
      const internalOf = { kick: N.D.kick, snare: N.D.snare, hats: N.D.hats, bass: N.bass, chords: N.chords, hook: N.hook };
      row.status = "scored"; row.bpm = +bpm.toFixed(4); row.firstDown = fd; row.parts = {};
      for (const P of PARTS) {
        const f = files.find(x => x.name.startsWith(`${P.n} `)), out = row.parts[P.key] = {};
        const d = f ? decodeMidi(f.data) : null;
        out.file = f ? f.name : null;
        out.fidelity = d ? fidelity(internalOf[P.key], d, d.tempos[0].bpm) : fidelityOfMissing(internalOf[P.key].length);
        out.tempoMatchesGrid = d ? d.tempos.length === 1 && Math.abs(d.tempos[0].bpm - bpm) < 1e-3 : null;
        if (!P.truth || !truthOf[P.truth]) { out.truth = null; continue; }
        const end = a.duration, decoded = d ? d.notes : [], heard = decoded.map(n => ({ t: fd + tickToSec(d, n.onTick), pitch: n.pitch })).filter(n => n.t <= end + TOL);
        let T = truthOf[P.truth]; if (P.cls) T = T.filter(e => P.cls.includes(e.cls));
        const before = T.filter(e => e.t < fd - TOL).length; T = T.filter(e => e.t >= fd - TOL && e.t <= end);
        out.truth = { events: T.length, beforeBar1: before, afterAudio: decoded.length - heard.length, onset: stats(match(T, heard)) };
        if (P.pitched) out.truth.note = stats(match(T, heard, { pitch: true }));
      }
    }
  }
  return { version: 1, tolMs: TOL * 1000, rows };
}

function summary(res) {
  const L = [], scored = res.rows.filter(r => r.status === "scored"), agg = (key, which) => {
    const m = { tp: 0, fp: 0, fn: 0, errs: [] }, per = [];
    for (const r of scored) { const t = r.parts[key] && r.parts[key].truth && r.parts[key].truth[which]; if (!t) continue; m.tp += t.tp; m.fp += t.fp; m.fn += t.fn; m.errs.push(...t.errs); per.push(t.F); }
    return { pooled: stats(m), fixtures: per.length, meanF: per.length ? r3(per.reduce((x, y) => x + y, 0) / per.length) : null, minF: per.length ? Math.min(...per) : null };
  };
  L.push(`MIDI export round trip (issue #29). Full-song package (quantized), Version A predictions, onset tolerance ${res.tolMs} ms. Reported, not gated.`, "");
  L.push(`Fixtures: ${res.rows.length}; scored ${scored.length}; refused by the export gate ${res.rows.filter(r => r.status === "refused").length} (${res.rows.filter(r => r.status === "refused").map(r => r.id).join(", ") || "none"}); other ${res.rows.filter(r => !["scored", "refused"].includes(r.status)).length}.`, "");
  L.push("**Fidelity** (decoded file against the internal events, within 1 ms, pitch equal; a part with no notes has no file)", "", "| Part | files | no file (internal events) | internal events | decoded | matched | worst onset ms | tempo = export grid |", "|---|---|---|---|---|---|---|---|");
  for (const P of PARTS) {
    const all = scored.map(r => r.parts[P.key]).filter(p => p && p.fidelity), x = all.filter(p => p.file), miss = all.filter(p => !p.file);
    const missNote = miss.length ? `${miss.length} (${miss.reduce((s, p) => s + p.fidelity.internal, 0)})` : "0";
    L.push(`| ${P.key} | ${x.length} | ${missNote} | ${all.reduce((s, p) => s + p.fidelity.internal, 0)} | ${x.reduce((s, p) => s + p.fidelity.decoded, 0)} | ${all.reduce((s, p) => s + p.fidelity.matched, 0)} | ${x.length ? Math.max(...x.map(p => p.fidelity.worstOnsetMs ?? 0)) : "-"} | ${x.every(p => p.tempoMatchesGrid) ? "all" : x.filter(p => p.tempoMatchesGrid).length + " of " + x.length} |`);
  }
  L.push("", "**Against the answer key** (what a DAW plays next to the lined-up WAV; pooled over fixtures)", "", "| Part | match | fixtures | true events | P | R | F | mean F per fixture | lowest F | median signed ms | p95 abs ms | worst ms | true events before bar 1 |", "|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const P of PARTS.filter(p => p.truth)) for (const which of P.pitched ? ["onset", "note"] : ["onset"]) {
    const g = agg(P.key, which), x = g.pooled; if (!g.fixtures) { L.push(`| ${P.key} | ${which} | 0 | - | - | - | - | - | - | - | - | - | - |`); continue; }
    const before = scored.reduce((s, r) => s + ((r.parts[P.key] && r.parts[P.key].truth && which === "onset") ? r.parts[P.key].truth.beforeBar1 : 0), 0);
    L.push(`| ${P.key} | ${which === "note" ? "onset + pitch" : "onset"} | ${g.fixtures} | ${x.tp + x.fn} | ${x.P} | ${x.R} | ${x.F} | ${g.meanF} | ${g.minF} | ${x.medianSignedMs} | ${x.p95AbsMs} | ${x.worstAbsMs} | ${which === "onset" ? before : ""} |`);
  }
  L.push("", "**Per fixture** (onset F; bass and hook also onset + pitch)", "", "| Fixture | export | kick | snare | hats | bass | bass note | hook | hook note |", "|---|---|---|---|---|---|---|---|---|");
  for (const r of res.rows) {
    const c = (k, w = "onset") => { const t = r.parts && r.parts[k] && r.parts[k].truth; return t && t[w] ? (t[w].medianSignedMs == null ? `${t[w].F}` : `${t[w].F} (${t[w].medianSignedMs} ms)`) : "-"; };
    L.push(`| ${r.id} | ${r.status === "scored" ? r.exportState : r.status + (r.exportReasons && r.exportReasons.length ? ": " + r.exportReasons.join(", ") : "")} | ${c("kick")} | ${c("snare")} | ${c("hats")} | ${c("bass")} | ${c("bass", "note")} | ${c("hook")} | ${c("hook", "note")} |`);
  }
  L.push("", "Synthetic fixtures with exact answers: this measures the export path and the analysis together on generated audio, not accuracy on real music.");
  return L.join("\n");
}

module.exports = { match, stats, fidelity, fidelityOfMissing, run, summary, TOL };
if (require.main === module) {
  const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const write = (file, text) => { fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true }); fs.writeFileSync(file, text); };   // bench/out is not committed
  const res = run(opt("--root") ? { root: path.resolve(opt("--root")) } : {}), md = summary(res);
  if (opt("--json")) write(opt("--json"), JSON.stringify(res, null, 1) + "\n");
  if (opt("--summary")) write(opt("--summary"), md + "\n");
  console.log(md);
}
