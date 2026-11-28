// Beat library persistence. Saved entirely in the browser (localStorage) — no
// account, no backend, nothing leaves the device. Metadata only: the audio file
// itself is never stored (privacy + size); re-drop a beat to preview it again.

export type RecordingStatus = "idea" | "writing" | "recorded" | "mixed" | "released";

export const STATUS_LABELS: Record<RecordingStatus, string> = {
  idea: "Idea",
  writing: "Writing",
  recorded: "Recorded",
  mixed: "Mixed",
  released: "Released",
};

export interface SavedBeat {
  id: string;
  title: string;
  producer: string;
  source: string; // link or note about where it's from
  keyLabel: string; // "F# minor"
  keyNote: string; // "F#"
  scale: "major" | "minor";
  camelot: string; // "11A"
  bpm: number;
  bpmDisplay: string;
  tuningHz: number;
  detuned: boolean;
  durationSec: number;
  dateAnalyzed: string; // ISO string
  notes: string;
  tags: string[];
  status: RecordingStatus;
  favorite: boolean;
}

const KEY = "pitchbpm.library.v1";

function read(): SavedBeat[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedBeat[]) : [];
  } catch {
    return [];
  }
}

function write(beats: SavedBeat[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(beats));
    return true;
  } catch {
    return false; // quota exceeded or storage disabled
  }
}

export function loadAll(): SavedBeat[] {
  // newest first
  return read().sort((a, b) => b.dateAnalyzed.localeCompare(a.dateAnalyzed));
}

export function count(): number {
  return read().length;
}

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** Add a new beat; returns the saved record (with id), or null if storage failed. */
export function add(beat: Omit<SavedBeat, "id">): SavedBeat | null {
  const beats = read();
  const record: SavedBeat = { ...beat, id: uid() };
  beats.push(record);
  return write(beats) ? record : null;
}

export function update(id: string, patch: Partial<SavedBeat>): void {
  const beats = read();
  const i = beats.findIndex((b) => b.id === id);
  if (i < 0) return;
  beats[i] = { ...beats[i], ...patch, id };
  write(beats);
}

export function remove(id: string): void {
  write(read().filter((b) => b.id !== id));
}

export function clearAll(): void {
  write([]);
}

/** Export the whole library as a CSV string. */
export function toCsv(beats: SavedBeat[]): string {
  const cols: Array<[string, (b: SavedBeat) => string | number]> = [
    ["Title", (b) => b.title],
    ["Producer", (b) => b.producer],
    ["Key", (b) => b.keyLabel],
    ["Camelot", (b) => b.camelot],
    ["BPM", (b) => b.bpmDisplay],
    ["Tuning (Hz)", (b) => b.tuningHz],
    ["Duration (s)", (b) => Math.round(b.durationSec)],
    ["Status", (b) => STATUS_LABELS[b.status] ?? b.status],
    ["Favorite", (b) => (b.favorite ? "yes" : "")],
    ["Tags", (b) => b.tags.join("; ")],
    ["Notes", (b) => b.notes],
    ["Source", (b) => b.source],
    ["Date analyzed", (b) => b.dateAnalyzed.slice(0, 10)],
  ];
  const esc = (v: string | number) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = cols.map((c) => c[0]).join(",");
  const rows = beats.map((b) => cols.map((c) => esc(c[1](b))).join(","));
  return [header, ...rows].join("\r\n");
}
