// Thin typing + browser loader for the Essentia WASM backend.
//
// The analysis pipeline (analyze.ts) never imports Essentia directly — it takes
// an already-constructed instance. That lets the browser worker load the ES
// build (WASM inlined as base64) while the Node /eval harness loads the UMD
// build via require(). Same pipeline code, two environments.

/** The subset of Essentia's API the pipeline uses. All vector-returning calls
 *  hand back WASM `VectorFloat` objects that MUST be `.delete()`d. */
export interface EssentiaLike {
  version: string;
  arrayToVector(a: Float32Array): WasmVector;
  vectorToArray(v: WasmVector): Float32Array;
  KeyExtractor(
    audio: WasmVector,
    averageDetuningCorrection?: boolean,
    frameSize?: number,
    hopSize?: number,
    hpcpSize?: number,
    maxFrequency?: number,
    maximumSpectralPeaks?: number,
    minFrequency?: number,
    pcpThreshold?: number,
    profileType?: string,
    sampleRate?: number,
    spectralPeaksThreshold?: number,
    tuningFrequency?: number,
    weightType?: string,
    windowType?: string,
  ): { key: string; scale: string; strength: number };
  RhythmExtractor2013(
    signal: WasmVector,
    maxTempo?: number,
    method?: string,
    minTempo?: number,
  ): {
    bpm: number;
    confidence: number;
    ticks: WasmVector;
    estimates: WasmVector;
    bpmIntervals: WasmVector;
  };
  TuningFrequencyExtractor(
    signal: WasmVector,
    frameSize?: number,
    hopSize?: number,
  ): { tuningFrequency: WasmVector };
  TuningFrequency(
    frequencies: WasmVector,
    magnitudes: WasmVector,
    resolution?: number,
  ): { tuningFrequency: number; tuningCents: number };
  FrameGenerator(audio: Float32Array, frameSize?: number, hopSize?: number): WasmVectorVector;
  Windowing(
    frame: WasmVector,
    normalized?: boolean,
    size?: number,
    type?: string,
  ): { frame: WasmVector };
  Spectrum(frame: WasmVector, size?: number): { spectrum: WasmVector };
  SpectralPeaks(
    spectrum: WasmVector,
    magnitudeThreshold?: number,
    maxFrequency?: number,
    maxPeaks?: number,
    minFrequency?: number,
    orderBy?: string,
    sampleRate?: number,
  ): { frequencies: WasmVector; magnitudes: WasmVector };
}

export interface WasmVector {
  size(): number;
  get(i: number): number;
  delete(): void;
}
export interface WasmVectorVector {
  size(): number;
  get(i: number): WasmVector;
  delete(): void;
}

/** Construct an Essentia instance in the browser (or a worker). Loads the ES
 *  build lazily so the WASM is not in the landing-page critical path. */
export async function createEssentiaBrowser(): Promise<EssentiaLike> {
  const wasmMod = await import("essentia.js/dist/essentia-wasm.es.js");
  const coreMod = await import("essentia.js/dist/essentia.js-core.es.js");
  const Essentia = (coreMod as unknown as { default: EssentiaCtor }).default;

  // The emscripten module may be a factory, a promise, or already-initialised.
  const raw = (wasmMod as unknown as { EssentiaWASM: unknown }).EssentiaWASM;
  let backend: unknown = raw;
  if (typeof raw === "function") {
    backend = await (raw as () => Promise<unknown>)();
  } else if (raw && typeof (raw as { ready?: Promise<unknown> }).ready?.then === "function") {
    backend = await (raw as { ready: Promise<unknown> }).ready;
  }
  return new Essentia(backend) as unknown as EssentiaLike;
}

type EssentiaCtor = new (wasm: unknown, isDebug?: boolean) => unknown;
