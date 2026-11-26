// Generates labeled synthetic WAVs (known key, BPM, tuning) so the accuracy
// harness works before any real beats are added. Run: npm run eval:gen
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { writeWavMono } from "./wav";
import { pcFileToken, type Scale } from "./labels";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(HERE, "audio");
const SR = 44100;

function midiFreq(midi: number, a4: number): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}
const pcToMidi = (pc: number, octave: number) => pc + 12 * (octave + 1);

function triad(rootPc: number, quality: "maj" | "min"): number[] {
  return [rootPc, rootPc + (quality === "maj" ? 4 : 3), rootPc + 7];
}

/** Diatonic 4-chord loop giving an unambiguous tonal center. */
function progression(tonic: number, scale: Scale): Array<[number, "maj" | "min"]> {
  if (scale === "minor") {
    // i - iv - V(major) - i.  The major dominant is the harmonic-minor V,
    // whose leading tone (e.g. G# in A minor) is NOT in the relative major,
    // so this is an unambiguous minor tonal center (anchored on the tonic).
    return [
      [tonic % 12, "min"], // i
      [(tonic + 5) % 12, "min"], // iv
      [(tonic + 7) % 12, "maj"], // V (harmonic minor)
      [tonic % 12, "min"], // i
    ];
  }
  return [
    [tonic % 12, "maj"], // I
    [(tonic + 7) % 12, "maj"], // V
    [(tonic + 9) % 12, "min"], // vi
    [(tonic + 5) % 12, "maj"], // IV
  ];
}

function addTone(out: Float32Array, startSample: number, lenSamples: number, freq: number, gain: number) {
  const attack = Math.floor(0.01 * SR);
  const release = Math.floor(0.05 * SR);
  for (let i = 0; i < lenSamples && startSample + i < out.length; i++) {
    // fundamental + two softer harmonics for a fuller, HPCP-friendly tone
    const t = i / SR;
    let s =
      Math.sin(2 * Math.PI * freq * t) +
      0.4 * Math.sin(2 * Math.PI * 2 * freq * t) +
      0.2 * Math.sin(2 * Math.PI * 3 * freq * t);
    let env = 1;
    if (i < attack) env = i / attack;
    else if (i > lenSamples - release) env = Math.max(0, (lenSamples - i) / release);
    out[startSample + i] += gain * env * s;
  }
}

function addKick(out: Float32Array, startSample: number) {
  const len = Math.floor(0.14 * SR);
  for (let i = 0; i < len && startSample + i < out.length; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 32);
    const freq = 45 + 55 * Math.exp(-t * 60); // pitch drop 100->45
    out[startSample + i] += 0.9 * env * Math.sin(2 * Math.PI * freq * t);
  }
}

function addSnare(out: Float32Array, startSample: number) {
  const len = Math.floor(0.13 * SR);
  for (let i = 0; i < len && startSample + i < out.length; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 30);
    const noise = Math.random() * 2 - 1;
    const tone = Math.sin(2 * Math.PI * 185 * t);
    out[startSample + i] += 0.5 * env * (0.8 * noise + 0.2 * tone);
  }
}

interface Spec {
  tonic: number;
  scale: Scale;
  bpm: number;
  a4: number;
}

function render(spec: Spec): Float32Array {
  const { tonic, scale, bpm, a4 } = spec;
  const beatSec = 60 / bpm;
  const beatSamples = Math.round(beatSec * SR);
  const totalBeats = 32; // 8 bars
  const out = new Float32Array(totalBeats * beatSamples);
  const chords = progression(tonic, scale);
  const beatsPerChord = 2;

  for (let beat = 0; beat < totalBeats; beat++) {
    const start = beat * beatSamples;
    addKick(out, start);
    if (beat % 4 === 1 || beat % 4 === 3) addSnare(out, start);

    if (beat % beatsPerChord === 0) {
      const [rootPc, quality] = chords[(beat / beatsPerChord) % chords.length];
      const notes = triad(rootPc, quality);
      const chordLen = beatsPerChord * beatSamples;
      // bass one octave below root
      addTone(out, start, chordLen, midiFreq(pcToMidi(rootPc, 2), a4), 0.35);
      for (const n of notes) {
        addTone(out, start, chordLen, midiFreq(pcToMidi(n, 4), a4), 0.22);
      }
    }
  }

  // normalize to -1..1 with headroom
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) {
    const g = 0.85 / peak;
    for (let i = 0; i < out.length; i++) out[i] *= g;
  }
  return out;
}

const SPECS: Spec[] = [
  { tonic: 9, scale: "minor", bpm: 140, a4: 440 }, // A minor
  { tonic: 6, scale: "minor", bpm: 142, a4: 440 }, // F# minor
  { tonic: 0, scale: "minor", bpm: 150, a4: 432 }, // C minor, detuned 432
  { tonic: 7, scale: "minor", bpm: 75, a4: 440 }, // G minor, half-time feel
  { tonic: 2, scale: "minor", bpm: 160, a4: 440 }, // D minor
  { tonic: 4, scale: "minor", bpm: 85, a4: 445 }, // E minor, detuned 445
  { tonic: 1, scale: "minor", bpm: 70, a4: 440 }, // C# minor, half-time -> 140
  { tonic: 10, scale: "minor", bpm: 145, a4: 440 }, // A# (Bb) minor
  { tonic: 0, scale: "major", bpm: 120, a4: 440 }, // C major
  { tonic: 7, scale: "major", bpm: 128, a4: 440 }, // G major
  { tonic: 2, scale: "major", bpm: 95, a4: 440 }, // D major
  { tonic: 5, scale: "major", bpm: 100, a4: 440 }, // F major
];

function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  let count = 0;
  for (const spec of SPECS) {
    const token = pcFileToken(spec.tonic);
    const name = `${token}_${spec.scale}_${spec.bpm}bpm_${spec.a4}hz.wav`;
    const path = join(OUT_DIR, name);
    const samples = render(spec);
    writeWavMono(path, samples, SR);
    count++;
    console.log(`  wrote ${name}  (${(samples.length / SR).toFixed(1)}s)`);
  }
  console.log(`\nGenerated ${count} synthetic test files in eval/audio/`);
}

main();
