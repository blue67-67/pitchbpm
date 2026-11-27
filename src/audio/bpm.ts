import type { EssentiaLike } from "./essentia";
import type { BpmResult, Confidence } from "./types";

// RhythmExtractor2013 multifeature confidence is roughly 0..5.32.
const CONF_MAX = 5.32;

function fmtTempo(bpm: number): { text: string; isInt: boolean } {
  const rounded = Math.round(bpm);
  const frac = Math.abs(bpm - rounded);
  // Clearly non-integer (e.g. 139.5) -> one decimal; otherwise integer.
  if (frac >= 0.2 && frac <= 0.8) return { text: bpm.toFixed(1), isInt: false };
  return { text: String(rounded), isInt: true };
}

/**
 * Resolve the octave (half/double) ambiguity using a prior suited to modern rap:
 * trap/plugg beats are frequently tracked at half speed, and producers usually
 * label the higher value (e.g. "140", felt as 70). We promote a half-time
 * reading into the 120-175 "sweet spot" when doubling lands there.
 */
function chooseOctave(raw: number): { main: number; alt: number; altLabel: "half-time" | "double-time" } {
  let main = raw;

  if (raw < 85 && raw * 2 >= 120 && raw * 2 < 170) {
    main = raw * 2; // promote likely half-time trap reading (70->140, 80->160)
  } else if (raw > 185) {
    main = raw / 2; // obvious double-time over-count
  }

  // Partner reading: the musically sensible octave on the other side.
  const alt = main >= 110 ? main / 2 : main * 2;
  const altLabel: "half-time" | "double-time" = alt < main ? "half-time" : "double-time";
  return { main, alt, altLabel };
}

export function detectBpm(essentia: EssentiaLike, signal: Float32Array): BpmResult {
  const vec = essentia.arrayToVector(signal);
  let raw = 0;
  let confRaw = 0;
  let beats: number[] = [];
  try {
    const r = essentia.RhythmExtractor2013(vec, 208, "multifeature", 40);
    raw = r.bpm;
    confRaw = r.confidence;
    // Capture the actual beat positions (seconds) before freeing the vectors —
    // these drive the waveform beat grid and the synced metronome.
    try {
      beats = Array.from(essentia.vectorToArray(r.ticks)).map((t) => Math.round(t * 1000) / 1000);
    } catch {
      beats = [];
    }
    r.ticks?.delete?.();
    r.estimates?.delete?.();
    r.bpmIntervals?.delete?.();
  } finally {
    vec.delete();
  }

  const { main, alt, altLabel } = chooseOctave(raw);
  const mainFmt = fmtTempo(main);
  const altFmt = fmtTempo(alt);

  const confidenceScore = Math.max(0, Math.min(1, confRaw / CONF_MAX));
  let confidence: Confidence = "low";
  if (confRaw >= 3.5) confidence = "high";
  else if (confRaw >= 1.5) confidence = "medium";

  return {
    bpm: main,
    bpmDisplay: mainFmt.text,
    isInteger: mainFmt.isInt,
    alt,
    altDisplay: altFmt.text,
    altLabel,
    confidence,
    confidenceScore: Math.round(confidenceScore * 100) / 100,
    raw: Math.round(raw * 10) / 10,
    beats,
  };
}
