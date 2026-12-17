/* tslint:disable */
/* eslint-disable */

/** A value that follows from the samples, or the reason there is none. */
export type Outcome<T> =
| { status: "measured"; value: T }
| { status: "not_applicable"; reason: "silent" | "too_long" | "not_stereo" };

/** Levels of everything a meter heard. See `LevelMeter`. */
export interface LevelReport {
    /** Frames measured, per channel. */
    frames: number;
    sampleRate: number;
    /** Largest sample in any channel, in dBFS. Not a true peak. */
    samplePeakDbfs: Outcome<number>;
    /** Mean over channels and time. A full-scale sine reads -3.01. Not a loudness. */
    rmsDbfs: Outcome<number>;
    /** Sample peak minus RMS. */
    crestDb: Outcome<number>;
    /** 0 for mono, 0.5 for unrelated channels, 1 for exact opposites. */
    sideEnergyFraction: Outcome<number>;
    /** The edges the meter was made with, in Hz. */
    bandEdgesHz: number[];
    /** Each band's share of the energy between the first and last edge. */
    bandShares: Outcome<number[]>;
}



/**
 * Measures level, dynamics, stereo and frequency balance of regions of audio.
 * Call `free()` when done with it.
 */
export class LevelMeter {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Measure frames `start` up to but not including `end` of whole recordings,
     * one array per channel, and forget everything heard before.
     */
    measureRegion(channelData: Float32Array[], start: number, end: number): Levels;
    /**
     * `bandEdgesHz` must rise: each neighbouring pair is a band. Pass an empty
     * array to skip frequency analysis.
     */
    constructor(sampleRate: number, channels: number, bandEdgesHz: Float32Array | number[]);
}

/**
 * Levels of one or more regions. Call `free()` when done with it.
 */
export class Levels {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * A separate copy to merge into.
     */
    clone(): Levels;
    /**
     * Add another region, as if both had been measured together.
     */
    merge(other: Levels): void;
    /**
     * Everything, as a plain object.
     */
    report(): LevelReport;
}

/**
 * The version of the library behind these bindings.
 */
export function version(): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_levelmeter_free: (a: number, b: number) => void;
    readonly __wbg_levels_free: (a: number, b: number) => void;
    readonly levelmeter_measureRegion: (a: number, b: any, c: number, d: number) => [number, number, number];
    readonly levelmeter_new: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly levels_clone: (a: number) => number;
    readonly levels_merge: (a: number, b: number) => [number, number];
    readonly levels_report: (a: number) => any;
    readonly version: () => [number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
