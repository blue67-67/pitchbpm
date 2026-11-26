import { config } from "./config";

// Privacy-friendly analytics hook. Off by default. Flip config.analytics.provider
// to "plausible" or "ga4" and fill in the id/domain. Loaded lazily and only when
// configured, so it never touches the critical render path.
export function initAnalytics(): void {
  const a = config.analytics;
  if (a.provider === "plausible" && a.plausibleDomain) {
    const s = document.createElement("script");
    s.defer = true;
    s.setAttribute("data-domain", a.plausibleDomain);
    s.src = a.plausibleSrc;
    document.head.appendChild(s);
  } else if (a.provider === "ga4" && a.ga4MeasurementId) {
    const g = document.createElement("script");
    g.async = true;
    g.src = `https://www.googletagmanager.com/gtag/js?id=${a.ga4MeasurementId}`;
    document.head.appendChild(g);
    const inline = document.createElement("script");
    inline.textContent = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${a.ga4MeasurementId}',{anonymize_ip:true});`;
    document.head.appendChild(inline);
  }
}
