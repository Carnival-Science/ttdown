#!/usr/bin/env node
/* Seventh chords (#26): scores the app's chord reading on every track of one or more manifests, from captures made by
 * bench/amt/app-chord-check.js (the engine's own grid and Basic Pitch's own notes, from the app in Chromium), and stores every figure in one
 * JSON file; bench/amt/seventh-summary.js turns that file into the tables in docs/CHORDS.md. Research, not a gate, not in CI.
 *
 *   node bench/amt/seventh-bench.js --captures DIR --out result.json --manifest M.json [--manifest M2.json ...] [--baseline-repo DIR --baseline-label TEXT]
 *
 * For each track (DIR/<id>.capture.json) it scores, against the track's chords .lab (bench/amt/seventh-scoring.js):
 *   audio      the audio detector's regions, as captured
 *   bp         this checkout's chordRegionsFromNotes on the captured Basic Pitch notes
 *   exact      the same reader on the generator's exact notes (truth notes.json), when the track has them, on the same captured grid
 *   and, with --baseline-repo, bp and exact again with that checkout's reader (identical input).
 * A track with no capture, or a reader that returns nothing, is scored as a reading with no chords: all its frames are misses, nothing
 * leaves the denominator. The audio checksum in the capture must match the manifest's (a capture of other audio stops the run). */
"use strict";
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto"), { spawnSync } = require("node:child_process");
const S = require("./seventh-scoring");
const ROOT = path.resolve(__dirname, "..", ".."), argv = process.argv.slice(2);
const fail = m => { console.error(`seventh-bench: ${m}`); process.exit(2); };
const all = n => argv.flatMap((a, i) => (a === n ? [argv[i + 1]] : [])), one = n => all(n)[0];
if (!one("--captures") || !one("--out") || !all("--manifest").length) fail("usage: --captures DIR --out result.json --manifest M.json [--manifest ...] [--baseline-repo DIR --baseline-label TEXT]");
if (one("--baseline-repo") && !one("--baseline-label")) fail("--baseline-repo needs --baseline-label (say main@2c6a509)");
const sha = f => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex"), git = (d, a) => { const r = spawnSync("git", a, { cwd: d, encoding: "utf8" }); return r.status === 0 ? r.stdout.trim() : null; };
const reader = dir => { const r = p => require(path.join(dir, "src", p)), TM = r("timemap"), TS = r("timing-store"), eng = r("engine")({ TimeMap: TM }); return { TM, D: r("domain")({ TimingStore: TS, engine: eng }) }; };
const readers = [["", reader(ROOT)]]; if (one("--baseline-repo")) readers.push(["base", reader(path.resolve(one("--baseline-repo")))]);
const read = (R, cap, notes) => { const a = { ...cap.analysis }, G = R.TM.forAnalysis(a); if (!G.tracked) return { regions: null, why: `untracked grid (${G.reason})` };
  const res = R.D.chordRegionsFromNotes(a, G, notes); return res ? { regions: res.regions, method: res.method } : { regions: null, why: "the reader returned nothing" }; };
const out = { kind: "seventh-bench", version: 1, date: new Date().toISOString(), commit: git(ROOT, ["rev-parse", "HEAD"]), srcModified: (git(ROOT, ["status", "--porcelain", "--", "src"]) || "").length > 0,
  baseline: one("--baseline-label") || null, baselineDomainSha256: one("--baseline-repo") ? sha(path.join(path.resolve(one("--baseline-repo")), "src", "domain.js")) : null, domainSha256: sha(path.join(ROOT, "src", "domain.js")), sets: [] };
for (const mf of all("--manifest")) {
  const mp = path.resolve(mf), m = JSON.parse(fs.readFileSync(mp, "utf8")), md = path.dirname(mp), set = { manifest: path.relative(ROOT, mp).replace(/\\/g, "/"), manifestSha256: sha(mp), name: m.name, tracks: [] };
  for (const t of m.tracks) {
    if (!t.annotations || !t.annotations.chords) continue;
    const lab = S.readLab(fs.readFileSync(path.join(md, t.annotations.chords), "utf8")), cp = path.join(path.resolve(one("--captures")), `${t.id}.capture.json`), rec = { id: t.id, split: t.split || null, tags: t.tags || {}, readings: {} };
    let cap = null; if (fs.existsSync(cp)) { cap = JSON.parse(fs.readFileSync(cp, "utf8")); if (t.sha256 && cap.audio.sha256 !== t.sha256) fail(`${t.id}: the capture is of other audio (${cap.audio.sha256.slice(0, 12)}…, manifest ${t.sha256.slice(0, 12)}…)`); rec.captureSha256 = sha(cp); rec.notes = cap.notes.length; rec.bpm = cap.analysis.bpm; rec.barSec = cap.analysis.barSec; }
    else rec.missing = "no capture";
    const exact = t.annotations.notes ? JSON.parse(fs.readFileSync(path.join(md, t.annotations.notes), "utf8")).map(([on, off, midi]) => ({ on, off, midi })) : null;
    const add = (key, got) => { rec.readings[key] = { ...(got.why ? { why: got.why } : {}), method: got.method || null, score: S.score(got.regions, lab, { barSec: cap ? cap.analysis.barSec : null }), regions: got.regions }; };
    add("audio", cap && cap.audioChordRegions ? { regions: cap.audioChordRegions.regions, method: cap.audioChordRegions.method } : { regions: null, why: cap ? "no audio regions captured" : "no capture" });
    for (const [tag, R] of readers) {
      add(tag ? `bp_${tag}` : "bp", cap ? read(R, cap, cap.notes) : { regions: null, why: "no capture" });
      if (exact) add(tag ? `exact_${tag}` : "exact", cap ? read(R, cap, exact) : { regions: null, why: "no capture" });
    }
    set.tracks.push(rec);
    const f = x => (x == null ? "  -  " : (100 * x).toFixed(1).padStart(5)), s = k => rec.readings[k] && rec.readings[k].score;
    console.log(`${t.id.padEnd(22)} ${Object.keys(rec.readings).map(k => `${k} root ${f(s(k).root)} 7th ${f(s(k).sevenths)} false7 ${f(s(k).falseSeventh)}`).join(" | ")}${rec.missing ? " | NO CAPTURE" : ""}`);
  }
  set.pooled = {}; for (const k of new Set(set.tracks.flatMap(r => Object.keys(r.readings)))) set.pooled[k] = S.pool(set.tracks.filter(r => r.readings[k]).map(r => r.readings[k].score));
  out.sets.push(set);
}
fs.writeFileSync(path.resolve(one("--out")), JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${one("--out")} (${out.sets.reduce((x, s) => x + s.tracks.length, 0)} tracks, ${out.sets.reduce((x, s) => x + s.tracks.filter(r => r.missing).length, 0)} without a capture)`);
