// Minimal WAV read/write for the eval harness (Node only). Supports 16/24/32-bit
// PCM and 32-bit float. Reads are downmixed to mono. No dependency.
import { readFileSync, writeFileSync } from "node:fs";

export interface WavData {
  samples: Float32Array; // mono
  sampleRate: number;
}

export function writeWavMono(path: string, samples: Float32Array, sampleRate: number): void {
  const numSamples = samples.length;
  const bytesPerSample = 2; // 16-bit PCM output
  const dataSize = numSamples * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // fmt chunk size
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * bytesPerSample, 28); // byte rate
  buffer.writeUInt16LE(bytesPerSample, 32); // block align
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(s * 32767), off);
    off += 2;
  }
  writeFileSync(path, buffer);
}

export function readWavMono(path: string): WavData {
  const buf = readFileSync(path);
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(`${path}: not a RIFF/WAVE file`);
  }
  // Walk chunks to find fmt and data.
  let pos = 12;
  let fmt: { audioFormat: number; channels: number; sampleRate: number; bits: number } | null = null;
  let dataOffset = -1;
  let dataLen = 0;
  while (pos + 8 <= buf.length) {
    const id = buf.toString("ascii", pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    const body = pos + 8;
    if (id === "fmt ") {
      fmt = {
        audioFormat: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        bits: buf.readUInt16LE(body + 14),
      };
    } else if (id === "data") {
      dataOffset = body;
      dataLen = size;
    }
    pos = body + size + (size % 2); // chunks are word-aligned
  }
  if (!fmt || dataOffset < 0) throw new Error(`${path}: missing fmt/data chunk`);

  const { channels, bits, audioFormat, sampleRate } = fmt;
  const bytesPerSample = bits / 8;
  const frameCount = Math.floor(dataLen / (bytesPerSample * channels));
  const mono = new Float32Array(frameCount);

  const readSample = (o: number): number => {
    if (audioFormat === 3 && bits === 32) return buf.readFloatLE(o);
    if (bits === 16) return buf.readInt16LE(o) / 32768;
    if (bits === 24) {
      const b0 = buf[o], b1 = buf[o + 1], b2 = buf[o + 2];
      let v = b0 | (b1 << 8) | (b2 << 16);
      if (v & 0x800000) v |= ~0xffffff; // sign-extend
      return v / 8388608;
    }
    if (bits === 32) return buf.readInt32LE(o) / 2147483648;
    throw new Error(`${path}: unsupported bit depth ${bits}`);
  };

  for (let i = 0; i < frameCount; i++) {
    let acc = 0;
    for (let c = 0; c < channels; c++) {
      acc += readSample(dataOffset + (i * channels + c) * bytesPerSample);
    }
    mono[i] = acc / channels;
  }
  return { samples: mono, sampleRate };
}
