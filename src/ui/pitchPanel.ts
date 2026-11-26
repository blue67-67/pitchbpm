// Renders an ORIGINAL, generic pitch-correction panel as inline SVG with the
// detected values filled in. This is deliberately NOT a copy or lookalike of
// any real plugin's UI, logo or layout — just a clean, abstract illustration of
// the three controls that matter: Key, Scale, and Reference (A4).
//
// Colours come from CSS variables so it matches light/dark themes.

export interface PanelData {
  keyNote: string; // "F#"
  scaleName: "Major" | "Minor";
  a4Display: string; // "434.8"
  detuned: boolean;
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function renderPitchPanel(d: PanelData): string {
  const isMinor = d.scaleName === "Minor";
  const refAccent = d.detuned; // highlight reference strongly when detuned

  // knob rotation: cosmetic, points toward the key label
  return `
<svg viewBox="0 0 520 240" role="img"
     aria-label="Pitch corrector settings: Key ${esc(d.keyNote)}, Scale ${esc(d.scaleName)}, Reference A4 ${esc(
       d.a4Display,
     )} hertz"
     xmlns="http://www.w3.org/2000/svg" class="pitch-panel-svg">
  <defs>
    <linearGradient id="pp-face" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="var(--panel-2)"/>
      <stop offset="1" stop-color="var(--panel-1)"/>
    </linearGradient>
    <filter id="pp-glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="4" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>

  <!-- body -->
  <rect x="2" y="2" width="516" height="236" rx="16" fill="url(#pp-face)"
        stroke="var(--border)" stroke-width="1.5"/>
  <text x="24" y="34" class="pp-title" fill="var(--text-dim)">PITCH CORRECTION</text>
  <line x1="24" y1="48" x2="496" y2="48" stroke="var(--border)" stroke-width="1"/>

  <!-- KEY (knob) -->
  <g transform="translate(96,150)">
    <text x="0" y="-78" text-anchor="middle" class="pp-label" fill="var(--text-dim)">KEY</text>
    <circle r="52" fill="var(--panel-1)" stroke="var(--accent)" stroke-width="2.5" filter="url(#pp-glow)"/>
    <circle r="52" fill="none" stroke="var(--border)" stroke-width="1"/>
    <text x="0" y="14" text-anchor="middle" class="pp-key" fill="var(--text)">${esc(d.keyNote)}</text>
    <circle cx="0" cy="-38" r="3.5" fill="var(--accent)"/>
  </g>

  <!-- SCALE (two-position switch) -->
  <g transform="translate(206,96)">
    <text x="52" y="-14" text-anchor="middle" class="pp-label" fill="var(--text-dim)">SCALE</text>
    <rect x="0" y="0" width="104" height="40" rx="20" fill="var(--panel-1)" stroke="var(--border)" stroke-width="1"/>
    <rect x="${isMinor ? 52 : 2}" y="2" width="50" height="36" rx="18" fill="var(--accent)" opacity="0.18"/>
    <rect x="${isMinor ? 52 : 2}" y="2" width="50" height="36" rx="18" fill="none" stroke="var(--accent)" stroke-width="2"/>
    <text x="27" y="26" text-anchor="middle" class="pp-sw ${isMinor ? "" : "on"}"
          fill="${isMinor ? "var(--text-dim)" : "var(--text)"}">Maj</text>
    <text x="77" y="26" text-anchor="middle" class="pp-sw ${isMinor ? "on" : ""}"
          fill="${isMinor ? "var(--text)" : "var(--text-dim)"}">Min</text>
  </g>

  <!-- REFERENCE A4 (field) -->
  <g transform="translate(206,160)">
    <text x="0" y="-12" class="pp-label" fill="var(--text-dim)">REFERENCE (A4)</text>
    <rect x="0" y="0" width="290" height="48" rx="10"
          fill="var(--panel-1)"
          stroke="${refAccent ? "var(--warn)" : "var(--border)"}"
          stroke-width="${refAccent ? 2.5 : 1}"
          ${refAccent ? 'filter="url(#pp-glow)"' : ""}/>
    <text x="18" y="31" class="pp-ref" fill="var(--text)">${esc(d.a4Display)}</text>
    <text x="150" y="31" class="pp-ref-unit" fill="var(--text-dim)">Hz</text>
    ${
      refAccent
        ? `<text x="282" y="31" text-anchor="end" class="pp-badge" fill="var(--warn)">DETUNED</text>`
        : `<text x="282" y="31" text-anchor="end" class="pp-badge" fill="var(--ok)">440 standard</text>`
    }
  </g>
</svg>`;
}
