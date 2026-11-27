import type { Scale } from "./theory";

export type Confidence = "high" | "medium" | "low";

export interface KeyCandidate {
  tonic: number; // pitch class 0..11, C=0
  scale: Scale;
  label: string; // "F# minor"
  score: number; // 0..1 combined vote weight
}

export interface KeyResult {
  tonic: number;
  scale: Scale;
  label: string; // "F# minor"
  relativeLabel: string; // "A major"
  camelot: string; // "11A"
  scaleNotes: string[]; // 7 note names
  confidence: Confidence;
  confidenceScore: number; // 0..1, for the meter
  runnerUp?: KeyCandidate; // shown when close
  tonalClarity: number; // 0..1; low => "no clear tonal center"
  hasTonalCenter: boolean;
  perProfile: Record<string, string>; // profile -> "F# minor" (for /eval + debugging)
}

export interface TuningResult {
  hz: number; // A4 in Hz, e.g. 434.8
  cents: number; // deviation from 440, signed
  detuned: boolean; // |cents| >= 5
}

export interface BpmResult {
  bpm: number; // main display value
  bpmDisplay: string; // "142" or "139.5"
  isInteger: boolean;
  alt: number; // half- or double-time partner
  altDisplay: string; // "71"
  altLabel: "half-time" | "double-time";
  confidence: Confidence;
  confidenceScore: number; // 0..1
  raw: number; // exactly what the beat tracker returned
  beats: number[]; // detected beat positions, seconds (for beat grid + metronome)
}

export interface AnalysisResult {
  key: KeyResult;
  tuning: TuningResult;
  bpm: BpmResult;
  durationSec: number;
  sampleRate: number;
  analyzedMs: number; // wall-clock analysis time
}

export interface AnalyzeOptions {
  // Which key profiles to evaluate on the full track. First one is the default
  // used for per-segment voting. Chosen from /eval measurements.
  profiles?: string[];
  defaultProfile?: string;
  segmentSec?: number; // window length for segment voting
  segmentHopSec?: number; // hop between windows
  // progress callback (0..1) + stage label
  onProgress?: (p: number, stage: string) => void;
}

// Messages between main thread and the analysis worker.
export type WorkerRequest = {
  type: "analyze";
  samples: Float32Array; // mono
  sampleRate: number;
};

export type WorkerResponse =
  | { type: "progress"; progress: number; stage: string }
  | { type: "result"; result: AnalysisResult }
  | { type: "error"; message: string };
