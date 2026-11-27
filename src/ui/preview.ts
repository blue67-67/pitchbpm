// Audio preview panel: waveform, transport, zoom, beat grid, synced metronome,
// loop region, tempo (pitch-preserved), and a "download tagged file" button.
// Built on wavesurfer.js (v8). Everything here is real and wired — no dead controls.
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.esm.js";
import type { BpmResult } from "../audio/types";

export interface PreviewData {
  file: File;
  bpm: BpmResult;
  keyNote: string; // "F#"
  scaleName: "Major" | "Minor";
}

const COL = {
  wave: "#3a4556",
  progress: "#6ee7b7",
  cursor: "#f2f5fa",
  beat: "rgba(147,160,181,0.28)",
  downbeat: "rgba(110,231,183,0.55)",
  loop: "rgba(56,189,248,0.15)",
};

function fmtTime(s: number): string {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function tagName(file: File, bpm: BpmResult, keyNote: string, scaleName: string): string {
  const dot = file.name.lastIndexOf(".");
  const base = dot > 0 ? file.name.slice(0, dot) : file.name;
  const ext = dot > 0 ? file.name.slice(dot) : "";
  const scaleAbbr = scaleName === "Major" ? "maj" : "min";
  // keep it filesystem-safe but readable
  const key = `${keyNote}${scaleAbbr}`.replace(/[\\/:*?"<>|]/g, "");
  return `${base}_${bpm.bpmDisplay}BPM_${key}${ext}`;
}

export function initPreview(container: HTMLElement, data: PreviewData): () => void {
  const { file, bpm, keyNote, scaleName } = data;
  const beats = bpm.beats ?? [];
  const objectUrl = URL.createObjectURL(file);

  container.innerHTML = `
    <div class="preview-head">
      <h2>Preview</h2>
      <button class="btn btn-ghost btn-small download-tagged" type="button"
              title="Download your beat with the BPM and key added to the file name">
        ⬇ Download this beat with the BPM and Key attached
        <span class="muted">(${bpm.bpmDisplay} BPM · ${keyNote} ${scaleName})</span>
      </button>
    </div>

    <div class="wave-wrap">
      <div class="wave" id="pv-wave"></div>
    </div>

    <div class="transport">
      <button class="pv-play" id="pv-play" type="button" aria-label="Play">▶</button>
      <span class="pv-time" id="pv-time">0:00 / 0:00</span>
      <div class="transport-spacer"></div>
      <button class="pv-chip" id="pv-grid" type="button" aria-pressed="false">Beat grid</button>
      <button class="pv-chip" id="pv-metro" type="button" aria-pressed="false">Metronome</button>
      <button class="pv-chip pv-loop-clear" id="pv-loop-clear" type="button" hidden>Clear loop</button>
    </div>

    <details class="pv-adjust">
      <summary>Adjust &amp; loop</summary>
      <div class="pv-controls">
        <label class="pv-ctl">Zoom
          <input type="range" id="pv-zoom" min="0" max="300" step="1" value="0" />
        </label>
        <label class="pv-ctl">Tempo <span id="pv-tempo-val" class="pv-val">1.00×</span>
          <input type="range" id="pv-tempo" min="0.5" max="2" step="0.01" value="1" />
        </label>
        <label class="pv-ctl">Metronome vol <span id="pv-metrovol-val" class="pv-val">60%</span>
          <input type="range" id="pv-metrovol" min="0" max="1" step="0.05" value="0.6" />
        </label>
        <p class="pv-hint">Drag across the waveform to set a loop. Tempo keeps the pitch.</p>
      </div>
    </details>
  `;

  const $ = <T extends HTMLElement>(sel: string) => container.querySelector<T>(sel)!;
  const waveEl = $("#pv-wave");
  const playBtn = $<HTMLButtonElement>("#pv-play");
  const timeEl = $("#pv-time");
  const gridBtn = $<HTMLButtonElement>("#pv-grid");
  const metroBtn = $<HTMLButtonElement>("#pv-metro");
  const loopClearBtn = $<HTMLButtonElement>("#pv-loop-clear");
  const zoomInput = $<HTMLInputElement>("#pv-zoom");
  const tempoInput = $<HTMLInputElement>("#pv-tempo");
  const tempoVal = $("#pv-tempo-val");
  const metroVolInput = $<HTMLInputElement>("#pv-metrovol");
  const metroVolVal = $("#pv-metrovol-val");

  const regions = RegionsPlugin.create();
  const ws = WaveSurfer.create({
    container: waveEl,
    url: objectUrl,
    height: 96,
    waveColor: COL.wave,
    progressColor: COL.progress,
    cursorColor: COL.cursor,
    barWidth: 2,
    barGap: 1,
    barRadius: 2,
    normalize: true,
    dragToSeek: true,
    plugins: [regions],
  });

  // ── Beat grid (markers that zoom/scroll natively with the waveform) ──────
  let addingBeats = false;
  const beatMarkers: Array<{ remove(): void }> = [];
  let gridOn = false;
  function buildGrid() {
    // Thin out very dense grids so long files stay snappy.
    const step = beats.length > 900 ? 4 : beats.length > 450 ? 2 : 1;
    addingBeats = true;
    beats.forEach((t, i) => {
      if (i % step !== 0) return;
      const isDown = i % 4 === 0;
      const r = regions.addRegion({
        start: t,
        color: isDown ? COL.downbeat : COL.beat,
        drag: false,
        resize: false,
      });
      beatMarkers.push(r);
    });
    addingBeats = false;
  }
  function clearGrid() {
    beatMarkers.forEach((m) => {
      try {
        m.remove();
      } catch {
        /* region may already be gone after a reload */
      }
    });
    beatMarkers.length = 0;
  }
  gridBtn.addEventListener("click", () => {
    gridOn = !gridOn;
    gridBtn.setAttribute("aria-pressed", String(gridOn));
    gridBtn.classList.toggle("on", gridOn);
    if (gridOn) buildGrid();
    else clearGrid();
  });

  // ── Loop region (user drags on the waveform) ─────────────────────────────
  let loopRegion: { start: number; end: number; remove(): void } | null = null;
  regions.enableDragSelection({ color: COL.loop });
  regions.on("region-created", (region) => {
    if (addingBeats) return; // ignore beat markers
    if (loopRegion) loopRegion.remove();
    loopRegion = region as unknown as typeof loopRegion;
    loopClearBtn.hidden = false;
  });
  regions.on("region-updated", (region) => {
    if (loopRegion && (region as { id?: string }).id === (loopRegion as unknown as { id?: string }).id) {
      loopRegion = region as unknown as typeof loopRegion;
    }
  });
  loopClearBtn.addEventListener("click", () => {
    if (loopRegion) loopRegion.remove();
    loopRegion = null;
    loopClearBtn.hidden = true;
  });

  // ── Metronome (Web Audio, synced to beat positions) ──────────────────────
  const AC = (window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
  const metroCtx = new AC();
  const metroGain = metroCtx.createGain();
  metroGain.gain.value = 0.6;
  metroGain.connect(metroCtx.destination);
  let metroOn = false;
  let lastTime = 0;
  function click(downbeat: boolean) {
    const t = metroCtx.currentTime;
    const osc = metroCtx.createOscillator();
    const g = metroCtx.createGain();
    osc.frequency.value = downbeat ? 1500 : 1000;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(g);
    g.connect(metroGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }
  function metronomeFor(prev: number, now: number) {
    if (!metroOn || beats.length === 0) return;
    // click for any beat crossed between prev and now
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i];
      if (b > prev && b <= now) click(i % 4 === 0);
    }
  }
  metroBtn.addEventListener("click", async () => {
    metroOn = !metroOn;
    metroBtn.setAttribute("aria-pressed", String(metroOn));
    metroBtn.classList.toggle("on", metroOn);
    if (metroOn && metroCtx.state === "suspended") await metroCtx.resume();
  });
  metroVolInput.addEventListener("input", () => {
    metroGain.gain.value = Number(metroVolInput.value);
    metroVolVal.textContent = `${Math.round(Number(metroVolInput.value) * 100)}%`;
  });

  // ── Transport ────────────────────────────────────────────────────────────
  const setPlayIcon = () => {
    const playing = ws.isPlaying();
    playBtn.textContent = playing ? "⏸" : "▶";
    playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
  };
  playBtn.addEventListener("click", () => {
    if (metroCtx.state === "suspended") void metroCtx.resume();
    ws.playPause();
  });

  ws.on("ready", () => {
    timeEl.textContent = `0:00 / ${fmtTime(ws.getDuration())}`;
    lastTime = 0;
  });
  ws.on("play", setPlayIcon);
  ws.on("pause", setPlayIcon);
  ws.on("finish", setPlayIcon);
  ws.on("timeupdate", (t: number) => {
    timeEl.textContent = `${fmtTime(t)} / ${fmtTime(ws.getDuration())}`;
    // loop
    if (loopRegion && t >= loopRegion.end - 0.02) {
      ws.setTime(loopRegion.start);
      lastTime = loopRegion.start;
      return;
    }
    metronomeFor(lastTime, t);
    lastTime = t;
  });
  ws.on("seeking", (t: number) => {
    lastTime = t;
  });

  // ── Zoom + tempo ─────────────────────────────────────────────────────────
  zoomInput.addEventListener("input", () => {
    ws.zoom(Number(zoomInput.value));
  });
  tempoInput.addEventListener("input", () => {
    const rate = Number(tempoInput.value);
    ws.setPlaybackRate(rate, true); // preserve pitch
    tempoVal.textContent = `${rate.toFixed(2)}×`;
  });

  // ── Download tagged file (lossless — original bytes, new name) ────────────
  $<HTMLButtonElement>(".download-tagged").addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = tagName(file, bpm, keyNote, scaleName);
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  // ── Cleanup ──────────────────────────────────────────────────────────────
  return () => {
    try {
      ws.destroy();
    } catch {
      /* ignore */
    }
    void metroCtx.close();
    URL.revokeObjectURL(objectUrl);
  };
}
