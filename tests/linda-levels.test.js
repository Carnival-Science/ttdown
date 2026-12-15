/* src/linda-levels.js with the real Linda (src/linda/), on signals whose answers are known by arithmetic. No generated songs needed.
 *   1. level, crest, width and balance of a song made of two steady sines: the loud part is the loud bars, the numbers are the textbook's
 *   2. width of known stereo pairs, and one channel is 0, not an error
 *   3. balance does not depend on where in the bar a hit lies (the engine's does: docs/LINDA_LEVELS.md)
 *   4. silence: no answer (null), never 0 or -Infinity
 *   5. every object taken from WebAssembly memory is given back, also after an error
 *   6. src/linda/ is the build SOURCE.txt describes
 *   node tests/linda-levels.test.js */
"use strict";
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const ROOT = path.resolve(__dirname, ".."), createLindaLevels = require("../src/linda-levels.js");
let pass = 0, fail = 0; const check = (ok, msg) => { if (ok) { pass++; console.log("PASS " + msg); } else { fail++; console.error("FAIL " + msg); } };
const SR = 44100, near = (a, b, e) => Math.abs(a - b) <= e;

(async () => {
  const linda = await import("../src/linda/linda_wasm.js");
  linda.initSync({ module: fs.readFileSync(path.join(ROOT, "src/linda/linda_wasm_bg.wasm")) });
  const { measure, version } = createLindaLevels(linda);
  const sines = (sec, level) => Float32Array.from({ length: Math.round(sec * SR) }, (_, i) => { const t = i / SR; return level(t) * (0.6 * Math.sin(2 * Math.PI * 100 * t) + 0.3 * Math.sin(2 * Math.PI * 1500 * t)); });

  { // 16 bars of 2 s; bars 8-11 are full, the rest 20 dB down. 4 blocks, so the loudest 30 % is one block: the full one.
    const x = sines(32, t => t >= 16 && t < 24 ? 1 : 0.1), m = measure([x, x], SR, 2, 16), rms = 10 * Math.log10((0.36 + 0.09) / 2);
    check(JSON.stringify(m.loudBlocks) === "[2]" && near(m.loudRms, rms, 0.06), `1: the loud part is the loud block, at ${m.loudRms} dBFS (arithmetic: ${rms.toFixed(2)})`);
    const peak = x.reduce((p, v) => Math.max(p, Math.abs(v)), 0), crest = 20 * Math.log10(peak) - rms;
    check(near(m.crest, crest, 0.06) && near(m.peakDb, 20 * Math.log10(peak), 0.06), `1: crest ${m.crest} dB (${crest.toFixed(2)}), peak ${m.peakDb} dBFS`);
    check(near(m.balance[1], 80, 0.2) && near(m.balance[3], 20, 0.2) && near(m.balance.reduce((p, q) => p + q, 0), 100, 0.3), `1: balance ${m.balance.join(" / ")} (80 % at 100 Hz, 20 % at 1500 Hz)`); }

  { const a = sines(8, () => 0.5), half = a.map(v => v / 2), none = new Float32Array(a.length), width = r => measure([a, r], SR, 2, 4).width;
    check(width(a) === 0 && width(none) === 1 && near(width(half), 0.25 / 0.75, 0.005), `2: width of mono 0, one side only 1, right at half level ${width(half)} (1/3)`);
    const mono = measure([a], SR, 2, 4), both = measure([a, a], SR, 2, 4);
    check(mono.width === 0 && mono.loudRms === both.loudRms && mono.crest === both.crest, "2: one channel reads like the same sound on both"); }

  { const hit = offset => { const x = new Float32Array(16 * SR); for (let b = 0; b < 8; b++) for (let i = 0; i < 0.2 * SR; i++) { const t = i / SR; x[Math.round((2 * b + offset) * SR) + i] += 0.7 * Math.sin(2 * Math.PI * 45 * t) * Math.exp(-t * 15); if (i < 0.1 * SR) x[Math.round((2 * b + 1) * SR) + i] += 0.5 * Math.sin(2 * Math.PI * 160 * t) * Math.exp(-t * 20); } return measure([x], SR, 2, 8).balance; };
    const on = hit(0), off = hit(0.5);
    check(on.every((v, i) => near(v, off[i], 0.5)), `3: a kick on the bar line counts like one inside the bar (${on.slice(0, 2).join(" / ")} and ${off.slice(0, 2).join(" / ")})`); }

  { const m = measure([new Float32Array(8 * SR), new Float32Array(8 * SR)], SR, 2, 4);
    check(m.loudRms === null && m.crest === null && m.balance === null && m.width === null && m.peakDb === null, "4: silence has no level, crest, balance, width or peak"); }

  { let live = 0; const track = o => { live++; const free = o.free.bind(o); o.free = () => { live--; free(); }; return o; };
    const counted = { version: linda.version, LevelMeter: function (...a) { const m = track(new linda.LevelMeter(...a)), wrap = l => { const c = l.clone.bind(l); l.clone = () => wrap(c()); return track(l); }, region = m.measureRegion.bind(m); m.measureRegion = (...r) => wrap(region(...r)); return m; } };
    const x = sines(16, () => 0.5), L = createLindaLevels(counted); L.measure([x, x], SR, 2, 8); const after = live; let threw = false;
    const bad = x.slice(); bad[9 * SR] = NaN; try { L.measure([bad, x], SR, 2, 8); } catch (e) { threw = /finite/.test(e.message); }
    check(after === 0 && threw && live === 0, "5: nothing stays in WebAssembly memory after a measurement or an error"); }

  { const src = fs.readFileSync(path.join(ROOT, "src/linda/SOURCE.txt"), "utf8"), files = [...src.matchAll(/^([0-9a-f]{64})\s+(\S+)$/gm)];
    const wrong = files.filter(([, sha, f]) => crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "src/linda", f))).digest("hex") !== sha).map(m => m[2]);
    check(files.length === 3 && !wrong.length && src.includes(`Version ${version}`), `6: the three files of Linda ${version} match SOURCE.txt${wrong.length ? ": not " + wrong : ""}`); }

  console.log(`${pass} passed, ${fail} failed`); if (fail) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
