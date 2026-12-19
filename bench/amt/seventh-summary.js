#!/usr/bin/env node
/* Markdown tables from stored bench/amt/seventh-bench.js results (#26). Every figure is computed here from the stored counts, never typed by
 * hand; pooling is frame-weighted over every track of the file (all its manifests).
 *
 *   node bench/amt/seventh-summary.js result.json [--tracks] [--hypotheses]
 *     --tracks      one row per track as well
 *     --hypotheses  check H1-H5 of docs/CHORDS.md ("Sevenths") on this file (run it on the holdout file for H1-H4, the existing songs for H5) */
"use strict";
const fs = require("node:fs"), S = require("./seventh-scoring");
const argv = process.argv.slice(2), file = argv.find(a => !a.startsWith("--"));
if (!file) { console.error("usage: seventh-summary.js result.json [--tracks] [--hypotheses]"); process.exit(2); }
const R = JSON.parse(fs.readFileSync(file, "utf8")), tracks = R.sets.flatMap(s => s.tracks);
const pct = x => (x == null ? "–" : (100 * x).toFixed(1) + "%");
const NAME = { audio: "audio detector (as captured)", bp_base: `main reader, Basic Pitch notes`, bp: "this branch, Basic Pitch notes", exact_base: "main reader, exact notes", exact: "this branch, exact notes" };
const ORDER = ["audio", "bp_base", "bp", "exact_base", "exact"], keys = ORDER.filter(k => tracks.some(t => t.readings[k]));
const pooled = k => S.pool(tracks.filter(t => t.readings[k]).map(t => t.readings[k].score));
console.log(`${tracks.length} tracks (${R.sets.map(s => `${s.name}: ${s.tracks.length}`).join(", ")}); ${tracks.filter(t => t.missing).length} without a capture (scored as misses). Reader commit ${String(R.commit).slice(0, 7)}${R.srcModified ? " (src modified)" : ""}, baseline ${R.baseline || "none"}.\n`);
console.log("| Reading | Root | Majmin | Sevenths | Seventh recall | False sevenths on triads | Majmin on triads | Change F1 (P / R) |");
console.log("|---|---|---|---|---|---|---|---|");
for (const k of keys) { const p = pooled(k);
  console.log(`| ${NAME[k] || k} | ${pct(p.root)} | ${pct(p.majmin)} | ${pct(p.sevenths)} | ${pct(p.seventhRecall)} (${p.seventhFrames} frames) | ${pct(p.falseSeventh)} (${p.triadFrames} frames) | ${pct(p.triadOnTriads)} | ${pct(p.changes.F)} (${pct(p.changes.P)} / ${pct(p.changes.R)}) |`); }
if (argv.includes("--tracks")) {
  const cols = keys.filter(k => k !== "audio");
  console.log(`\n| Track | ${cols.map(k => `${NAME[k]}: root / majmin / sevenths / false 7th`).join(" | ")} |`); console.log(`|---|${cols.map(() => "---").join("|")}|`);
  for (const t of tracks) console.log(`| ${t.id}${t.missing ? " (no capture)" : ""} | ${cols.map(k => { const s = t.readings[k] && t.readings[k].score; return s ? `${pct(s.root)} / ${pct(s.majmin)} / ${pct(s.sevenths)} / ${pct(s.falseSeventh)}` : "–"; }).join(" | ")} |`);
}
if (argv.includes("--hypotheses")) {
  const has = k => keys.includes(k), P = k => pooled(k), say = (id, ok, text) => console.log(`- **${id}** ${ok ? "holds" : "DOES NOT HOLD"}: ${text}`); console.log("");
  if (has("exact") && has("exact_base")) { const a = P("exact"), b = P("exact_base");
    say("H1", a.seventhRecall > 0.5 && a.seventhRecall > b.seventhRecall, `exact notes, seventh recall ${pct(a.seventhRecall)} (main ${pct(b.seventhRecall)}); needs above 50% and above main`);
    say("H2", a.root >= b.root && a.majmin >= b.majmin, `exact notes, root ${pct(a.root)} (main ${pct(b.root)}), majmin ${pct(a.majmin)} (main ${pct(b.majmin)}); needs both no lower`); }
  for (const k of ["exact", "bp"]) if (has(k)) { const a = P(k); if (a.falseSeventh != null) say(`H3 (${k === "exact" ? "exact" : "Basic Pitch"} notes)`, a.falseSeventh <= 0.05, `false sevenths on triad frames ${pct(a.falseSeventh)} of ${a.triadFrames}; needs at most 5%`); }
  if (has("bp") && has("bp_base") && tracks.some(t => t.readings.exact)) { const a = P("bp"), b = P("bp_base");
    say("H4", a.seventhRecall > b.seventhRecall && a.majmin >= b.majmin, `Basic Pitch notes, seventh recall ${pct(a.seventhRecall)} (main ${pct(b.seventhRecall)}), majmin ${pct(a.majmin)} (main ${pct(b.majmin)}); needs recall above main and majmin no lower`); }
  if (has("bp") && has("bp_base") && !tracks.some(t => t.readings.exact)) { const a = P("bp"), b = P("bp_base");
    say("H5", a.root >= b.root && a.majmin >= b.majmin && a.falseSeventh <= 0.05, `existing songs, Basic Pitch notes: root ${pct(a.root)} (main ${pct(b.root)}), majmin ${pct(a.majmin)} (main ${pct(b.majmin)}), false sevenths ${pct(a.falseSeventh)} (main ${pct(b.falseSeventh)}); needs root and majmin no lower, false sevenths at most 5%`); }
}
