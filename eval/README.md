# Accuracy harness

This runs the **exact** analysis code the website ships (`src/audio/*`) on a
folder of labeled audio and prints accuracy for key, BPM and tuning. What you
measure here is what users get.

## Run it

```bash
npm run eval:gen     # (re)create synthetic test files in eval/audio/
npm run eval         # analyze everything in eval/audio/ and print accuracy
```

## Add your own labeled beats

Drop `.wav` or `.mp3` files into `eval/audio/`. Encode the ground-truth labels
in the **filename**:

```
<Note>_<scale>_<bpm>bpm_<A4>hz.<ext>
```

- **Note** — sharps only: `C Csharp D Dsharp E F Fsharp G Gsharp A Asharp B`
  (so B-flat minor is written `Asharp_minor`).
- **scale** — `major` or `minor`.
- **bpm** — the integer tempo *you* would call the beat. The harness also credits
  a half/double-time match, so if you call it 140 and the tool says 70 it still
  counts under "incl. half/double".
- **A4** — the tuning reference in Hz (`440`, `432`, `445`, …).

**Examples**

```
Fsharp_minor_142bpm_440hz.wav
A_minor_75bpm_440hz.mp3
C_major_120bpm_432hz.wav
```

The last two fields are optional — label only what you know:

```
Fsharp_minor.wav               # key only
Gsharp_minor_150bpm.wav        # key + bpm, tuning unscored
```

Your dropped files are git-ignored by default (see `.gitignore`) so your beats
don't get committed.

## What the output means

- **Per-file results** — the detected key / BPM / tuning for each file, with a
  mark: `OK` (exact), `rel` (relative major/minor — wrong tonic but right notes),
  `oct` (right tempo at the wrong octave), `X` (miss).
- **Per-profile KEY accuracy** — each key profile (`edma`, `bgate`, `temperley`,
  `krumhansl`, `shaath`) scored on its own. **Use this to choose the default
  profile**: whichever profile wins on *your* real beats should be set as
  `defaultProfile` in `src/audio/analyze.ts`.
- **SHIPPING pipeline** — the combined multi-profile + segment-voting result that
  the site actually uses.

## Note on the synthetic files

The generated synthetics are deliberately clean and unambiguous, so all profiles
usually score 100% on them — they prove the pipeline works end-to-end but they
**cannot** tell the profiles apart. Add real beats (ideally 20+) to get a
meaningful per-profile comparison and to tune the default.
