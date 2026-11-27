/// <reference types="vite/client" />
import "./styles.css";
import { config } from "./config";
import { validateFile, decodeAndPrepare } from "./audio/decode";
import { renderResults, stopPreview } from "./ui/results";
import { initAds } from "./ads/ads";
import { initAnalytics } from "./analytics";
import type { WorkerRequest, WorkerResponse, AnalysisResult } from "./audio/types";

// ── DOM refs ────────────────────────────────────────────────────────────
const $ = <T extends HTMLElement = HTMLElement>(sel: string) =>
  document.querySelector<T>(sel)!;

const dropzone = $("#dropzone");
const fileInput = $<HTMLInputElement>("#file-input");
const toolSection = $("#tool");
const progressSection = $("#progress");
const progressBar = $<HTMLElement>("#progress-bar");
const progressStage = $("#progress-stage");
const resultsSection = $("#results");
const errorSection = $("#error");
const errorMsg = $("#error-msg");

// ── Branding from config ────────────────────────────────────────────────
document.querySelectorAll("[data-site-name]").forEach((el) => {
  el.textContent = config.SITE_NAME;
});
document.title = `${config.SITE_NAME} — Free Key, BPM & Tuning Finder for Beats`;
const yearEl = document.querySelector("[data-year]");
if (yearEl) yearEl.textContent = String(new Date().getFullYear());
if (config.footerLink.show) {
  const fl = document.querySelector<HTMLAnchorElement>("[data-footer-link]");
  if (fl) {
    fl.textContent = config.footerLink.label;
    fl.href = config.footerLink.href;
    fl.hidden = false;
  }
}

// ── Worker (lazy) ─────────────────────────────────────────────────────────
let worker: Worker | null = null;
function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./audio/worker.ts", import.meta.url), { type: "module" });
  }
  return worker;
}

// ── View state ────────────────────────────────────────────────────────────
type View = "idle" | "analyzing" | "results" | "error";
function setView(v: View) {
  toolSection.classList.toggle("hidden", v !== "idle");
  progressSection.classList.toggle("hidden", v !== "analyzing");
  resultsSection.classList.toggle("hidden", v !== "results");
  errorSection.classList.toggle("hidden", v !== "error");
}

function setProgress(p: number, stage: string) {
  progressBar.style.width = `${Math.round(p * 100)}%`;
  progressBar.setAttribute("aria-valuenow", String(Math.round(p * 100)));
  progressStage.textContent = stage;
}

function showError(message: string) {
  errorMsg.textContent = message;
  setView("error");
}

// ── Main handler ────────────────────────────────────────────────────────
async function handleFile(file: File) {
  const v = validateFile(file);
  if (!v.ok) {
    showError(v.error ?? "That file can't be used.");
    return;
  }

  stopPreview(); // tear down any previous preview before a new analysis
  setView("analyzing");
  setProgress(0.01, "Reading file");

  let prepared;
  try {
    prepared = await decodeAndPrepare(file, (stage) => setProgress(0.05, stage));
  } catch (err) {
    showError(err instanceof Error ? err.message : "Could not read that file.");
    return;
  }

  const w = getWorker();
  const onMessage = (ev: MessageEvent<WorkerResponse>) => {
    const msg = ev.data;
    if (msg.type === "progress") {
      // Worker progress covers 10%..100% of the bar; decode already used the first bit.
      setProgress(0.1 + msg.progress * 0.9, msg.stage);
    } else if (msg.type === "result") {
      w.removeEventListener("message", onMessage);
      // Beats are relative to the trimmed analysis signal; shift them back onto
      // the full-file timeline so the waveform beat grid lines up.
      const off = prepared.trimStartSec;
      if (off > 0) {
        msg.result.bpm.beats = msg.result.bpm.beats.map((b) => b + off);
      }
      showResults(msg.result, file);
    } else if (msg.type === "error") {
      w.removeEventListener("message", onMessage);
      showError(`Analysis failed: ${msg.message}`);
    }
  };
  w.addEventListener("message", onMessage);

  const req: WorkerRequest = {
    type: "analyze",
    samples: prepared.samples,
    sampleRate: prepared.sampleRate,
  };
  // Transfer the sample buffer (zero-copy) to the worker.
  w.postMessage(req, [prepared.samples.buffer]);
}

