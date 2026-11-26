import type { EssentiaLike, WasmVector } from "./essentia";
import type { TuningResult } from "./types";
import { centsFrom440 } from "./theory";

export const DETUNE_THRESHOLD_CENTS = 5;

function median(xs: number[]): number {
  if (xs.length === 0) return 440;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Estimate A4 tuning reference in Hz. Uses Essentia's TuningFrequencyExtractor
 * (native per-frame estimates); we take the median across frames so a few noisy
 * (drum-heavy) frames don't drag the result. Returns both the Hz value fed to
 * key detection and the cents deviation for display.
 */
export function estimateTuning(essentia: EssentiaLike, signal: Float32Array): TuningResult {
  let out: { tuningFrequency: WasmVector } | null = null;
  let hz = 440;
  const vecIn = essentia.arrayToVector(signal);
  try {
    out = essentia.TuningFrequencyExtractor(vecIn, 4096, 2048);
    const v = out.tuningFrequency;
    const n = typeof v?.size === "function" ? v.size() : 0;
    if (n > 0) {
      const vals: number[] = [];
      for (let i = 0; i < n; i++) {
        const f = v.get(i);
        // Guard against absurd/zero estimates from silent or atonal frames.
        if (Number.isFinite(f) && f > 300 && f < 600) vals.push(f);
      }
      hz = median(vals);
    } else if (typeof (v as unknown as number) === "number") {
      hz = v as unknown as number;
    }
  } finally {
    out?.tuningFrequency?.delete?.();
    vecIn.delete();
  }

  // TuningFrequencyExtractor folds into one semitone, so values near a semitone
  // boundary can wrap (e.g. ~466 ≈ A#). Fold back into the 415..466 octave band
  // around 440 so we always report A4, not a neighbouring semitone.
  while (hz > 440 * Math.pow(2, 0.5 / 12)) hz /= Math.pow(2, 1 / 12);
  while (hz < 440 / Math.pow(2, 0.5 / 12)) hz *= Math.pow(2, 1 / 12);

  const cents = centsFrom440(hz);
  return {
    hz: Math.round(hz * 10) / 10,
    cents: Math.round(cents * 10) / 10,
    detuned: Math.abs(cents) >= DETUNE_THRESHOLD_CENTS,
  };
}
