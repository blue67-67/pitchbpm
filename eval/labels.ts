// Filename <-> label convention for the eval set.
// Convention:  <Note>_<scale>_<bpm>bpm_<A4>hz.<ext>
//   Note:  C, Csharp, D, Dsharp, E, F, Fsharp, G, Gsharp, A, Asharp, B   (sharps only)
//   scale: major | minor
//   bpm:   integer (the value YOU would call the beat; the harness also credits
//          half/double-time)
//   A4:    integer Hz tuning reference (440, 432, 445, ...)
// Example:  Fsharp_minor_142bpm_440hz.wav
//
// The last two fields are optional — BPM and/or tuning may be omitted if you
// only know the key:  Fsharp_minor.wav  or  Fsharp_minor_142bpm.wav

export type Scale = "major" | "minor";

const FILE_TOKENS = [
  "C", "Csharp", "D", "Dsharp", "E", "F", "Fsharp", "G", "Gsharp", "A", "Asharp", "B",
];

const DISPLAY = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function pcFileToken(pc: number): string {
  return FILE_TOKENS[((pc % 12) + 12) % 12];
}

export function tokenToPc(token: string): number | null {
  const idx = FILE_TOKENS.findIndex((t) => t.toLowerCase() === token.toLowerCase());
  return idx < 0 ? null : idx;
}

export interface Label {
  tonic: number | null;
  scale: Scale | null;
  keyLabel: string | null; // "F# minor"
  bpm: number | null;
  a4: number | null;
}

export function parseLabel(filename: string): Label {
  const base = filename.replace(/\.[^.]+$/, "");
  const parts = base.split("_");
  const result: Label = { tonic: null, scale: null, keyLabel: null, bpm: null, a4: null };

  if (parts[0]) result.tonic = tokenToPc(parts[0]);
  if (parts[1] && (parts[1] === "major" || parts[1] === "minor")) result.scale = parts[1];

  for (const p of parts.slice(2)) {
    const bpmMatch = /^(\d+(?:\.\d+)?)bpm$/i.exec(p);
    const hzMatch = /^(\d+(?:\.\d+)?)hz$/i.exec(p);
    if (bpmMatch) result.bpm = parseFloat(bpmMatch[1]);
    if (hzMatch) result.a4 = parseFloat(hzMatch[1]);
  }

  if (result.tonic !== null && result.scale) {
    result.keyLabel = `${DISPLAY[result.tonic]} ${result.scale}`;
  }
  return result;
}
