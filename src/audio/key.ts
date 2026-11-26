import type { EssentiaLike, WasmVector } from "./essentia";
import type { KeyResult, KeyCandidate, Confidence } from "./types";
import {
  pcIndex,
  pcName,
  keyLabel,
  relativeKey,
  parallelKey,
  scaleNotes,
  camelot,
  type Scale,
} from "./theory";

export const DEFAULT_PROFILES = ["edma", "bgate", "temperley", "krumhansl", "shaath"] as const;

interface RawKey {
  tonic: number;
  scale: Scale;
  strength: number;
}

function parseKey(r: { key: string; scale: string; strength: number }): RawKey {
  return {
    tonic: pcIndex(r.key),
    scale: (r.scale === "major" ? "major" : "minor") as Scale,
    strength: Number.isFinite(r.strength) ? r.strength : 0,
  };
}

function keyId(tonic: number, scale: Scale): number {
  return tonic * 2 + (scale === "major" ? 0 : 1);
}

function runKey(
  essentia: EssentiaLike,
  vec: WasmVector,
  profile: string,
  sampleRate: number,
  tuningHz: number,
): RawKey {
  const r = essentia.KeyExtractor(
    vec,
    true, // averageDetuningCorrection
    4096, // frameSize
    4096, // hopSize
    12, // hpcpSize
    3500, // maxFrequency
    60, // maximumSpectralPeaks
    25, // minFrequency
    0.2, // pcpThreshold
    profile, // profileType
    sampleRate,
    0.0001, // spectralPeaksThreshold
    tuningHz, // tuningFrequency  <-- detuned beats keyed correctly
    "cosine", // weightType
    "hann", // windowType
  );
  return parseKey(r);
}

/** Is `b` the relative / parallel / fifth of `a`? Used for confidence + runner-up. */
function relationship(a: RawKey, b: RawKey): "same" | "relative" | "parallel" | "fifth" | "other" {
  if (a.tonic === b.tonic && a.scale === b.scale) return "same";
  const rel = relativeKey(a.tonic, a.scale);
  if (rel.tonic === b.tonic && rel.scale === b.scale) return "relative";
  const par = parallelKey(a.tonic, a.scale);
  if (par.tonic === b.tonic && par.scale === b.scale) return "parallel";
  // perfect fifth up/down, same mode
  if (a.scale === b.scale && ((a.tonic + 7) % 12 === b.tonic || (a.tonic + 5) % 12 === b.tonic))
    return "fifth";
  return "other";
}

export interface DetectKeyOpts {
  profiles: string[];
  defaultProfile: string;
  segmentSec: number;
  segmentHopSec: number;
}

export function detectKey(
  essentia: EssentiaLike,
  signal: Float32Array,
  sampleRate: number,
  tuningHz: number,
  opts: DetectKeyOpts,
): KeyResult {
  const fullVec = essentia.arrayToVector(signal);

  // 1. Full-track, every candidate profile (cross-profile cross-check).
  const perProfileRaw = new Map<string, RawKey>();
  for (const p of opts.profiles) {
    perProfileRaw.set(p, runKey(essentia, fullVec, p, sampleRate, tuningHz));
  }
  const defRaw = perProfileRaw.get(opts.defaultProfile)!;

  // 2. Segment voting with the default profile.
  const segLen = Math.floor(opts.segmentSec * sampleRate);
  const segHop = Math.max(1, Math.floor(opts.segmentHopSec * sampleRate));
  const segResults: RawKey[] = [];
  if (signal.length > segLen) {
    for (let start = 0; start + segLen <= signal.length; start += segHop) {
      const sub = signal.subarray(start, start + segLen);
      const sv = essentia.arrayToVector(sub);
      try {
        segResults.push(runKey(essentia, sv, opts.defaultProfile, sampleRate, tuningHz));
      } finally {
        sv.delete();
      }
    }
  }
  fullVec.delete();

  // 3. Weighted vote. Full-track default profile is the anchor (weight 3);
  //    other profiles' full-track results weight 1; each segment weights by its
  //    own strength (capped) so stable segments count more.
  const votes = new Map<number, { cand: RawKey; weight: number }>();
  const add = (k: RawKey, w: number) => {
    const id = keyId(k.tonic, k.scale);
    const cur = votes.get(id);
    if (cur) cur.weight += w;
    else votes.set(id, { cand: k, weight: w });
  };
  add(defRaw, 3 * Math.max(0.1, defRaw.strength));
  for (const [p, r] of perProfileRaw) {
    if (p === opts.defaultProfile) continue;
    add(r, 1 * Math.max(0.1, r.strength));
  }
  for (const s of segResults) add(s, Math.max(0.1, Math.min(1, s.strength)));

  const ranked = [...votes.values()].sort((a, b) => b.weight - a.weight);
  const winner = ranked[0].cand;
  const second = ranked[1]?.cand;
  const totalWeight = ranked.reduce((s, r) => s + r.weight, 0);
  const winnerShare = ranked[0].weight / totalWeight;

  // 4. Confidence from: winner vote share, default-profile strength, and how
  //    many candidate profiles agreed with the winner.
  const profilesAgreeing = [...perProfileRaw.values()].filter(
    (r) => keyId(r.tonic, r.scale) === keyId(winner.tonic, winner.scale),
  ).length;
  const profileAgreement = profilesAgreeing / opts.profiles.length;
  const meanStrength = defRaw.strength;
  const confidenceScore = clamp01(0.5 * winnerShare + 0.3 * profileAgreement + 0.2 * meanStrength);

  let confidence: Confidence = "low";
  if (confidenceScore >= 0.72 && profileAgreement >= 0.6) confidence = "high";
  else if (confidenceScore >= 0.5) confidence = "medium";

  // 5. Tonal clarity — is there a key at all? Drum-only loops have low strength
  //    and scattered segment votes.
  const tonalClarity = clamp01(0.6 * meanStrength + 0.4 * winnerShare);
  const hasTonalCenter = meanStrength >= 0.08 && tonalClarity >= 0.12;

  // 6. Runner-up: show when it's close, or when it's a classic confusion
  //    (relative / parallel / fifth) even if a bit further behind.
  let runnerUp: KeyCandidate | undefined;
  if (second) {
    const secondShare = ranked[1].weight / totalWeight;
    const rel = relationship(winner, second);
    const close = secondShare >= winnerShare * 0.6;
    const classicConfusion = rel === "relative" || rel === "parallel" || rel === "fifth";
    if (close || (classicConfusion && secondShare >= winnerShare * 0.4)) {
      runnerUp = {
        tonic: second.tonic,
        scale: second.scale,
        label: keyLabel(second.tonic, second.scale),
        score: Math.round(secondShare * 100) / 100,
      };
    }
  }

  const rel = relativeKey(winner.tonic, winner.scale);
  const perProfile: Record<string, string> = {};
  for (const [p, r] of perProfileRaw) perProfile[p] = keyLabel(r.tonic, r.scale);

  return {
    tonic: winner.tonic,
    scale: winner.scale,
    label: keyLabel(winner.tonic, winner.scale),
    relativeLabel: keyLabel(rel.tonic, rel.scale),
    camelot: camelot(winner.tonic, winner.scale),
    scaleNotes: scaleNotes(winner.tonic, winner.scale),
    confidence,
    confidenceScore: Math.round(confidenceScore * 100) / 100,
    runnerUp,
    tonalClarity: Math.round(tonalClarity * 100) / 100,
    hasTonalCenter,
    perProfile,
  };
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

// re-exported so UI can show the tonic note name without importing theory
export { pcName };
