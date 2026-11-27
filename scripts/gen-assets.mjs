// Generates og-image.png, favicon PNGs and favicon.svg into /public from inline
// SVG. Run: node scripts/gen-assets.mjs   (dev-only; not shipped)
import { Resvg } from "@resvg/resvg-js";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

const BG = "#0b0d12";
const PANEL = "#141822";
const BORDER = "#2a3242";
const ACCENT = "#6ee7b7";
const ACCENT2 = "#38bdf8";
const TEXT = "#f2f5fa";
const DIM = "#93a0b5";

// ── Brand mark (the ◈ diamond) as a reusable SVG group ───────────────────
function mark(cx, cy, r, stroke = ACCENT) {
  return `
    <g transform="translate(${cx} ${cy})">
      <path d="M0 ${-r} L${r} 0 L0 ${r} L${-r} 0 Z" fill="none" stroke="${stroke}" stroke-width="${r * 0.18}" stroke-linejoin="round"/>
      <path d="M0 ${-r * 0.42} L${r * 0.42} 0 L0 ${r * 0.42} L${-r * 0.42} 0 Z" fill="${stroke}"/>
    </g>`;
}

// ── OG image 1200x630 ─────────────────────────────────────────────────────
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="g" cx="50%" cy="0%" r="90%">
      <stop offset="0" stop-color="#121826"/>
      <stop offset="0.6" stop-color="${BG}"/>
    </radialGradient>
    <linearGradient id="accentgrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${ACCENT}"/>
      <stop offset="1" stop-color="${ACCENT2}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#g)"/>

  <!-- brand row -->
  ${mark(96, 90, 26)}
  <text x="140" y="100" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="700" fill="${TEXT}">PitchBPM</text>

  <!-- headline -->
  <text x="90" y="270" font-family="Segoe UI, Arial, sans-serif" font-size="88" font-weight="800" fill="${TEXT}" letter-spacing="-2">Find the <tspan fill="${ACCENT}">key</tspan>, <tspan fill="${ACCENT}">BPM</tspan></text>
  <text x="90" y="372" font-family="Segoe UI, Arial, sans-serif" font-size="88" font-weight="800" fill="${TEXT}" letter-spacing="-2">&amp; tuning of any beat</text>

  <text x="92" y="448" font-family="Segoe UI, Arial, sans-serif" font-size="34" fill="${DIM}">Drop an MP3 or WAV — instant results, plus your Auto-Tune settings.</text>

  <!-- result chips -->
  <g font-family="Segoe UI, Arial, sans-serif">
    <rect x="92" y="498" width="210" height="76" rx="14" fill="${PANEL}" stroke="${BORDER}"/>
    <text x="112" y="532" font-size="20" fill="${DIM}">KEY</text>
    <text x="112" y="562" font-size="30" font-weight="800" fill="${TEXT}">F# minor</text>

    <rect x="326" y="498" width="150" height="76" rx="14" fill="${PANEL}" stroke="${BORDER}"/>
    <text x="346" y="532" font-size="20" fill="${DIM}">BPM</text>
    <text x="346" y="562" font-size="30" font-weight="800" fill="${TEXT}">142</text>

    <rect x="500" y="498" width="250" height="76" rx="14" fill="${PANEL}" stroke="${BORDER}"/>
    <text x="520" y="532" font-size="20" fill="${DIM}">TUNING</text>
    <text x="520" y="562" font-size="30" font-weight="800" fill="${ACCENT}">A4 440 Hz</text>
  </g>

  <!-- privacy line -->
  <text x="92" y="610" font-family="Segoe UI, Arial, sans-serif" font-size="24" fill="${DIM}">🔒 100% in your browser — your beat never leaves your device</text>

  <!-- decorative waveform -->
  <g opacity="0.5" transform="translate(820 120)">
    ${Array.from({ length: 26 }, (_, i) => {
      const h = 30 + Math.abs(Math.sin(i * 0.9)) * 180;
      return `<rect x="${i * 11}" y="${-h / 2}" width="5" height="${h}" rx="2.5" fill="url(#accentgrad)" opacity="${0.35 + (i % 5) * 0.12}"/>`;
    }).join("")}
  </g>
</svg>`;

// ── Favicon (square) ──────────────────────────────────────────────────────
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="${BG}"/>
  <rect x="16" y="16" width="480" height="480" rx="100" fill="none" stroke="${BORDER}" stroke-width="6"/>
  ${mark(256, 256, 150)}
</svg>`;

function renderPng(svg, width, file) {
  const r = new Resvg(svg, { fitTo: { mode: "width", value: width } });
  const png = r.render().asPng();
  writeFileSync(join(PUBLIC, file), png);
  console.log(`  wrote ${file} (${width}px, ${(png.length / 1024).toFixed(0)} KB)`);
}

// Maskable PWA icon: full-bleed background with the mark in the safe zone
// (smaller + centered) so OS masking never clips it.
const faviconMaskable = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${BG}"/>
  ${mark(256, 256, 110)}
</svg>`;

renderPng(og, 1200, "og-image.png");
renderPng(favicon, 32, "favicon-32.png");
renderPng(favicon, 180, "apple-touch-icon.png");
renderPng(favicon, 192, "icon-192.png");
renderPng(favicon, 512, "icon-512.png");
renderPng(faviconMaskable, 512, "icon-512-maskable.png");
writeFileSync(join(PUBLIC, "favicon.svg"), favicon);
console.log("  wrote favicon.svg");
console.log("Done.");
