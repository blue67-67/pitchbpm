# KeyDrop — Free Key, BPM & Tuning Finder for Beats

A single-purpose website: an artist drops in a beat (MP3/WAV) and instantly gets
the **key**, **BPM**, and **tuning** (A4 Hz / cents), plus exactly how to set
their Auto-Tune / pitch corrector to match — with a visual.

Everything runs **100% in the browser**. The audio file never leaves the device,
so hosting costs are ~$0 and it's privacy-friendly by design.

> `SITE_NAME` ("KeyDrop") is a placeholder — change it in `src/config.ts` once
> you pick a domain.

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # static output in dist/
npm run preview    # preview the production build
```

Deploy the `dist/` folder to any static host (Cloudflare Pages, Netlify,
Vercel). No backend, no accounts, no server code.

---

## How it works (and why it's accurate)

Accuracy of key + BPM is the whole product, so the detection is a measured
pipeline, not a single function call. The **same analysis code** (`src/audio/`)
runs in the browser worker *and* in the Node accuracy harness (`eval/`) — so what
we measure is what ships.

Engine: **[Essentia.js](https://essentia.upf.edu/)** (WASM).

1. **Decode** with the Web Audio API, downmix to mono, resample to 44.1 kHz
   (`src/audio/decode.ts`). Analyzes the whole file, not just the first 30 s.
2. **Tuning first** (`tuning.ts`): estimate the A4 reference from spectral peaks
   **above the kick band** (kicks/808s otherwise drag the estimate). The detected
   Hz is fed into key detection so a detuned beat isn't mis-keyed.
3. **Key** (`key.ts`): run several key profiles (`edma`, `bgate`, `temperley`,
   `krumhansl`, `shaath`) on the full track, plus **segment voting** over
   overlapping windows with the default profile. Confidence comes from how much
   the profiles + segments agree and the key strength. Relative-major/minor,
   parallel, and fifth confusions are handled explicitly and surfaced as the
   runner-up ("Could also be …").
4. **BPM** (`bpm.ts`): `RhythmExtractor2013` (multifeature), then resolve
   half/double-time with a prior suited to rap (70 → 140 etc.). The alternate is
   always shown.
5. Everything runs in a **Web Worker** so the UI never freezes — verified on a
   10-minute file (main thread stayed responsive; finished in ~40 s).

### Measured accuracy (synthetic set)

Run `npm run eval`. On the 12 built-in synthetic files:

```
Key    exact 100%   incl. relative 100%
BPM    within 1.5   100%   incl. half/double 100%
Tuning mean error   1.2 cents
```

The synthetics are clean and unambiguous, so **all profiles score ~100% on them —
they prove the pipeline works but can't tell the profiles apart.** Drop in your
own labeled real beats (see below) to get a meaningful per-profile comparison and
choose the best default.

### Choosing the key profile from real data

`eval/run.ts` prints a **per-profile key accuracy** table. Whichever profile wins
on *your* real beats, set it as `defaultProfile` in `src/audio/analyze.ts`
(currently `edma`, a solid default for electronic/hip-hop).

---

## Add labeled beats to the eval set

Drop `.wav`/`.mp3` files into `eval/audio/` named like:

```
Fsharp_minor_142bpm_440hz.wav
```

Full convention in [`eval/README.md`](eval/README.md). Your beats are git-ignored
by default.

```bash
npm run eval:gen   # regenerate synthetic test files
npm run eval       # measure accuracy (key / BPM / tuning)
```

---

## Plug in Google AdSense

Ad slots are reserved at fixed sizes so ads never shift layout or sit against the
controls (both AdSense policy and good UX). Until configured they show labeled
placeholder boxes.

1. In `src/config.ts` set `ads.enabled: true` and fill in `ads.publisherId` and
   the three `ads.slots` ids.
2. Put the same publisher id in `public/ads.txt`.
3. For EU/UK personalized ads, set `consent.required: true` and wire a
   Google-certified CMP (the current banner is a placeholder).

## Analytics

In `src/config.ts`, set `analytics.provider` to `"plausible"` or `"ga4"` and fill
in the domain / measurement id. Default is `"none"` (no tracking, no scripts).

---

## License — important

This project uses **Essentia.js, which is AGPL-3.0**. You chose to **open-source**
the site, which satisfies AGPL cleanly:

- AGPL's network clause means anyone who **uses** the site must be able to get its
  **complete source code**. The footer links to the source — point that link
  (and the `https://example.com/source` placeholder) at your public repo.
