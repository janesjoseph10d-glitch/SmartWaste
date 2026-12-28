// Minimal service worker: makes the app installable and shows an offline notice for
// page navigations. API calls and private images are never cached.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          '<!doctype html><meta name="viewport" content="width=device-width"><title>Offline</title><body style="font-family:sans-serif;padding:2rem"><h1>You are offline</h1><p>Smart Waste Watch needs an internet connection. Any report you were writing is still in the form — reconnect and submit again.</p></body>',
          { headers: { "content-type": "text/html; charset=utf-8" } },
        ),
    ),
  );
});
