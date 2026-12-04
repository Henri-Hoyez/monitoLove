self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function safePath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

self.addEventListener("push", (event) => {
  let title = "MonitoLove";
  let body = "";
  let url = "/";
  let tag = "monitolove";
  try {
    const data = event.data ? event.data.json() : null;
    if (data && typeof data.title === "string" && data.title.trim()) title = data.title.trim().slice(0, 80);
    if (data && typeof data.body === "string") body = data.body.trim().slice(0, 180);
    if (data && typeof data.url === "string") url = safePath(data.url);
    if (data && typeof data.tag === "string" && data.tag.trim()) tag = data.tag.trim().slice(0, 40);
  } catch {
    body = "";
  }
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192x192.png",
      badge: "/icons/icon-192x192.png",
      tag,
      renotify: false,
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(safePath(event.notification.data && event.notification.data.url), self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windowClients) => {
      for (const client of windowClients) {
        if (!client.url.startsWith(self.location.origin)) continue;
        if ("focus" in client) await client.focus();
        if ("navigate" in client && typeof client.navigate === "function") await client.navigate(target);
        return;
      }
      await self.clients.openWindow(target);
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== "GET") return;
  if (!url.pathname.startsWith("/icons/")) return;
  event.respondWith(
    caches.open("monitolove-icons").then(async (cache) => {
      try {
        const response = await fetch(event.request);
        if (response.ok) await cache.put(event.request, response.clone());
        return response;
      } catch {
        const cached = await cache.match(event.request);
        return cached || Response.error();
      }
    }),
  );
});
