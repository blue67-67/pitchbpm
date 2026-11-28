// A clean 2-octave piano keyboard (inline SVG) with the detected key's scale
// notes highlighted and the tonic emphasized. Helps singers/writers see which
// notes are "safe" over the beat.
import { scalePitchClasses, pcName, type Scale } from "../audio/theory";

const WHITE_W = 34;
const WHITE_H = 124;
const BLACK_W = 21;
const BLACK_H = 78;
const OCTAVES = 2;

const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11]; // C D E F G A B
// black key sits just after these white-key indices (within an octave), with pc:
const BLACKS = [
  { after: 0, pc: 1 }, // C#
  { after: 1, pc: 3 }, // D#
  { after: 3, pc: 6 }, // F#
  { after: 4, pc: 8 }, // G#
  { after: 5, pc: 10 }, // A#
];

export function renderKeyboard(tonic: number, scale: Scale): string {
  const scalePcs = new Set(scalePitchClasses(tonic, scale));
  const width = OCTAVES * 7 * WHITE_W;

  const whites: string[] = [];
  const whiteLabels: string[] = [];
  const blacks: string[] = [];
  const blackLabels: string[] = [];

  for (let oct = 0; oct < OCTAVES; oct++) {
    const base = oct * 7;
    // white keys
    WHITE_PCS.forEach((pc, i) => {
      const x = (base + i) * WHITE_W;
      const inScale = scalePcs.has(pc);
      const isTonic = pc === tonic;
      const fill = isTonic ? "var(--accent-2)" : inScale ? "var(--accent)" : "#dbe2ee";
      whites.push(
        `<rect x="${x + 1}" y="0" width="${WHITE_W - 2}" height="${WHITE_H}" rx="4" fill="${fill}" stroke="#aab4c4" stroke-width="1"/>`,
      );
      if (inScale) {
        whiteLabels.push(
          `<text x="${x + WHITE_W / 2}" y="${WHITE_H - 12}" text-anchor="middle" class="kb-label${isTonic ? " kb-tonic" : ""}" fill="#0b0d12">${pcName(pc)}</text>`,
        );
      }
    });
    // black keys (drawn on top)
    BLACKS.forEach(({ after, pc }) => {
      const x = (base + after + 1) * WHITE_W - BLACK_W / 2;
      const inScale = scalePcs.has(pc);
      const isTonic = pc === tonic;
      const fill = isTonic ? "var(--accent-2)" : inScale ? "var(--accent)" : "#10141c";
      blacks.push(
        `<rect x="${x}" y="0" width="${BLACK_W}" height="${BLACK_H}" rx="3" fill="${fill}" stroke="#05070b" stroke-width="1"/>`,
      );
      if (inScale) {
        blackLabels.push(
          `<text x="${x + BLACK_W / 2}" y="${BLACK_H - 9}" text-anchor="middle" class="kb-label${isTonic ? " kb-tonic" : ""}" fill="#0b0d12">${pcName(pc)}</text>`,
        );
      }
    });
  }

  return `
<svg viewBox="0 0 ${width} ${WHITE_H}" class="kb-svg" role="img"
     aria-label="Piano keyboard showing the ${pcName(tonic)} ${scale} scale"
     xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
  ${whites.join("")}
  ${whiteLabels.join("")}
  ${blacks.join("")}
  ${blackLabels.join("")}
</svg>`;
}
