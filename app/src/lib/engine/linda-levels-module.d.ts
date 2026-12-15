// Types for the canonical ../../../../src/linda-levels.js (imported as "$lindalevels"): the module exports a factory.
import type { LevelMeter, LevelReport } from "../../../../src/linda/linda_wasm.js";

export interface LindaLevels {
  peakDb: number | null; width: number | null; loudRms: number | null; crest: number | null; balance: number[] | null;
  loudBlocks: number[]; detail: { whole: LevelReport; loud: LevelReport };
}
export interface LindaMeasurer {
  measure(channels: Float32Array[], sampleRate: number, barSec: number, nBars: number): LindaLevels;
  readonly version: string;
}
declare function createLindaLevels(linda: { LevelMeter: typeof LevelMeter; version(): string }): LindaMeasurer;
export default createLindaLevels;
