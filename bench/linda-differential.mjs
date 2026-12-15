#!/usr/bin/env node
// Level, crest, width, balance and peak: src/engine.js against Linda (src/linda-levels.js) on identical samples. Report only, no gate.
//   node bench/linda-differential.mjs [--json FILE] [--anonymous] song.wav ...     (44.1 kHz WAV, 16-bit or 32-bit float)
// Each difference is split into its causes by measuring the engine's signal in steps:
//   engine            mono mix at 22,050 Hz (pairs of frames averaged), every second sample of it
//   mono mix          the same blocks, mono mix at the full rate                  -> what the engine's halved rate loses
//   Linda             the same blocks, energy averaged over both channels         -> what a mono mix cancels
// bench/linda-exact.py reads FILE and says how far each balance is from the exact one.
// --anonymous leaves out file names, for recordings that must not be named here (AGENTS.md, rule 4).
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as linda from "../src/linda/linda_wasm.js";
const require = createRequire(import.meta.url), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const engine = require("../src/engine.js")({ TimeMap: require("../src/timemap.js") }), createLindaLevels = require("../src/linda-levels.js");
linda.initSync({ module: readFileSync(path.join(ROOT, "src/linda/linda_wasm_bg.wasm")) });
const levels = createLindaLevels(linda);

function readWav(file) {
  const b = readFileSync(file); let p = 12, fmt = null;
  if (b.toString("latin1", 0, 4) !== "RIFF") throw new Error("not a WAV file");
  while (p + 8 <= b.length) {
    const id = b.toString("latin1", p, p + 4), size = b.readUInt32LE(p + 4), q = p + 8;
    if (id === "fmt ") { let tag = b.readUInt16LE(q); if (tag === 0xfffe) tag = b.readUInt16LE(q + 24); fmt = { tag, ch: b.readUInt16LE(q + 2), rate: b.readUInt32LE(q + 4), bits: b.readUInt16LE(q + 14) }; }
    if (id === "data") {
      const bytes = fmt.bits / 8, n = Math.floor(Math.min(size, b.length - q) / (bytes * fmt.ch)), out = Array.from({ length: Math.min(2, fmt.ch) }, () => new Float32Array(n));
      const at = fmt.tag === 3 && bytes === 4 ? o => b.readFloatLE(o) : fmt.tag === 1 && bytes === 2 ? o => b.readInt16LE(o) / 32768 : null;
      if (!at) throw new Error("only 16-bit and 32-bit float WAV are read");
      for (let i = 0; i < n; i++) out.forEach((c, k) => { c[i] = at(q + (i * fmt.ch + k) * bytes); });
      return { rate: fmt.rate, channels: out };
    }
    p = q + size + (size & 1);
  }
  throw new Error("no audio data");
}

const args = process.argv.slice(2), files = [], opt = {};
while (args.length) { const a = args.shift(); if (a === "--json") opt.json = args.shift(); else if (a === "--anonymous") opt.anonymous = true; else files.push(a); }
if (!files.length) { console.error("usage: node bench/linda-differential.mjs [--json FILE] [--anonymous] song.wav ..."); process.exit(2); }
const f = (v, d = 1) => v === null ? "-" : (v >= 0 ? " " : "") + v.toFixed(d), rows = [];
for (const [i, file] of files.entries()) {
  const { rate, channels } = readWav(file); if (rate !== 44100) { console.error(`${file}: ${rate} Hz, skipped (the app always decodes to 44,100 Hz)`); continue; }
  const buf = { numberOfChannels: channels.length, length: channels[0].length, sampleRate: rate, duration: channels[0].length / rate, getChannelData: c => channels[c] };
  let t = performance.now(); const e = await engine.analyzeDecoded(buf, () => {}, true); const engineMs = performance.now() - t;
  t = performance.now(); const l = levels.measure(channels, rate, e.barSec, e.nBars); const lindaMs = performance.now() - t;
  const side = l.detail.loud.sideEnergyFraction.status === "measured" ? l.detail.loud.sideEnergyFraction.value : 0;
  const monoRms = l.detail.loud.rmsDbfs.value + 10 * Math.log10(Math.max(1 - side, 1e-12));
  rows.push({ name: opt.anonymous ? `track ${i + 1}` : path.basename(file), ...(opt.anonymous ? {} : { file: path.resolve(file) }), bars: { barSec: e.barSec, nBars: e.nBars, loudBlocks: l.loudBlocks }, seconds: +buf.duration.toFixed(1), channels: channels.length, engineMs: Math.round(engineMs), lindaMs: Math.round(lindaMs),
    engine: { peakDb: e.peakDb, width: e.width, loudRms: e.loudRms, crest: e.crest, balance: e.balance }, linda: { peakDb: l.peakDb, width: l.width, loudRms: l.loudRms, crest: l.crest, balance: l.balance },
    causes: { halvedRateDb: +(monoRms - e.loudRms).toFixed(2), monoMixDb: +(l.detail.loud.rmsDbfs.value - monoRms).toFixed(2) } });
  const r = rows.at(-1);
  console.log(`${r.name} (${r.seconds} s, ${r.channels} ch; engine ${r.engineMs} ms in all, Linda ${r.lindaMs} ms)`);
  console.log(`  peak   ${f(e.peakDb)} -> ${f(l.peakDb)}    width ${f(e.width, 2)} -> ${f(l.width, 2)}    crest ${f(e.crest)} -> ${f(l.crest)}`);
  console.log(`  level  ${f(e.loudRms)} -> ${f(l.loudRms)}    of which ${f(r.causes.halvedRateDb, 2)} dB from the full rate, ${f(r.causes.monoMixDb, 2)} dB from counting both channels`);
  console.log(`  balance ${e.balance.map(v => v.toFixed(1)).join(" / ")}\n       -> ${l.balance.map(v => v.toFixed(1)).join(" / ")}`);
}
const worst = pick => rows.reduce((m, r) => Math.max(m, pick(r)), 0), d = k => worst(r => Math.abs(r.engine[k] - r.linda[k]));
console.log(`\nLargest differences over ${rows.length} tracks: peak ${d("peakDb").toFixed(1)} dB, width ${d("width").toFixed(2)}, level ${d("loudRms").toFixed(1)} dB, crest ${d("crest").toFixed(1)} dB, balance ${worst(r => Math.max(...r.engine.balance.map((v, i) => Math.abs(v - r.linda.balance[i])))).toFixed(1)} points`);
if (opt.json) writeFileSync(opt.json, JSON.stringify({ linda: levels.version, rows }, null, 1) + "\n");
