/* Service Worker — Calcolatore Convenienza Buonuscita & NASpI
   Permette l'installazione PWA e il funzionamento 100% offline. */
const CACHE_NAME = "buonuscita-pwa-v10";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css?v=0.9.1",
  "./app.js?v=0.9.1",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first per HTML, CSS e JS (così gli aggiornamenti arrivano subito), fallback su cache offline
  if (
    req.mode === "navigate" ||
    req.destination === "document" ||
    req.destination === "style" ||
    req.destination === "script"
  ) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || (req.mode === "navigate" ? caches.match("./index.html") : undefined)))
    );
    return;
  }

  // Stale-while-revalidate per CSS, JS, manifest e icone
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
