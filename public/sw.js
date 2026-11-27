// PitchBPM service worker — makes the site installable as a lightweight desktop
// app and lets it launch instantly / work offline for the UI.
//
// Strategy:
//   - Navigations / HTML: network-first (so deploys show up), fall back to cache.
//   - Hashed build assets (/assets/*): cache-first (they never change).
//   - Cross-origin (ads, analytics, fonts): left to the network, never cached.
const CACHE = "pitchbpm-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // ads/analytics → straight to network

  // Immutable hashed assets: cache-first.
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.ok) cache.put(req, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // HTML / everything else same-origin: network-first, fall back to cache, then "/".
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((hit) => hit || caches.match("/")),
      ),
  );
});
