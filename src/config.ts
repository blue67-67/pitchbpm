// ─────────────────────────────────────────────────────────────────────────
//  Site configuration. Everything you'd change before/after launch is here.
// ─────────────────────────────────────────────────────────────────────────

export const config = {
  // Brand name shown across the site.
  SITE_NAME: "PitchBPM",

  // Optional footer credit link. Off by default. Set show:true to enable.
  footerLink: {
    show: false,
    label: "Beats by Plugg Palace",
    href: "https://example.com",
  },

  // ── Ads (Google AdSense) ──────────────────────────────────────────────
  // Leave enabled:false to show labeled placeholder boxes (no network calls).
  // To go live: set enabled:true, fill in your publisher id + slot ids, and
  // put the same publisher id in /public/ads.txt.
  ads: {
    // Keep false until AdSense approves the site; placeholders show meanwhile.
    // Flip to true + add the 3 slot ids after approval to show live ads.
    enabled: false,
    publisherId: "ca-pub-9294366628847258",
    slots: {
      leaderboard: "0000000000", // TODO(verify): top banner slot id (after approval)
      results: "0000000001", // TODO(verify): in-results slot id (after approval)
      mobile: "0000000002", // TODO(verify): responsive mobile slot id (after approval)
    },
  },

  // ── Analytics ─────────────────────────────────────────────────────────
  // Privacy-friendly. Pick one provider or leave as "none".
  analytics: {
    provider: "none" as "none" | "plausible" | "ga4",
    // Plausible:
    plausibleDomain: "", // e.g. "keydrop.app"
    plausibleSrc: "https://plausible.io/js/script.js",
    // GA4:
    ga4MeasurementId: "", // e.g. "G-XXXXXXXXXX"
  },

  // ── Cookie consent / CMP ──────────────────────────────────────────────
  // Ads that use cookies in the EU/UK need a Google-certified CMP. We expose a
  // hook; wire your CMP's script here. When required:true a lightweight notice
  // shows until consent is given (placeholder — replace with your real CMP).
  consent: {
    required: false, // TODO(verify): set true + wire a certified CMP before serving personalized ads in EU/UK
  },
} as const;

export type AppConfig = typeof config;
