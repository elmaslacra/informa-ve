const prefix = "informa-offline-";
const cacheName = prefix + "v2";
const offlinePage = "/informa-offline.html";
const offlineScript = "/informa-offline.js";
const assets = [offlinePage, offlineScript];
const publicPages = new Set(["/", "/historial"]);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(assets.map(path => new Request(new URL(path, self.location.origin), { cache: "reload", redirect: "error" }))),
  ));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (assets.includes(url.pathname) && !url.search) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(url.pathname)) ?? fetch(request)));
  } else if (request.mode === "navigate" && publicPages.has(url.pathname)) {
    // A real HTTP response, including a login or error response, must reach the browser.
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(offlinePage)) ?? Response.error();
    }));
  }
});
