// Per-plugin "how to set your pitch corrector" instructions, generated from the
// actual analysis result.
//
// GROUND RULES (per spec):
//  - Only use control labels we are confident are correct for that plugin.
//  - Where a label/menu path is uncertain, it carries a TODO(verify) comment
//    listing exactly what to check (collected in README's verify list).
//  - If a plugin has no reference-pitch control, say so and give a fallback.

export interface PluginContext {
  keyNote: string; // "F#"
  scaleName: "Major" | "Minor";
  a4: number; // 440.0
  cents: number; // signed deviation from 440
  detuned: boolean;
}

export interface PluginInfo {
  id: string;
  name: string;
  free?: boolean;
  hasReferencePitch: boolean;
  steps(ctx: PluginContext): string[];
}

function tuneNote(cents: number): string {
  const dir = cents > 0 ? "up" : "down";
  return `${Math.abs(cents).toFixed(0)} cents ${dir}`;
}

/** Shared fallback for plugins without an A4 reference-pitch control. */
function detuneFallback(ctx: PluginContext): string[] {
  if (!ctx.detuned) return [];
  return [
    `This plugin has no reference-pitch (A4) control. The beat is tuned to ${ctx.a4.toFixed(
      1,
    )} Hz (${tuneNote(ctx.cents)} from standard).`,
    `Fallback: either pitch the whole beat by ${tuneNote(
      -ctx.cents,
    )} so it sits at A4 = 440 Hz, or tune your vocal take by ${tuneNote(
      ctx.cents,
    )} to match the beat — then correct with Key/Scale as above.`,
  ];
}

export const PLUGINS: PluginInfo[] = [
  {
    id: "autotune-pro",
    name: "Auto-Tune Pro / Artist",
    hasReferencePitch: true,
    steps(ctx) {
      const s = [
        `Set Key to ${ctx.keyNote}.`,
        `Set Scale to ${ctx.scaleName}.`,
      ];
      if (ctx.detuned) {
        // TODO(verify): exact label/location of the reference-frequency control
        // in current Auto-Tune Pro/Artist (believed: a reference-frequency field
        // defaulting to A = 440 Hz, adjustable).
        s.push(
          `Set the reference frequency from 440 Hz to ${ctx.a4.toFixed(
            1,
          )} Hz so correction tracks the detuned beat.`,
        );
      } else {
        s.push(`Leave the reference frequency at 440 Hz (the beat is in standard tuning).`);
      }
      s.push(`Start with Return Speed/Retune Speed fast for a hard, obvious effect; slower for natural.`);
      return s;
    },
  },
  {
    id: "autotune-access",
    name: "Auto-Tune Access",
    hasReferencePitch: false,
    steps(ctx) {
      // TODO(verify): confirm Auto-Tune Access exposes Key + Scale only (no
      // reference-frequency control).
      return [
        `Set Key to ${ctx.keyNote}.`,
        `Set Scale to ${ctx.scaleName}.`,
        `Adjust Retune Speed to taste.`,
        ...detuneFallback(ctx),
      ];
    },
  },
  {
    id: "autotune-efx",
    name: "Auto-Tune EFX+",
    hasReferencePitch: false,
    steps(ctx) {
      // TODO(verify): confirm EFX+ exposes Key + Scale and no reference-pitch.
      return [
        `Set Key to ${ctx.keyNote}.`,
        `Set Scale to ${ctx.scaleName}.`,
        `Use the Retune Speed / Effect knob for the amount of correction.`,
        ...detuneFallback(ctx),
      ];
    },
  },
  {
    id: "melodyne",
    name: "Celemony Melodyne",
    hasReferencePitch: true,
    steps(ctx) {
      const s = [
        `Melodyne corrects per-note rather than by a fixed key, but setting the scale guides its snapping.`,
        `Open the Scale/Note ruler and set the tonic to ${ctx.keyNote} and the scale to ${ctx.scaleName}.`,
      ];
      if (ctx.detuned) {
        // TODO(verify): exact menu path for Melodyne's reference-pitch / master
        // tuning (believed adjustable from 440 Hz, shown near the pitch ruler).
        s.push(
          `Set the reference pitch from 440 Hz to ${ctx.a4.toFixed(
            1,
          )} Hz so Melodyne's grid matches the beat.`,
        );
      }
      s.push(`Select the notes and apply "Correct Pitch" to the desired percentage.`);
      return s;
    },
  },
  {
    id: "waves-tune-rt",
    name: "Waves Tune Real-Time",
    hasReferencePitch: false,
    steps(ctx) {
      // TODO(verify): confirm Waves Tune Real-Time uses Root + Scale and whether
      // a reference/tuning (A4) control exists in the current version.
      return [
        `Set Root to ${ctx.keyNote}.`,
        `Set Scale to ${ctx.scaleName}.`,
        `Dial Speed and Note Transition for how aggressive the tuning sounds.`,
        ...detuneFallback(ctx),
      ];
    },
  },
  {
    id: "fl-pitcher",
    name: "FL Studio Pitcher",
    hasReferencePitch: false,
    steps(ctx) {
      // TODO(verify): confirm Pitcher's key control labels (root note selector +
      // scale) and that it has no reference-frequency setting.
      return [
        `Set the root note to ${ctx.keyNote}.`,
        `Set the scale to ${ctx.scaleName} (or draw the ${ctx.scaleName.toLowerCase()} scale on the keyboard).`,
        `Set Pitch Center / correction amount to taste.`,
        ...detuneFallback(ctx),
      ];
    },
  },
  {
    id: "graillon",
    name: "Auburn Sounds Graillon",
    free: true,
    hasReferencePitch: false,
    steps(ctx) {
      // TODO(verify): confirm Graillon's "Correction" tab key/scale control
      // labels and that it has no A4 reference-pitch control.
      return [
        `Open the Pitch Correction section.`,
        `Set the key/root to ${ctx.keyNote} and the scale to ${ctx.scaleName}.`,
        `Raise "Correction Amount" and set "Correction Speed" (a.k.a. Inertia) for hardness.`,
        ...detuneFallback(ctx),
      ];
    },
  },
  {
    id: "generic",
    name: "Generic / other",
    hasReferencePitch: false,
    steps(ctx) {
      const s = [
        `Set the key / root note to ${ctx.keyNote}.`,
        `Set the scale (or mode) to ${ctx.scaleName}.`,
      ];
      if (ctx.detuned) {
        s.push(
          `If your tuner has a reference-pitch (A4 / master tuning) control, set it to ${ctx.a4.toFixed(
            1,
          )} Hz. If not, see the fallback below.`,
          ...detuneFallback(ctx),
        );
      }
      s.push(`Adjust the correction speed/strength to taste.`);
      return s;
    },
  },
];
