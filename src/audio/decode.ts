// File validation + decode + downmix-to-mono + resample to 44.1 kHz.
// Essentia's RhythmExtractor2013 and TuningFrequencyExtractor assume a 44.1 kHz
// input (no sample-rate parameter), so resampling here is required for correct
// BPM and tuning — not a nicety.

export const TARGET_SR = 44100;
export const MAX_BYTES = 60 * 1024 * 1024; // ~60 MB
export const MAX_SECONDS = 10 * 60 + 30; // ~10 min (small grace margin)

const ALLOWED_EXT = ["mp3", "wav"];
const ALLOWED_MIME = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/vnd.wave",
];

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

export function validateFile(file: File): ValidationResult {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXT.includes(ext)) {
    return { ok: false, error: "Please choose an MP3 or WAV file." };
  }
  // MIME is a secondary check: some browsers report an empty type for .wav, so
  // only reject when a type is present AND clearly wrong.
  if (file.type && !ALLOWED_MIME.includes(file.type.toLowerCase())) {
    return { ok: false, error: `That looks like a ${file.type} file. Please use MP3 or WAV.` };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "File is too large (max ~60 MB)." };
  }
  if (file.size === 0) {
    return { ok: false, error: "That file is empty." };
  }
  return { ok: true };
}

export interface PreparedAudio {
  samples: Float32Array; // mono, 44.1 kHz, leading/trailing silence trimmed
  sampleRate: number; // always TARGET_SR
  durationSec: number; // full (untrimmed) duration
  trimStartSec: number; // seconds trimmed from the front (offset beats by this)
}

type AudioCtxCtor = typeof AudioContext;

function getAudioContextCtor(): AudioCtxCtor {
  const w = window as unknown as { AudioContext?: AudioCtxCtor; webkitAudioContext?: AudioCtxCtor };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) throw new Error("Web Audio API is not available in this browser.");
  return Ctor;
}

export async function decodeAndPrepare(
  file: File,
  onStage?: (stage: string) => void,
): Promise<PreparedAudio> {
  onStage?.("Reading file");
  const arrayBuffer = await file.arrayBuffer();

  onStage?.("Decoding audio");
  const Ctor = getAudioContextCtor();
  const ctx = new Ctor();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
  } catch {
    throw new Error("Could not decode this file. It may be corrupt or an unsupported codec.");
  } finally {
    void ctx.close();
  }

  if (decoded.duration > MAX_SECONDS) {
    throw new Error("That beat is longer than ~10 minutes. Please trim it and try again.");
  }

  onStage?.("Preparing audio");
  const full = await downmixResample(decoded);
  const { start, end } = silenceBounds(full, TARGET_SR);
  const trimmed = start > 0 || end < full.length ? full.slice(start, end) : full;
  return {
    samples: trimmed,
    sampleRate: TARGET_SR,
    durationSec: full.length / TARGET_SR,
    trimStartSec: start / TARGET_SR,
  };
}

/**
 * Find the first and last samples that rise above a silence threshold, so
 * leading/trailing quiet (MP3 encoder padding, or silence a producer left on
 * the ends) doesn't skew beat/key detection. A small guard keeps the first
 * transient intact. Callers offset beat positions by `start` to re-align the
 * grid with the untrimmed waveform.
 */
function silenceBounds(x: Float32Array, sampleRate: number): { start: number; end: number } {
  let peak = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > peak) peak = a;
  }
  if (peak === 0) return { start: 0, end: x.length };
  const thresh = Math.max(peak * 0.01, 0.0008); // ~-40 dB rel to peak, with a floor
  let start = 0;
  while (start < x.length && Math.abs(x[start]) < thresh) start++;
  let end = x.length;
  while (end > start && Math.abs(x[end - 1]) < thresh) end--;
  // Only act on meaningful silence (>50 ms); otherwise leave it alone.
  const minTrim = Math.floor(0.05 * sampleRate);
  if (start < minTrim) start = 0;
  if (x.length - end < minTrim) end = x.length;
  // Keep a 30 ms guard before the first onset so we never clip the transient.
  const guard = Math.floor(0.03 * sampleRate);
  start = Math.max(0, start - guard);
  end = Math.min(x.length, end + guard);
  return { start, end };
}

/** Downmix to mono and resample to 44.1 kHz using OfflineAudioContext (high
 *  quality, browser-native). Connecting the source to a 1-channel destination
 *  performs the stereo→mono downmix. */
async function downmixResample(buffer: AudioBuffer): Promise<Float32Array> {
  if (buffer.sampleRate === TARGET_SR && buffer.numberOfChannels === 1) {
    return buffer.getChannelData(0).slice();
  }
  const frameCount = Math.max(1, Math.ceil(buffer.duration * TARGET_SR));
  const OfflineCtor =
    (window as unknown as { OfflineAudioContext?: typeof OfflineAudioContext })
      .OfflineAudioContext ??
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;
  if (!OfflineCtor) throw new Error("OfflineAudioContext not available in this browser.");

  const offline = new OfflineCtor(1, frameCount, TARGET_SR);
  const src = offline.createBufferSource();
  src.buffer = buffer;
  src.connect(offline.destination);
  src.start(0);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0).slice();
}
