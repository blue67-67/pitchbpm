// Accuracy harness. Runs the SHIPPING analysis code on every labeled file in
// eval/audio and prints accuracy for key, BPM and tuning, plus a per-profile
// key breakdown so you can pick the default profile from real numbers.
//
//   npm run eval            # all files
//   npm run eval -- key     # only print the key table (still runs all)
import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createEssentiaNode } from "./essentia-node";
import { readWavMono } from "./wav";
import { parseLabel, type Label } from "./labels";
import { estimateTuning } from "../src/audio/tuning";
import { detectKey, DEFAULT_PROFILES } from "../src/audio/key";
import { detectBpm } from "../src/audio/bpm";
import { keyLabel, relativeKey, pcIndex, type Scale } from "../src/audio/theory";

const HERE = dirname(fileURLToPath(import.meta.url));
const AUDIO_DIR = join(HERE, "audio");
const TARGET_SR = 44100;
const DEFAULT_PROFILE = "edma";

function listAudio(): string[] {
  try {
    return readdirSync(AUDIO_DIR)
      .filter((f) => /\.(wav|mp3)$/i.test(f))
      .sort();
  } catch {
    return [];
  }
}

function resampleLinear(x: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return x;
  const ratio = to / from;
  const n = Math.round(x.length * ratio);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const srcPos = i / ratio;
    const i0 = Math.floor(srcPos);
    const frac = srcPos - i0;
    const a = x[i0] ?? 0;
    const b = x[i0 + 1] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

async function loadMono(path: string): Promise<Float32Array> {
  if (/\.wav$/i.test(path)) {
    const { samples, sampleRate } = readWavMono(path);
    return resampleLinear(samples, sampleRate, TARGET_SR);
  }
  // MP3 via node-web-audio-api
  const { AudioContext } = await import("node-web-audio-api");
  const { readFileSync } = await import("node:fs");
  const buf = readFileSync(path);
  const ctx = new AudioContext({ sampleRate: TARGET_SR });
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const audio = await ctx.decodeAudioData(ab as ArrayBuffer);
  const ch = audio.numberOfChannels;
  const mono = new Float32Array(audio.length);
  for (let c = 0; c < ch; c++) {
    const d = audio.getChannelData(c);
    for (let i = 0; i < audio.length; i++) mono[i] += d[i] / ch;
  }
  await ctx.close?.();
  return resampleLinear(mono, audio.sampleRate, TARGET_SR);
}

function isRelative(predLabel: string, goldTonic: number, goldScale: Scale): boolean {
  const rel = relativeKey(goldTonic, goldScale);
  return predLabel === keyLabel(rel.tonic, rel.scale);
}

function bpmMatch(main: number, gold: number, tol = 1.5): boolean {
  return (
    Math.abs(main - gold) <= tol ||
    Math.abs(main - gold * 2) <= tol ||
    Math.abs(main - gold / 2) <= tol
  );
}

interface ProfileTally {
  exact: number;
  withRel: number;
  total: number;
}

async function main() {
  const files = listAudio();
  if (files.length === 0) {
    console.log("No audio in eval/audio/. Run `npm run eval:gen` to create synthetic test files.");
    return;
  }
  console.log(`Loading Essentia... (${files.length} files)\n`);
  const essentia = createEssentiaNode();

  const profiles = [...DEFAULT_PROFILES];
  const perProfile: Record<string, ProfileTally> = {};
  for (const p of profiles) perProfile[p] = { exact: 0, withRel: 0, total: 0 };

  let keyExact = 0, keyWithRel = 0, keyTotal = 0;
  let bpmExact = 0, bpmOctave = 0, bpmTotal = 0;
  let tuningTotal = 0, tuningCentsErrSum = 0;

  const rows: string[] = [];

  for (const file of files) {
    const label: Label = parseLabel(file);
    const samples = await loadMono(join(AUDIO_DIR, file));

    // Tuning
    const tuning = estimateTuning(essentia, samples);

    // Per-profile full-track key (single call each)
    const fullVecLabels: Record<string, string> = {};
    for (const p of profiles) {
      const r = detectKey(essentia, samples, TARGET_SR, tuning.hz, {
        profiles: [p],
        defaultProfile: p,
        segmentSec: 12,
        segmentHopSec: 6,
      });
      fullVecLabels[p] = r.label;
      if (label.keyLabel) {
        perProfile[p].total++;
        if (r.label === label.keyLabel) perProfile[p].exact++;
        if (r.label === label.keyLabel || (label.tonic !== null && isRelative(r.label, label.tonic, label.scale!)))
          perProfile[p].withRel++;
      }
    }

    // Combined voting pipeline (what ships)
    const key = detectKey(essentia, samples, TARGET_SR, tuning.hz, {
      profiles,
      defaultProfile: DEFAULT_PROFILE,
      segmentSec: 12,
      segmentHopSec: 6,
    });
    const bpm = detectBpm(essentia, samples);

    // Score
    let keyMark = "—";
    if (label.keyLabel) {
      keyTotal++;
      const exact = key.label === label.keyLabel;
      const rel = label.tonic !== null && isRelative(key.label, label.tonic, label.scale!);
      if (exact) keyExact++;
      if (exact || rel) keyWithRel++;
      keyMark = exact ? "OK" : rel ? "rel" : "X";
    }
    let bpmMark = "—";
    if (label.bpm !== null) {
      bpmTotal++;
      const exact = Math.abs(bpm.bpm - label.bpm) <= 1.5 || Math.abs(bpm.raw - label.bpm) <= 1.5;
      const oct = bpmMatch(bpm.bpm, label.bpm) || bpmMatch(bpm.raw, label.bpm);
      if (exact) bpmExact++;
      if (oct) bpmOctave++;
      bpmMark = exact ? "OK" : oct ? "oct" : "X";
    }
    let tuneMark = "—";
    if (label.a4 !== null) {
      tuningTotal++;
      const err = Math.abs(1200 * Math.log2(tuning.hz / label.a4));
      tuningCentsErrSum += err;
      tuneMark = `${err.toFixed(1)}c`;
    }

    rows.push(
      `${file.padEnd(34)} key:${key.label.padEnd(10)} ${keyMark.padEnd(4)} ` +
        `bpm:${bpm.bpmDisplay.padEnd(6)}(raw ${bpm.raw}) ${bpmMark.padEnd(4)} ` +
        `A4:${tuning.hz}Hz ${tuneMark.padEnd(6)} conf(k/b):${key.confidence}/${bpm.confidence}`,
    );
  }

  console.log("Per-file results:");
  console.log("-".repeat(120));
  for (const r of rows) console.log(r);
  console.log("-".repeat(120));

  console.log("\nPer-profile KEY accuracy (full-track, single profile):");
  const ranked = profiles
    .map((p) => ({ p, ...perProfile[p] }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.exact / b.total - a.exact / a.total);
  for (const r of ranked) {
    const ex = ((r.exact / r.total) * 100).toFixed(0);
    const wr = ((r.withRel / r.total) * 100).toFixed(0);
    console.log(`  ${r.p.padEnd(11)} exact ${ex.padStart(3)}%   incl.relative ${wr.padStart(3)}%   (n=${r.total})`);
  }

  console.log("\nSHIPPING pipeline (combined voting, default=" + DEFAULT_PROFILE + "):");
  if (keyTotal) {
    console.log(`  Key   exact ${pct(keyExact, keyTotal)}   incl.relative ${pct(keyWithRel, keyTotal)}   (n=${keyTotal})`);
  }
  if (bpmTotal) {
    console.log(`  BPM   within1.5 ${pct(bpmExact, bpmTotal)}   incl.half/double ${pct(bpmOctave, bpmTotal)}   (n=${bpmTotal})`);
  }
  if (tuningTotal) {
    console.log(`  Tuning mean error ${(tuningCentsErrSum / tuningTotal).toFixed(2)} cents   (n=${tuningTotal})`);
  }
  console.log("");
}

function pct(n: number, d: number): string {
  return `${((n / d) * 100).toFixed(0)}% (${n}/${d})`;
}

// ensure theory import used (pcIndex kept for potential custom labels)
void pcIndex;

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
