// The analysis, off the page's main thread. The engine's analysis stages are long synchronous loops (several seconds each on a full
// track); run on the page they stop every frame, so the motif, the progress bar and the cycling copy freeze. Here they run in a Web
// Worker on the same canonical engine (src/engine.js): the page decodes the file (the browser's decoder needs a page) and posts the
// samples; this runs analyzeDecoded() on them, unchanged, and posts back progress, the engine's counters and the result.
/* eslint-disable @typescript-eslint/no-explicit-any */
import createEngine from "$engine";
import { TimeMap } from "../timemap";
import type { Forced } from "./engine-module";
import type { AnalysisResult, LindaComparison } from "./types";
import createLindaLevels from "$lindalevels";
import initLinda, * as linda from "$linda";

const engine = createEngine({ TimeMap });
const post = (m: unknown) => (self as unknown as Worker).postMessage(m);
const stats = () => ({ ...engine.ANALYSIS_STATS });

/* EXPERIMENT (docs/LINDA_LEVELS.md), only when the page asks for it: measure level, crest, width and balance with Linda and put them in
   the result in place of the engine's. The engine's peak stays: saved teardowns recognise re-attached audio by it. Linda's WebAssembly is
   fetched here, so a page that does not ask never downloads it. If anything fails, the engine's values stay and the reason is reported. */
async function measureWithLinda(result: AnalysisResult, channels: Float32Array[], sampleRate: number): Promise<LindaComparison> {
  const engineValues = { width: result.width, loudRms: result.loudRms, crest: result.crest, balance: result.balance, peakDb: result.peakDb };
  try {
    const t0 = performance.now(); const wasm = await initLinda(); const t1 = performance.now();
    const { measure, version } = createLindaLevels(linda), got = measure(channels, sampleRate, result.barSec, result.nBars), t2 = performance.now();
    if (got.width !== null) result.width = got.width;
    if (got.loudRms !== null) result.loudRms = got.loudRms;
    if (got.crest !== null) result.crest = got.crest;
    if (got.balance !== null) result.balance = got.balance;
    return { version, engine: engineValues, linda: got, loadMs: t1 - t0, measureMs: t2 - t1, wasmBytes: wasm.memory.buffer.byteLength };
  } catch (err: any) { return { error: err?.message || String(err), engine: engineValues }; }
}

self.onmessage = async (e: MessageEvent<{ L: Float32Array; R: Float32Array | null; sampleRate: number; duration: number; forced?: Forced; linda?: boolean }>) => {
  const { L, R, sampleRate, duration, forced } = e.data;
  // what analyzeDecoded() reads from an AudioBuffer: its channels, their count and the duration
  const buf = { numberOfChannels: R ? 2 : 1, length: L.length, sampleRate, duration, getChannelData: (i: number) => (i > 0 && R ? R : L) } as unknown as AudioBuffer;
  try {
    // compare = true: the engine does not attach this stand-in buffer to the result (the page attaches the real one)
    const result = await engine.analyzeDecoded(buf, (pct, msg) => post({ type: "progress", pct, msg, stats: stats() }), true, undefined, forced);
    const compared = e.data.linda ? await measureWithLinda(result, R ? [L, R] : [L], sampleRate) : null;
    post({ type: "done", linda: compared, result, grid: Object.getOwnPropertyDescriptor(result, "grid")?.value ?? null, stats: stats() });
  } catch (err: any) {
    post({ type: "error", limit: err instanceof engine.InputLimitError, name: err?.name || "Error", message: err?.message || String(err), stats: stats() });
  }
};
