// EXPERIMENT: measuring the sound with Linda in the analysis worker (docs/LINDA_LEVELS.md).
//   1. off (the default): its WebAssembly is never requested, and nothing about it is on the result
//   2. on (?linda=1): width, level, crest and balance are Linda's, shown in the findings; the peak is the engine's; tempo, key, chords,
//      drums and sections are untouched; nothing of the comparison is saved
//   3. on: a saved teardown opens again and its audio can be attached (the peak check still recognises it)
//   4. on, but its file cannot be loaded: the engine's values stay, the console says why, and the teardown is ready as usual
//   5. on: cancelling ends the analysis
// TT_BROWSER=firefox|webkit runs it in another engine.    TT_APP_URL=... node tests/app-linda.test.js   (node tests/run-app-tests.js sets the URL)
"use strict";
const path = require("node:path"), playwright = require("playwright");
const ROOT = path.resolve(__dirname, ".."), URL_ = process.env.TT_APP_URL, SONG = path.join(ROOT, "test-songs", "pop127_Amaj.wav"), NAME = process.env.TT_BROWSER || "chromium";
if (!URL_) { console.error("set TT_APP_URL (see tests/run-app-tests.js)"); process.exit(2); }
(async () => {
  const guard = setTimeout(() => { console.error("test timed out"); process.exit(1); }, 300000);
  const b = await playwright[NAME].launch(), errs = []; let failed = 0; const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); if (!ok) failed++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const open = async (query, before) => { const p = await ctx.newPage(); p.wasm = []; p.warnings = []; p.on("pageerror", e => errs.push(String(e))); p.on("console", m => { if (m.type() === "warning") p.warnings.push(m.text()); });
    p.on("request", r => { if (/linda.*\.wasm/.test(r.url())) p.wasm.push(r.url()); }); if (before) await before(p); await p.goto(`${URL_}index.html${query}`); await p.waitForTimeout(400); return p; };
  const ready = p => p.waitForFunction(() => /Teardown ready|Couldn/.test(document.querySelector("#status").textContent), null, { timeout: 120000 });
  const analyse = async p => { await p.setInputFiles("#file", SONG); await ready(p); await p.waitForTimeout(300); };
  const read = p => p.evaluate(() => { const a = window.__td, { width, loudRms, crest, balance, peakDb, ...rest } = JSON.parse(JSON.stringify(a)); return { sound: { width, loudRms, crest, balance, peakDb }, rest: JSON.stringify(rest), linda: a.linda ? JSON.parse(JSON.stringify(a.linda)) : null, saved: JSON.stringify(a).includes("linda") || Object.values({ ...localStorage }).some(v => /linda/i.test(v)), page: document.body.textContent }; });
  const sorted = o => JSON.stringify(Object.entries(o).sort()), same = (x, y) => sorted(x) === sorted(y);

  const off = await open(""); await analyse(off); const A = await read(off);
  check(off.wasm.length === 0 && A.linda === null && !A.saved, "1: off by default: its file is not requested and the result says nothing of it"); await off.close();

  const on = await open("?linda=1"); await analyse(on); const B = await read(on);
  check(on.wasm.length === 1 && new URL(on.wasm[0]).origin === new URL(URL_).origin, "2: on: one request, to this site");
  check(!!B.linda && !B.linda.error && same(B.linda.engine, A.sound), "2: the engine's own values are the same as without it");
  { const { width, loudRms, crest, balance } = B.linda.linda; check(same(B.sound, { width, loudRms, crest, balance, peakDb: A.sound.peakDb }), `2: level, crest, width and balance are Linda's, the peak is the engine's (crest ${A.sound.crest} -> ${B.sound.crest}, balance ${A.sound.balance.join("/")} -> ${B.sound.balance.join("/")})`); }
  check(B.rest === A.rest, "2: everything else in the result is identical");
  check(B.page.includes(`Crest factor${B.sound.crest} dB`), "2: the findings show it"); check(!B.saved, "2: the comparison is not saved");

  { await on.reload(); await on.waitForTimeout(400); await on.click("#recent-btn"); await on.click("#hist .h-open"); await on.waitForTimeout(500);
    const D = await read(on); check(same(D.sound, B.sound) && D.linda === null, "3: the saved teardown opens with the same numbers");
    await on.setInputFiles("#attach", SONG); await on.waitForSelector('button[aria-label="Play"]', { timeout: 20000 });
    check(await on.locator("#attach-btn").count() === 0, "3: its audio is recognised and attached"); await on.close(); }

  const blocked = await open("?linda=1", p => p.route(/linda.*\.wasm/, r => r.abort())); await analyse(blocked); const C = await read(blocked);
  check(same(C.sound, A.sound) && !!C.linda.error && blocked.warnings.some(w => /Linda could not measure/.test(w)), `4: if it cannot load, the engine's values stay and the console says so ("${(C.linda.error || "").slice(0, 60)}")`); await blocked.close();

  { const p = await open("?linda=1"); // Esc-equivalent: cancel as soon as the analysis says it has started
    await p.evaluate(() => { const st = document.querySelector("#status"), mo = new MutationObserver(() => { if (/Finding the tempo/.test(st.textContent)) { mo.disconnect(); document.querySelector("#cancel").click(); } }); mo.observe(st, { childList: true, characterData: true, subtree: true }); });
    await p.setInputFiles("#file", SONG); await p.waitForFunction(() => /cancelled/i.test(document.querySelector("#status").textContent), null, { timeout: 60000 }); await p.waitForTimeout(3000);
    check(await p.evaluate(() => !window.__td) && p.wasm.length === 0, "5: cancelling ends the analysis, and Linda never loads"); await p.close(); }

  check(errs.length === 0, `no page errors${errs.length ? ": " + errs[0] : ""}`);
  await b.close(); clearTimeout(guard); console.log(`${NAME}: ${failed ? failed + " failed" : "all passed"}`); if (failed) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
