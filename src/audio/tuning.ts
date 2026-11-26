import type { EssentiaLike } from "./essentia";
import type { TuningResult } from "./types";
import { centsFrom440 } from "./theory";

export const DETUNE_THRESHOLD_CENTS = 5;

// Ignore spectral peaks below this frequency when estimating tuning. Kick drums
// and 808 fundamentals dump a lot of inharmonic low-frequency energy that
// otherwise drags the tuning estimate (measured: a 440 Hz beat read as 434 Hz
// / -23 cents when the kick was included). Tonal content and bass *harmonics*
// above this floor still carry the true tuning.
const TUNING_MIN_FREQ = 150;
const FRAME_SIZE = 4096;
// Sparse hop (> frame size): we only need a global estimate, so we sample the
// track rather than analyze every frame. Keeps a 10-minute file fast and cheap
// on memory.
const HOP_SIZE = 8192;

function median(xs: number[]): number {
  if (xs.length === 0) return 440;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Estimate A4 tuning reference in Hz. For each sampled frame we take spectral
 * peaks above the kick band and ask Essentia's TuningFrequency for that frame's
 * reference; the median across frames is robust to a few noisy frames. The Hz
 * value is fed into key detection so detuned beats are keyed correctly.
 */
export function estimateTuning(essentia: EssentiaLike, signal: Float32Array): TuningResult {
  const vals: number[] = [];
  const frames = essentia.FrameGenerator(signal, FRAME_SIZE, HOP_SIZE);
  try {
    const n = frames.size();
    for (let i = 0; i < n; i++) {
      const frame = frames.get(i);
      const win = essentia.Windowing(frame, true, FRAME_SIZE, "blackmanharris62");
      const spec = essentia.Spectrum(win.frame, FRAME_SIZE);
      const peaks = essentia.SpectralPeaks(
        spec.spectrum,
        0.00005, // magnitudeThreshold
        5000, // maxFrequency
        100, // maxPeaks
        TUNING_MIN_FREQ, // minFrequency  <-- skip the kick
        "magnitude", // orderBy
        44100,
      );
      try {
        if (peaks.frequencies.size() > 0) {
          const tf = essentia.TuningFrequency(peaks.frequencies, peaks.magnitudes, 1);
          const f = tf.tuningFrequency;
          if (Number.isFinite(f) && f > 300 && f < 600) vals.push(f);
        }
      } finally {
        win.frame.delete();
        spec.spectrum.delete();
        peaks.frequencies.delete();
        peaks.magnitudes.delete();
      }
    }
  } finally {
    frames.delete();
  }

  let hz = median(vals);

  // TuningFrequency folds into one semitone; fold back into the octave band
  // around 440 so we always report A4, never a neighbouring semitone.
  const semi = Math.pow(2, 1 / 12);
  const halfSemi = Math.pow(2, 0.5 / 12);
  while (hz > 440 * halfSemi) hz /= semi;
  while (hz < 440 / halfSemi) hz *= semi;

  const cents = centsFrom440(hz);
  return {
    hz: Math.round(hz * 10) / 10,
    cents: Math.round(cents * 10) / 10,
    detuned: Math.abs(cents) >= DETUNE_THRESHOLD_CENTS,
  };
}
