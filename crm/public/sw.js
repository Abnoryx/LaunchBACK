// launchback service worker: only receives screenshots shared from other apps (Android share sheet).
// Nothing else is cached or intercepted.
const INBOX = "share-inbox";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.origin !== self.location.origin || url.pathname !== "/share-target") return;
  event.respondWith((async () => {
    const form = await event.request.formData();
    const cache = await caches.open(INBOX);
    const file = form.get("image");
    if (file && typeof file !== "string" && file.size) await cache.put("/share-inbox/image", new Response(file, { headers: { "content-type": file.type || "image/png" } }));
    else await cache.delete("/share-inbox/image");
    const text = [form.get("title"), form.get("text"), form.get("url")].filter((v) => typeof v === "string" && v).join("\n");
    await cache.put("/share-inbox/text", new Response(text, { headers: { "content-type": "text/plain" } }));
    return Response.redirect("/share?shared=1", 303);
  })());
});
