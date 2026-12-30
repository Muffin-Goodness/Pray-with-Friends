const CACHE = "prayerx-offline-v15";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(OFFLINE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const script = event.request.destination === "script" || /\.(m?js)(\?|$)/.test(url.pathname);
  const html = event.request.mode === "navigate" || url.pathname === "/" || url.pathname.endsWith(".html");
  if (!script && !html) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (html) {
          const offline = await caches.match(OFFLINE);
          if (offline) return offline;
        }
        return Response.error();
      }),
  );
});
