// EXPERIMENT: measuring the sound with Linda in the analysis worker (docs/LINDA_LEVELS.md).
//   1. off (the default): its WebAssembly is never requested, and nothing about it is on the result
//   2. on (?linda=1): the result (and so what is saved, exported and compared) is exactly the same as without it; Linda's level,
//      crest, width and balance are shown separately in the findings, and none of them is saved
//   3. on: a saved teardown opens again and its audio can be attached (the peak check still recognises it)
//   4. on, but its file cannot be loaded: the console says why, and the teardown is ready as usual
//   5. on: cancelling ends the analysis
//   6. off and on: a teardown saved by the app, compared on the legacy page (same origin) with the SAME file, matches it: saved
//      values made one way are never set against values made another way
// TT_BROWSER=firefox|webkit runs it in another engine.    TT_APP_URL=... node tests/app-linda.test.js   (node tests/run-app-tests.js sets the URL)
"use strict";
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), playwright = require("playwright");
const ROOT = path.resolve(__dirname, ".."), URL_ = process.env.TT_APP_URL, SONG = path.join(ROOT, "test-songs", "pop127_Amaj.wav"), NAME = process.env.TT_BROWSER || "chromium";
if (!URL_) { console.error("set TT_APP_URL (see tests/run-app-tests.js)"); process.exit(2); }
/* A wide stereo version of the (16-bit) test song: the right channel is the left one inverted and quieter. The engine measures a mono
   mix, which cancels part of that; Linda measures both channels. On a mono or nearly mono file the two agree on level, and comparing a
   value from one with a value from the other would go unnoticed. */
