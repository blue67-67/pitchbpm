import { config } from "../config";

// Ad slots are reserved with fixed sizes in CSS so ads never cause layout shift
// and never sit against the controls (both AdSense policy and good UX). When
// ads are disabled we render a clearly-labeled placeholder; when enabled we
// inject the AdSense <ins> and push to adsbygoogle.

const SLOT_IDS: Record<string, keyof typeof config.ads.slots> = {
  leaderboard: "leaderboard",
  results: "results",
  mobile: "mobile",
};

export function initAds(): void {
  const slots = document.querySelectorAll<HTMLElement>("[data-ad]");
  const enabled = config.ads.enabled && !!config.ads.publisherId && !config.ads.publisherId.includes("XXXX");

  if (enabled) loadAdSenseScript(config.ads.publisherId);

  slots.forEach((el) => {
    const kind = el.dataset.ad ?? "";
    if (!enabled) {
      el.classList.add("ad-placeholder");
      el.innerHTML = `<span class="ad-tag">Ad</span>`;
      el.setAttribute("aria-hidden", "true");
      return;
    }
    const slotKey = SLOT_IDS[kind];
    const slotId = slotKey ? config.ads.slots[slotKey] : "";
    const ins = document.createElement("ins");
    ins.className = "adsbygoogle";
    ins.style.display = "block";
    ins.setAttribute("data-ad-client", config.ads.publisherId);
    if (slotId) ins.setAttribute("data-ad-slot", slotId);
    ins.setAttribute("data-ad-format", "auto");
    ins.setAttribute("data-full-width-responsive", "true");
    el.appendChild(ins);
    try {
      (window as unknown as { adsbygoogle: unknown[] }).adsbygoogle =
        (window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle || [];
      (window as unknown as { adsbygoogle: unknown[] }).adsbygoogle.push({});
    } catch {
      /* AdSense not ready yet; it will fill on load */
    }
  });
}

function loadAdSenseScript(pubId: string): void {
  if (document.getElementById("adsbygoogle-js")) return;
  const s = document.createElement("script");
  s.id = "adsbygoogle-js";
  s.async = true;
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
    pubId,
  )}`;
  s.crossOrigin = "anonymous";
  document.head.appendChild(s);
}
