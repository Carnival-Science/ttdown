/* Level, dynamics, stereo width and frequency balance, measured by Linda (src/linda/) and arranged the way this app reports them.
 * An EXPERIMENT, off by default: docs/LINDA_LEVELS.md says what differs from src/engine.js and why, and how it was compared.
 *
 *   createLindaLevels(linda).measure([L, R] or [mono], sampleRate, barSec, nBars)
 *     -> { width, loudRms, crest, balance, peakDb }   the engine's fields, same units and rounding; null where there is no answer
 *      + { loudBlocks, detail }                       what it was based on, for comparisons
 *
 * Linda measures regions and knows nothing of music. What belongs to this app stays here: regions are bars of the tempo the engine
 * found, "the loud part" is the loudest 30 % of blocks of 8 bars (4 in a short song), and the bands are the engine's.
 * A classic UMD script like the other shared modules: module.exports in Node, a global in a plain page. */
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else root.createLindaLevels = make(); })(typeof self !== "undefined" ? self : this, function () {
"use strict";
const EDGES = [20, 60, 250, 800, 2500, 6000, 11000], SILENT_DB = -120; // the engine's bands, and its level for a bar of silence

return function createLindaLevels(linda) {
  const value = o => o.status === "measured" ? o.value : null;
  const round = (v, digits) => v === null ? null : +v.toFixed(digits);

  function measure(channels, sampleRate, barSec, nBars) {
    const n = channels[0].length, meter = new linda.LevelMeter(sampleRate, channels.length, new Float32Array(EDGES)), held = [];
    const keep = l => { held.push(l); return l; }, at = bar => Math.min(n, Math.round(bar * barSec * sampleRate));
    try {
      const bars = Array.from({ length: nBars }, (_, b) => keep(meter.measureRegion(channels, at(b), at(b + 1))));
      // the engine's blocks: the mean of the bars' levels in dB, then the loudest 30 %
      const size = nBars >= 48 ? 8 : 4, blocks = [];
      for (let s = 0; s < nBars; s += size) {
        const of = bars.slice(s, s + size), db = of.map(l => value(l.report().rmsDbfs) ?? SILENT_DB);
        blocks.push({ index: s / size, of, db: db.reduce((p, q) => p + q, 0) / db.length });
      }
      const loud = blocks.slice().sort((a, b) => b.db - a.db).slice(0, Math.max(1, Math.round(blocks.length * 0.3)));
      const total = list => { const t = keep(list[0].clone()); list.slice(1).forEach(l => t.merge(l)); return t; };
      const part = total(loud.flatMap(b => b.of)).report(), whole = total([...bars, keep(meter.measureRegion(channels, at(nBars), n))]).report();
      const f = value(whole.sideEnergyFraction), shares = value(part.bandShares);
      return {
        peakDb: round(value(whole.samplePeakDbfs), 1),
        // the engine's width is sqrt(side / mid); Linda reports side / (side + mid). One channel has no sides.
        width: channels.length === 1 ? 0 : f === null ? null : round(Math.sqrt(f / Math.max(1 - f, 1e-6)), 2),
        loudRms: round(value(part.rmsDbfs), 1), crest: round(value(part.crestDb), 1),
        balance: shares && shares.map(s => round(100 * s, 1)),
        loudBlocks: loud.map(b => b.index).sort((a, b) => a - b), detail: { whole, loud: part },
      };
    } finally { held.forEach(l => l.free()); meter.free(); }
  }
  return Object.freeze({ measure, version: linda.version() });
};
});