function wideCopy() {
  const src = fs.readFileSync(SONG); let fmt = null, data = null;
  for (let p = 12; p + 8 <= src.length; ) { const id = src.toString("latin1", p, p + 4), n = src.readUInt32LE(p + 4); if (id === "fmt ") fmt = src.subarray(p + 8, p + 8 + n); if (id === "data") data = src.subarray(p + 8, p + 8 + n); p += 8 + n + (n & 1); }
  const channels = fmt.readUInt16LE(2), rate = fmt.readUInt32LE(4), frames = data.length / 2 / channels, out = Buffer.alloc(44 + frames * 4);
  out.write("RIFF", 0); out.writeUInt32LE(36 + frames * 4, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
  out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) { const l = data.readInt16LE(i * 2 * channels); out.writeInt16LE(l, 44 + i * 4); out.writeInt16LE(Math.round(-0.3 * l), 46 + i * 4); }
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "tt-linda-")), "wide.wav"); fs.writeFileSync(file, out); return file;
}
(async () => {
  const guard = setTimeout(() => { console.error("test timed out"); process.exit(1); }, 300000);
  const b = await playwright[NAME].launch(), errs = []; let failed = 0; const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); if (!ok) failed++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const open = async (query, before) => { const p = await ctx.newPage(); p.wasm = []; p.warnings = []; p.on("pageerror", e => errs.push(String(e))); p.on("console", m => { if (m.type() === "warning") p.warnings.push(m.text()); });
    p.on("request", r => { if (/linda.*\.wasm/.test(r.url())) p.wasm.push(r.url()); }); if (before) await before(p); await p.goto(`${URL_}index.html${query}`); await p.waitForTimeout(400); return p; };
  const ready = p => p.waitForFunction(() => /Teardown ready|Couldn/.test(document.querySelector("#status").textContent), null, { timeout: 120000 });
  const analyse = async (p, song = SONG) => { await p.setInputFiles("#file", song); await ready(p); await p.waitForTimeout(300); };
  const read = p => p.evaluate(() => { const a = window.__td, { width, loudRms, crest, balance, peakDb, ...rest } = JSON.parse(JSON.stringify(a)); return { sound: { width, loudRms, crest, balance, peakDb }, rest: JSON.stringify(rest), linda: a.linda ? JSON.parse(JSON.stringify(a.linda)) : null, saved: JSON.stringify(a).includes("linda") || Object.values({ ...localStorage }).some(v => /linda/i.test(v)), page: document.body.textContent }; });
  const sorted = o => JSON.stringify(Object.entries(o).sort()), same = (x, y) => sorted(x) === sorted(y);

  const off = await open(""); await analyse(off); const A = await read(off);
  check(off.wasm.length === 0 && A.linda === null && !A.saved, "1: off by default: its file is not requested and the result says nothing of it"); await off.close();

  const on = await open("?linda=1"); await analyse(on); const B = await read(on);
  check(on.wasm.length === 1 && new URL(on.wasm[0]).origin === new URL(URL_).origin, "2: on: one request, to this site");
  check(!!B.linda && !B.linda.error, "2: Linda measured the track");
  check(same(B.sound, A.sound) && B.rest === A.rest, "2: the result is identical with it on: level, crest, width and balance stay the engine's");
  { const m = (B.linda && B.linda.linda) || {}, shown = await on.locator('[data-finding="linda"]').textContent({ timeout: 2000 }).catch(() => "");
    check(JSON.stringify(m.balance) !== JSON.stringify(A.sound.balance) && shown.includes(`${m.loudRms} dBFS`) && shown.includes(`${m.crest} dB`) && (m.balance || []).every(v => shown.includes(`${v}%`)), `2: Linda's values are shown separately (balance ${A.sound.balance.join("/")} engine, ${(m.balance || []).join("/")} Linda)`); }
  check(B.page.includes(`Crest factor${A.sound.crest} dB`) && !B.saved, "2: the findings keep the engine's values, and nothing of Linda's is saved");
  { await on.locator('select[aria-label="Set the key yourself"]').selectOption("C minor"); await on.waitForTimeout(300);
    check(await on.locator('[data-finding="linda"]').count() === 1 && !(await read(on)).saved, "2: a key correction keeps Linda's block, and still saves nothing of it"); }

  { await on.reload(); await on.waitForTimeout(400); await on.click("#recent-btn"); await on.click("#hist .h-open"); await on.waitForTimeout(500);
    const D = await read(on); check(same(D.sound, A.sound) && D.linda === null, "3: the saved teardown opens with the engine's numbers");
    await on.setInputFiles("#attach", SONG); await on.waitForSelector('button[aria-label="Play"]', { timeout: 20000 });
    check(await on.locator("#attach-btn").count() === 0, "3: its audio is recognised and attached"); await on.close(); }

  const blocked = await open("?linda=1", p => p.route(/linda.*\.wasm/, r => r.abort())); await analyse(blocked); const C = await read(blocked);
  check(same(C.sound, A.sound) && !!C.linda.error && blocked.warnings.some(w => /Linda could not measure/.test(w)), `4: if it cannot load, the console says so ("${(C.linda.error || "").slice(0, 60)}")`); await blocked.close();

  { const p = await open("?linda=1"); // Esc-equivalent: cancel as soon as the analysis says it has started
    await p.evaluate(() => { const st = document.querySelector("#status"), mo = new MutationObserver(() => { if (/Finding the tempo/.test(st.textContent)) { mo.disconnect(); document.querySelector("#cancel").click(); } }); mo.observe(st, { childList: true, characterData: true, subtree: true }); });
    await p.setInputFiles("#file", SONG); await p.waitForFunction(() => /cancelled/i.test(document.querySelector("#status").textContent), null, { timeout: 60000 }); await p.waitForTimeout(3000);
    check(await p.evaluate(() => !window.__td) && p.wasm.length === 0, "5: cancelling ends the analysis, and Linda never loads"); await p.close(); }

  const WIDE = wideCopy();
  for (const [query, label] of [["", "off"], ["?linda=1", "on"]]) { // its own context each time: an empty history, one saved teardown
    const c = await b.newContext(), origin = URL_.replace(/app\/dist\/bench\/$/, ""), page = async url => { const p = await c.newPage(); p.on("pageerror", e => errs.push(String(e))); await p.goto(url); await p.waitForTimeout(400); return p; };
    const app = await page(`${URL_}index.html${query}`); await analyse(app, WIDE); await app.close();
    const legacy = await page(`${origin}index.html#teardown`); await legacy.click("#hist button"); await legacy.waitForTimeout(500);
    await legacy.setInputFiles("#mine", WIDE); await legacy.waitForFunction(() => /Compared|Couldn/.test(document.querySelector("#compare .status").textContent), null, { timeout: 120000 });
    const got = await legacy.evaluate(() => { const c = document.querySelector("#compare"); return { score: parseInt(c.querySelector(".stats").textContent, 10), fixes: [...c.querySelectorAll(".layers h3")].map(h => h.textContent) }; });
    check(got.score === 100 && got.fixes.length === 0, `6: ${label}: the saved teardown compared with its own file matches it (score ${got.score}%${got.fixes.length ? "; " + got.fixes.join("; ") : ""})`); await c.close(); }
  fs.rmSync(path.dirname(WIDE), { recursive: true, force: true });

  check(errs.length === 0, `no page errors${errs.length ? ": " + errs[0] : ""}`);
  await b.close(); clearTimeout(guard); console.log(`${NAME}: ${failed ? failed + " failed" : "all passed"}`); if (failed) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