- AGPL does **not** restrict ads or charging money. You keep all ad revenue.
- If you ever want to close the source, buy a **commercial Essentia license** from
  UPF's Music Technology Group instead.

No non-commercial-only (CC BY-NC / "research only") models or datasets are used in
the shipped product.

| Dependency | License |
|---|---|
| essentia.js | AGPL-3.0-only (commercial license available) |
| vite | MIT |
| typescript | Apache-2.0 |
| @types/node, tsx (dev) | MIT |
| node-web-audio-api (dev, eval only) | MIT/BSD |

This site's own code is released under **AGPL-3.0-only** (see `package.json`).

---

## TODO(verify) — check these before launch

**Plugin control labels** (in `src/ui/plugins.ts`) — confirm against the current
versions; where a control was uncertain it's marked in code:

- [ ] Auto-Tune Pro / Artist — exact label & location of the **reference-frequency**
      control (we say "set from 440 Hz to X Hz").
- [ ] Auto-Tune Access — confirm it exposes **Key + Scale only** (no reference pitch).
- [ ] Auto-Tune EFX+ — confirm Key + Scale, no reference pitch.
- [ ] Melodyne — exact menu path for **reference pitch / master tuning**.
- [ ] Waves Tune Real-Time — confirm **Root + Scale**, and whether an A4/reference
      control exists.
- [ ] FL Studio Pitcher — confirm the root-note/scale control labels; confirm no
      reference-frequency setting (we route it to the fallback).
- [ ] Auburn Sounds Graillon — confirm the Pitch-Correction tab's key/scale labels;
      confirm no A4 reference control.

**Launch / legal / SEO**

- [ ] Replace `example.com` in `index.html` (canonical, OG, source link),
      `public/robots.txt`, and `public/sitemap.xml` with your real domain.
- [x] ~~Add a real `/og-image.png`~~ — done (plus `favicon.svg`, `favicon-32.png`,
      `apple-touch-icon.png`). Regenerate anytime with `npm run assets` after
      editing `scripts/gen-assets.mjs`.
- [ ] Point the footer **"Source code"** link at your public repo (AGPL requirement).
- [ ] `public/ads.txt` — replace `pub-0000000000000000` with your AdSense publisher id.
- [ ] `src/config.ts` — AdSense publisher id + 3 slot ids.
- [ ] Privacy page — add a real **contact** email/link.
- [ ] If serving personalized ads in EU/UK, replace the placeholder consent banner
      with a **Google-certified CMP** (`src/main.ts` / `#consent-banner`).

---

## Project layout

```
index.html  privacy.html  terms.html     landing + legal pages
public/        ads.txt robots.txt sitemap.xml
src/
  config.ts                              SITE_NAME, ads, analytics, consent
  main.ts  styles.css                    UI glue, drop zone, worker wiring
  audio/
    analyze.ts                           orchestrator (SHARED browser + eval)
    tuning.ts  key.ts  bpm.ts            detection stages
    decode.ts                            decode + downmix + resample
    worker.ts                            runs analysis off the main thread
    essentia.ts  theory.ts  types.ts
  ui/  results.ts  pitchPanel.ts  plugins.ts
  ads/ ads.ts        analytics.ts
eval/                                    accuracy harness + synthetic generator
```
