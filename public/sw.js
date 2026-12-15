const CACHE_NAME = "still-shell-__STILL_BUILD_ID__";
const APP_SHELL = [
  "./index.html",
/*__STILL_APP_ASSETS__*/
  "./manifest.webmanifest?v=2",
  "./icons/icon-192.png?v=2",
  "./icons/icon-512.png?v=2",
  "./icons/icon-maskable-512.png?v=2",
  "./icons/apple-touch-icon.png?v=2"
];
const SPEECH_ASSETS = [
/*__STILL_SPEECH_ASSETS__*/
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache => {
        await cache.addAll(APP_SHELL.map(path => new Request(path, { cache: "reload" })));
        try {
          for (const asset of SPEECH_ASSETS) {
            const cached = await caches.match(asset);
            if (cached) await cache.put(asset, cached);
          }
        } catch (error) {
          console.warn("Still could not reuse cached pronunciation files.", error);
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("still-shell-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  const port = event.ports[0];
  if (event.data?.type !== "CACHE_SPEECH_RUNTIME" || !port) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(SPEECH_ASSETS.map(async asset => {
        if (!await cache.match(asset)) await cache.add(asset);
      }));
      port.postMessage({ ok: true });
    } catch (error) {
      port.postMessage({ error: error.message || "Could not cache the pronunciation runtime." });
    }
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const scope = self.registration.scope;
  const isLocalAsset = url.href.startsWith(scope);
  if (isLocalAsset && /^(?:d|decks|reminders)\//.test(url.href.slice(scope.length))) return;

  if (request.mode === "navigate" && isLocalAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => (await cache.match("./index.html")) || fetch(request))
    );
    return;
  }

  const isFontAsset = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (!isLocalAsset && !isFontAsset) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(request, { ignoreVary: true });
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok || response.type === "opaque") {
        event.waitUntil(cache.put(request, response.clone()).catch(error => {
          console.warn("Still could not cache an offline asset.", error);
        }));
      }
      return response;
    })
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const fallback = new URL("./?view=learn", self.registration.scope).href;
  let target = fallback;
  try {
    const requested = new URL(event.notification.data?.url || fallback);
    if (requested.origin === self.location.origin && requested.href.startsWith(self.registration.scope)) target = requested.href;
  } catch {}
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async clients => {
      const client = clients.find(item => item.url.startsWith(self.registration.scope));
      if (client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
      return self.clients.openWindow(target);
    })
  );
});
