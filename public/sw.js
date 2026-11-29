const CACHE_NAME = "still-shell-__STILL_BUILD_ID__";
const APP_SHELL = [
  "./",
  "./index.html",
/*__STILL_APP_ASSETS__*/
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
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

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-cache" })
        .then(response => {
          if (response.ok) event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put("./index.html", response.clone())));
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  const isLocalAsset = url.origin === self.location.origin;
  const isFontAsset = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (!isLocalAsset && !isFontAsset) return;

  event.respondWith(
    caches.match(request, { ignoreVary: true }).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok || response.type === "opaque") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      });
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
