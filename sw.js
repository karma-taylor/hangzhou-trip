const CACHE_NAME = "hz-trip-v2";
const TILE_CACHE = "hz-tiles-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./vendor/leaflet.min.css",
  "./vendor/leaflet.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== TILE_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = event.request.url;
  // Cache Gaode map tiles dynamically so viewed areas work offline in mountains
  if (url.includes("autonavi.com/appmaptile")) {
    event.respondWith(
      caches.open(TILE_CACHE).then((cache) =>
        cache.match(event.request).then((cached) => {
          if (cached) return cached;
          return fetch(event.request).then((resp) => {
            if (resp && (resp.status === 200 || resp.type === "opaque")) {
              cache.put(event.request, resp.clone());
            }
            return resp;
          }).catch(() => cached);
        })
      )
    );
    return;
  }

  // Core app shell: stale-while-revalidate (instant offline load + background refresh)
  if (event.request.method === "GET" && url.startsWith(self.location.origin)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          const net = fetch(event.request).then((resp) => {
            if (resp && resp.status === 200) cache.put(event.request, resp.clone());
            return resp;
          }).catch(() => cached);
          return cached || net;
        })
      )
    );
  }
});
