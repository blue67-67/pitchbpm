import type { EssentiaLike } from "./essentia";
import type { AnalysisResult, AnalyzeOptions } from "./types";
import { estimateTuning } from "./tuning";
import { detectKey, DEFAULT_PROFILES } from "./key";
import { detectBpm } from "./bpm";

const DEFAULTS = {
  // Default key profile + candidates. Chosen from /eval measurements; `edma`
  // (electronic/dance) tends to beat classical profiles on beats. Re-run
  // `npm run eval` after adding labeled beats and update these if the numbers say so.
  defaultProfile: "edma",
  profiles: [...DEFAULT_PROFILES],
  segmentSec: 12,
  segmentHopSec: 6,
};

/**
 * The whole analysis pipeline. Environment-agnostic: give it an Essentia
 * instance + mono samples and it returns the result. Used unchanged by the
 * browser worker and the Node /eval harness, so what we measure is what ships.
 */
export function analyze(
  essentia: EssentiaLike,
  samples: Float32Array,
  sampleRate: number,
  options: AnalyzeOptions = {},
): AnalysisResult {
  const opts = { ...DEFAULTS, ...options };
  const report = opts.onProgress ?? (() => {});
  const t0 = now();

  report(0.05, "Measuring tuning");
  const tuning = estimateTuning(essentia, samples);

  report(0.3, "Detecting key");
  const key = detectKey(essentia, samples, sampleRate, tuning.hz, {
    profiles: opts.profiles,
    defaultProfile: opts.defaultProfile,
    segmentSec: opts.segmentSec,
    segmentHopSec: opts.segmentHopSec,
  });

  report(0.75, "Finding tempo");
  const bpm = detectBpm(essentia, samples);

  report(1, "Done");

  return {
    key,
    tuning,
    bpm,
    durationSec: samples.length / sampleRate,
    sampleRate,
    analyzedMs: Math.round(now() - t0),
  };
}

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}
