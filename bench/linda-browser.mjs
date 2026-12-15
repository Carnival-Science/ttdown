#!/usr/bin/env node
// What measuring with Linda costs in the app, on a long stereo song made here: run time, the longest stall of the page, WebAssembly
// memory and how fast a cancel is. Report only. Needs the bench build (npm run app:build).
//   node bench/linda-browser.mjs [minutes=7.9]        TT_BROWSER=firefox|webkit for another engine
import { createRequire } from "node:module";
import { writeFileSync, rmSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import os from "node:os"; import path from "node:path"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), playwright = require("playwright"), { createTarget } = require("./lib/target");
const minutes = Number(process.argv[2] || 7.9), name = process.env.TT_BROWSER || "chromium", SR = 44100;

// 120 bpm: kick, off-beat noise, a bass note, and a pad that differs between the channels. Seeded, so it is the same song every time.
function song(file) {
  const n = Math.round(minutes * 60 * SR), b = Buffer.alloc(44 + n * 4); let s = 1;
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 4, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const t = i / SR, beat = t % 0.5, off = (t + 0.25) % 0.5, w = 2 * Math.PI * t, quiet = Math.floor(t / 32) % 3 === 2 ? 0.3 : 1; s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const mid = quiet * (0.5 * Math.sin(2 * Math.PI * 50 * beat) * Math.exp(-beat * 15) + 0.1 * (s / 2147483648 - 1) * Math.exp(-off * 40) + 0.12 * Math.sin(w * 55));
    b.writeInt16LE(Math.round(32767 * (mid + 0.08 * Math.sin(w * 440))), 44 + i * 4); b.writeInt16LE(Math.round(32767 * (mid + 0.08 * Math.sin(w * 443))), 46 + i * 4);
  }
  writeFileSync(file, b);
}
const file = path.join(os.tmpdir(), `teardown-linda-${process.pid}.wav`); song(file);
const t = createTarget({ kind: "svelte", root: ROOT, build: "bench" }); await t.start();
const url = t.url().replace(/#teardown$/, ""), b = await playwright[name].launch(), median = v => v.slice().sort((x, y) => x - y)[Math.floor(v.length / 2)];
async function run(query, cancelAt = null) {
  const p = await b.newPage(); p.on("pageerror", e => console.error("page error", e)); await p.goto(url + query); await p.waitForTimeout(500);
  await p.evaluate(at => { const st = document.querySelector("#status"), T = window.__T = { gap: 0 }; let last = performance.now();
    const tick = () => { const now = performance.now(); if (T.start && !T.end) T.gap = Math.max(T.gap, now - last); last = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    new MutationObserver(() => { const s = st.textContent; if (!T.start && /Finding the tempo/.test(s)) { T.start = performance.now(); if (at !== null) setTimeout(() => { T.cancel = performance.now(); document.querySelector("#cancel").click(); }, at); }
      if (!T.end && T.start && /Teardown ready|cancelled/i.test(s)) T.end = performance.now(); }).observe(st, { childList: true, characterData: true, subtree: true }); }, cancelAt);
  await p.setInputFiles("#file", file); await p.waitForFunction(() => window.__T.end, null, { timeout: 300000, polling: 100 });
  const r = await p.evaluate(() => ({ total: window.__T.end - window.__T.start, gap: window.__T.gap, cancel: window.__T.end - window.__T.cancel, l: window.__td?.linda })); await p.close(); return r;
}
const off = [], on = []; for (let i = 0; i < 3; i++) { off.push(await run("")); on.push(await run("?linda=1")); }
const cancels = []; for (const at of [200, 2000]) cancels.push(await run("?linda=1", at));
const L = on.map(r => r.l), bad = L.find(l => !l || l.error); if (bad) throw new Error("Linda did not run: " + JSON.stringify(bad));
const wasm = readFileSync(path.join(ROOT, "src/linda/linda_wasm_bg.wasm"));
console.log(`${name} ${b.version()}, ${minutes} min stereo song (${Math.round(minutes * 60 * SR * 8 / 1048576)} MiB of samples), medians of 3:`);
console.log(`  analysis            ${Math.round(median(off.map(r => r.total)))} ms without Linda, ${Math.round(median(on.map(r => r.total)))} ms with`);
console.log(`  of which Linda      ${Math.round(median(L.map(l => l.measureMs)))} ms measuring, ${Math.round(median(L.map(l => l.loadMs)))} ms loading`);
console.log(`  WebAssembly memory  ${(Math.max(...L.map(l => l.wasmBytes)) / 1048576).toFixed(1)} MiB`);
console.log(`  longest page stall  ${Math.round(median(off.map(r => r.gap)))} ms without, ${Math.round(median(on.map(r => r.gap)))} ms with`);
console.log(`  cancel              ${cancels.map(r => Math.round(r.cancel) + " ms").join(", ")}`);
console.log(`  download            ${wasm.length} bytes, ${gzipSync(wasm).length} compressed, only when asked for`);
await b.close(); await t.stop?.(); rmSync(file); process.exit(0);