function showResults(result: AnalysisResult, file: File) {
  renderResults(resultsSection, result, file);
  setView("results");
  // Re-init the in-results ad slot that was just rendered.
  initAds();
  resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });

  document.querySelectorAll<HTMLButtonElement>(".analyze-again-btn").forEach((again) =>
    again.addEventListener("click", () => {
      stopPreview();
      setView("idle");
      fileInput.value = "";
      toolSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }),
  );
}

// ── Drop zone wiring (mouse + keyboard + drag/drop) ───────────────────────
function pickFile() {
  fileInput.click();
}
dropzone.addEventListener("click", pickFile);
dropzone.addEventListener("keydown", (e) => {
  const ke = e as KeyboardEvent;
  if (ke.key === "Enter" || ke.key === " ") {
    e.preventDefault();
    pickFile();
  }
});
fileInput.addEventListener("change", () => {
  const f = fileInput.files?.[0];
  if (f) handleFile(f);
});

let dragDepth = 0;
["dragenter", "dragover"].forEach((type) =>
  dropzone.addEventListener(type, (e) => {
    e.preventDefault();
    if (type === "dragenter") dragDepth++;
    dropzone.classList.add("dragging");
  }),
);
["dragleave", "drop"].forEach((type) =>
  dropzone.addEventListener(type, (e) => {
    e.preventDefault();
    if (type === "dragleave") {
      dragDepth--;
      if (dragDepth > 0) return;
    }
    dragDepth = 0;
    dropzone.classList.remove("dragging");
  }),
);
dropzone.addEventListener("drop", (e) => {
  const dt = (e as DragEvent).dataTransfer;
  const f = dt?.files?.[0];
  if (f) handleFile(f);
});

$("#error-retry").addEventListener("click", () => {
  setView("idle");
  fileInput.value = "";
});

// ── Consent hook (placeholder; wire a certified CMP for EU/UK) ────────────
function initConsent() {
  const banner = document.querySelector<HTMLElement>("#consent-banner");
  if (!banner) return;
  const KEY = "kd-consent";
  const decided = localStorage.getItem(KEY);
  if (config.consent.required && !decided) {
    banner.hidden = false;
    banner.classList.remove("hidden");
  }
  const close = (val: string) => {
    try {
      localStorage.setItem(KEY, val);
    } catch {
      /* ignore */
    }
    banner.hidden = true;
    banner.classList.add("hidden");
  };
  document.querySelector("#consent-accept")?.addEventListener("click", () => close("accepted"));
  document.querySelector("#consent-decline")?.addEventListener("click", () => close("declined"));
}

// ── Boot ──────────────────────────────────────────────────────────────────
setView("idle");
initConsent();
initAnalytics();
// Ads after first paint so they never block the tool rendering.
requestAnimationFrame(() => initAds());

// Register the service worker (production only) so the site is installable as a
// lightweight desktop/mobile app and launches instantly.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* install is a progressive enhancement; ignore failures */
    });
  });
}

// "Install app" button — appears only when the browser offers installation
// (Chromium desktop/Android), and triggers the native install prompt.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let deferredInstall: BeforeInstallPromptEvent | null = null;
const installBtn = document.querySelector<HTMLButtonElement>("#install-btn");
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstall = e as BeforeInstallPromptEvent;
  if (installBtn) installBtn.hidden = false;
});
installBtn?.addEventListener("click", async () => {
  if (!deferredInstall) return;
  await deferredInstall.prompt();
  await deferredInstall.userChoice;
  deferredInstall = null;
  installBtn.hidden = true;
});
window.addEventListener("appinstalled", () => {
  if (installBtn) installBtn.hidden = true;
});
