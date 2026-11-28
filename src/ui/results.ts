import type { AnalysisResult, Confidence } from "../audio/types";
import { pcName, parallelKey, keyLabel, compatibleKeys } from "../audio/theory";
import { renderKeyboard } from "./keyboard";
import { renderPitchPanel } from "./pitchPanel";
import { PLUGINS, type PluginContext } from "./plugins";
import { add as saveBeat } from "../library/store";

// Holds the teardown for the currently-mounted audio preview (wavesurfer +
// metronome AudioContext + object URL), so we can stop it cleanly. The preview
// module (and wavesurfer) is lazy-loaded so it stays out of the landing-page
// bundle. A token guards against a stale async import mounting after reset.
let activeCleanup: (() => void) | null = null;
let previewToken = 0;
export function stopPreview(): void {
  previewToken++;
  activeCleanup?.();
  activeCleanup = null;
}

function confBadge(c: Confidence): string {
  const label = c === "high" ? "High" : c === "medium" ? "Medium" : "Low";
  return `<span class="conf conf-${c}"><span class="conf-dot"></span>${label} confidence</span>`;
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderResults(
  container: HTMLElement,
  result: AnalysisResult,
  file: File,
): void {
  stopPreview();
  const { key, bpm, tuning } = result;
  const keyNote = pcName(key.tonic);
  const scaleName: "Major" | "Minor" = key.scale === "major" ? "Major" : "Minor";

  const ctx: PluginContext = {
    keyNote,
    scaleName,
    a4: tuning.hz,
    cents: tuning.cents,
    detuned: tuning.detuned,
  };

  const copyText = `Key: ${keyNote} | Scale: ${scaleName} | A4: ${tuning.hz.toFixed(
    1,
  )} Hz | BPM: ${bpm.bpmDisplay}`;

  const tuningLine = tuning.detuned
    ? `A4 = ${tuning.hz.toFixed(1)} Hz (${tuning.cents > 0 ? "+" : ""}${tuning.cents.toFixed(
        0,
      )} cents, detuned)`
    : `A4 = ${tuning.hz.toFixed(1)} Hz (in tune)`;

  const runnerUp = key.runnerUp
    ? `<p class="runner-up">Could also be <strong>${esc(key.runnerUp.label)}</strong></p>`
    : "";

  const noTonal = !key.hasTonalCenter
    ? `<p class="warn-note">No clear tonal centre detected (this may be drums-only or atonal). The key below is a best guess — trust it less.</p>`
    : "";

  // Expandable music-theory section: piano keyboard, scale notes, relative /
  // parallel / Camelot, harmonically compatible keys, and any alternative keys
  // other profiles heard.
  const parallel = parallelKey(key.tonic, key.scale);
  const parallelLabel = keyLabel(parallel.tonic, parallel.scale);
  const compat = compatibleKeys(key.tonic, key.scale);
  const altSet = new Set(Object.values(key.perProfile));
  altSet.delete(key.label);
  if (key.runnerUp) altSet.delete(key.runnerUp.label);
  const alts = [...altSet];

  const theorySection = `
    <details class="card theory-card">
      <summary><span class="theory-summary">🎹 Scale, keyboard &amp; compatible keys</span></summary>
      <div class="theory-body">
        <div class="kb-wrap">${renderKeyboard(key.tonic, key.scale)}</div>
        <div class="scale-notes">
          <span class="scale-notes-label">Scale notes</span>
          <div class="notes">${key.scaleNotes.map((n) => `<span class="note">${esc(n)}</span>`).join("")}</div>
        </div>
        <div class="theory-grid">
          <div><span class="theory-k">Relative</span> ${esc(key.relativeLabel)}</div>
          <div><span class="theory-k">Parallel</span> ${esc(parallelLabel)}</div>
          <div><span class="theory-k">Camelot</span> ${esc(key.camelot)}</div>
        </div>
        <div class="compat">
          <span class="scale-notes-label">Mixes &amp; samples well with</span>
          <div class="compat-list">
            ${compat
              .map(
                (c) =>
                  `<span class="compat-chip"><strong>${esc(c.label)}</strong> <span class="muted">${esc(
                    c.camelot,
                  )} · ${esc(c.relation)}</span></span>`,
              )
              .join("")}
          </div>
        </div>
        ${
          alts.length
            ? `<p class="theory-alts muted">Other detectors also heard: ${alts.map(esc).join(", ")}</p>`
            : ""
        }
      </div>
    </details>`;

  container.innerHTML = `
  <div class="results" role="region" aria-label="Analysis results">
    <div class="results-topbar">
      <button class="btn btn-small save-library-btn" id="save-library" type="button">⭐ Save to library</button>
      <button class="btn btn-ghost btn-small analyze-again-btn" type="button">↺ Analyze another beat</button>
    </div>
    ${noTonal}
    <div class="result-grid">

      <div class="card big-card key-card">
        <div class="card-label">KEY</div>
        <div class="big-value">${esc(key.label)}</div>
        <div class="sub">relative: <strong>${esc(key.relativeLabel)}</strong> · ${esc(
          key.camelot,
        )}</div>
        ${runnerUp}
        <div class="badges">${confBadge(key.confidence)}</div>
      </div>

      <div class="card big-card bpm-card">
        <div class="card-label">BPM</div>
        <div class="big-value">${esc(bpm.bpmDisplay)}</div>
        <div class="sub">${esc(bpm.altDisplay)} <span class="muted">${esc(bpm.altLabel)}</span></div>
        <div class="badges">${confBadge(bpm.confidence)}</div>
        <div class="bpm-filename" title="${esc(file.name)}">${esc(file.name)}</div>
      </div>

      <div class="card tuning-card">
        <div class="card-label">TUNING</div>
        <div class="med-value ${tuning.detuned ? "is-detuned" : "is-intune"}">${esc(tuningLine)}</div>
      </div>
    </div>

    ${theorySection}

    <!-- Audio preview (waveform, transport, beat grid, metronome, loop, tempo) -->
    <div class="card preview-card" id="preview-card"></div>

    <!-- In-results ad slot (fixed height; never beside the controls) -->
    <div class="ad-slot ad-results" data-ad="results" aria-hidden="true"></div>

    <div class="card setup-card">
      <h2>How to set your pitch corrector</h2>
      <div class="setup-head">
        <label for="plugin-select" class="setup-label">Your plugin</label>
        <select id="plugin-select" class="plugin-select">
          ${PLUGINS.map(
            (p) =>
              `<option value="${p.id}">${esc(p.name)}${p.free ? " (free)" : ""}</option>`,
          ).join("")}
        </select>
      </div>

      <div class="setup-body">
        <div class="setup-steps" id="setup-steps"></div>
        <div class="setup-visual">${renderPitchPanel({
          keyNote,
          scaleName,
          a4Display: tuning.hz.toFixed(1),
          detuned: tuning.detuned,
        })}</div>
      </div>

      <div class="setup-foot">
        <button class="btn copy-btn" id="copy-btn" type="button" data-copy="${esc(copyText)}">
          Copy settings
        </button>
        <code class="copy-preview">${esc(copyText)}</code>
      </div>
    </div>

    <div class="analyze-again-wrap">
      <button class="btn btn-ghost analyze-again-btn" id="analyze-again" type="button">↺ Analyze another beat</button>
    </div>
  </div>`;

  // Plugin picker
  const select = container.querySelector<HTMLSelectElement>("#plugin-select")!;
  const stepsEl = container.querySelector<HTMLDivElement>("#setup-steps")!;
  const renderSteps = (id: string) => {
    const plugin = PLUGINS.find((p) => p.id === id) ?? PLUGINS[0];
    const steps = plugin.steps(ctx);
    stepsEl.innerHTML = `<ol>${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`;
  };
  renderSteps(select.value);
  select.addEventListener("change", () => renderSteps(select.value));

  // Copy button
  const copyBtn = container.querySelector<HTMLButtonElement>("#copy-btn")!;
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(copyText);
      copyBtn.textContent = "Copied ✓";
      setTimeout(() => (copyBtn.textContent = "Copy settings"), 1600);
    } catch {
      copyBtn.textContent = "Press Ctrl/Cmd+C";
    }
  });

  // Save to library
  const saveBtn = container.querySelector<HTMLButtonElement>("#save-library");
  saveBtn?.addEventListener("click", () => {
    const dot = file.name.lastIndexOf(".");
    const title = dot > 0 ? file.name.slice(0, dot) : file.name;
    const rec = saveBeat({
      title,
      producer: "",
      source: "",
      keyLabel: key.label,
      keyNote,
      scale: key.scale,
      camelot: key.camelot,
      bpm: bpm.bpm,
      bpmDisplay: bpm.bpmDisplay,
      tuningHz: tuning.hz,
      detuned: tuning.detuned,
      durationSec: result.durationSec,
      dateAnalyzed: new Date().toISOString(),
      notes: "",
      tags: [],
      status: "idea",
      favorite: false,
    });
    if (rec) {
      saveBtn.innerHTML = 'Saved ✓ · <a href="/library.html">View library</a>';
      saveBtn.disabled = true;
      saveBtn.classList.add("saved");
    } else {
      saveBtn.textContent = "Couldn't save (storage full?)";
    }
  });

  // Audio preview — lazy-loaded (keeps wavesurfer out of the landing bundle).
  const previewEl = container.querySelector<HTMLElement>("#preview-card")!;
  const myToken = ++previewToken;
  void import("./preview").then(({ initPreview }) => {
    if (myToken !== previewToken) return; // superseded by a newer render/reset
    activeCleanup = initPreview(previewEl, { file, bpm, keyNote, scaleName });
  });
}
