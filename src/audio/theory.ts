// Music-theory helpers. No audio, no dependencies — pure functions, easy to test.

export const SHARP_NAMES = [
  "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B",
] as const;

// Essentia returns pitch-class names using sharps (e.g. "C#"). We normalise any
// flat spellings that might appear to the sharp index 0..11 (C=0).
const PC_INDEX: Record<string, number> = {
  C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, "Fb": 4, "E#": 5,
  F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11, "Cb": 11,
};

export type Scale = "major" | "minor";

export function pcIndex(note: string): number {
  const idx = PC_INDEX[note.trim()];
  if (idx === undefined) throw new Error(`Unknown pitch class: ${note}`);
  return idx;
}

export function pcName(index: number): string {
  return SHARP_NAMES[((index % 12) + 12) % 12];
}

/** Human label, e.g. "F# minor". */
export function keyLabel(tonic: number, scale: Scale): string {
  return `${pcName(tonic)} ${scale}`;
}

/**
 * Relative key: relative minor of a major is 3 semitones down (A is rel. minor
 * of C); relative major of a minor is 3 semitones up (C is rel. major of A).
 */
export function relativeKey(tonic: number, scale: Scale): { tonic: number; scale: Scale } {
  return scale === "major"
    ? { tonic: (tonic + 9) % 12, scale: "minor" }
    : { tonic: (tonic + 3) % 12, scale: "major" };
}

/** Parallel key: same tonic, flipped mode. */
export function parallelKey(tonic: number, scale: Scale): { tonic: number; scale: Scale } {
  return { tonic, scale: scale === "major" ? "minor" : "major" };
}

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10]; // natural minor

/** The 7 scale-tone note names for the key (helps singers). */
export function scaleNotes(tonic: number, scale: Scale): string[] {
  const steps = scale === "major" ? MAJOR_STEPS : MINOR_STEPS;
  return steps.map((s) => pcName(tonic + s));
}

/** The 7 scale-tone pitch classes (0..11) for the key — for the piano keyboard. */
export function scalePitchClasses(tonic: number, scale: Scale): number[] {
  const steps = scale === "major" ? MAJOR_STEPS : MINOR_STEPS;
  return steps.map((s) => (tonic + s) % 12);
}

/** Harmonically compatible keys for mixing / sampling (Camelot neighbours):
 *  the relative key, and the keys a perfect fifth up and down in the same mode. */
export function compatibleKeys(
  tonic: number,
  scale: Scale,
): Array<{ label: string; camelot: string; relation: string }> {
  const rel = relativeKey(tonic, scale);
  const up = { tonic: (tonic + 7) % 12, scale }; // +1 on the Camelot wheel
  const down = { tonic: (tonic + 5) % 12, scale }; // -1 on the Camelot wheel
  return [
    { ...rel, relation: scale === "minor" ? "relative major" : "relative minor" },
    { ...up, relation: "up a fifth" },
    { ...down, relation: "down a fifth" },
  ].map((k) => ({
    label: keyLabel(k.tonic, k.scale),
    camelot: camelot(k.tonic, k.scale),
    relation: k.relation,
  }));
}

/** Cents deviation of a tuning frequency from 440 Hz. */
export function centsFrom440(hz: number): number {
  return 1200 * Math.log2(hz / 440);
}

/** Camelot wheel code (useful to DJs/producers), e.g. A minor = 8A. */
export function camelot(tonic: number, scale: Scale): string {
  // Index by circle of fifths. Major: C=8B going up in fifths.
  const majorOrder = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]; // C,G,D,A,E,B,F#,C#,G#,D#,A#,F
  const pos = majorOrder.indexOf(tonic);
  if (scale === "major") return `${((pos + 7) % 12) + 1}B`;
  // relative minor sits at same Camelot number, "A"
  const relMajorTonic = (tonic + 3) % 12;
  const mpos = majorOrder.indexOf(relMajorTonic);
  return `${((mpos + 7) % 12) + 1}A`;
}
