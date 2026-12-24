/* 快收伞（Open彩云） PWA service worker: app-shell + static-asset cache, API requests always go to the network. */
const CACHE_VERSION = 'kuaishousan-weather-shell-v4';
const SHELL_FILES = ['manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-32.png'];
const STATIC_FILE_RE = /\.(?:js|css|woff2?|ttf|png|jpe?g|svg|webp|ico)$/i;

self.addEventListener('install', (event) => {
  const scope = self.registration.scope;
  const urls = [new URL('./', scope).href, ...SHELL_FILES.map((file) => new URL(file, scope).href)];
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(urls))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function putIfOk(cache, request, response) {
  if (response && (response.ok || response.type === 'opaque')) {
    try {
      await cache.put(request, response.clone());
    } catch {
      // Ignore storage quota or opaque-response errors.
    }
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const scope = self.registration.scope;
  const sameOrigin = url.origin === self.location.origin;
  const isNavigation = request.mode === 'navigate';

  if (isNavigation && sameOrigin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_VERSION);
        try {
          const response = await fetch(request);
          await putIfOk(cache, new URL('./', scope).href, response);
          return response;
        } catch {
          return (await cache.match(new URL('./', scope).href)) || Response.error();
        }
      })(),
    );
    return;
  }

  // Same-origin static files plus app JS/CSS bundles hosted on the Miaoda CDN are cached;
  // third-party map/radar tiles and weather APIs stay out of the cache so it cannot grow without bound.
  const isSameOriginAsset = sameOrigin && STATIC_FILE_RE.test(url.pathname);
  const isCdnBundle = !sameOrigin && /\/assets\/[^/]+\.(?:js|css|woff2?|ttf)$/i.test(url.pathname);
  if (!isSameOriginAsset && !isCdnBundle) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(request, { ignoreVary: true });
      if (cached) return cached;
      try {
        const response = await fetch(request);
        await putIfOk(cache, request, response);
        return response;
      } catch {
        return cached || Response.error();
      }
    })(),
  );
});
