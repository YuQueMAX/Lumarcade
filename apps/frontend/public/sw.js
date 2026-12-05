/* Lumarcade service worker (1.6.0.42).
 *
 * Two jobs, both deliberately small:
 *
 *  - Make the app installable and work from the home screen. A browser wants a
 *    service worker with a fetch handler for that. This one never caches the
 *    app itself: every request goes to the network, so a new build shows up on
 *    the next load instead of being pinned by a stale cache.
 *
 *  - Receive what the phone shares into it ("Share → Lumarcade"). The share
 *    sheet can only POST, so the worker keeps the posted files in a cache and
 *    answers with a redirect to the upload page, which reads them back.
 */

const SHARE_CACHE = "share-target-v1";
const SHARE_REQUEST = "/share-target/files";

self.addEventListener("install", () => {
  // Nothing to preload: the app is never served from a cache.
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method === "POST" && new URL(request.url).pathname === "/share-target") {
    event.respondWith(receiveShare(request));
    return;
  }
  // Everything else: the network, exactly as without a service worker.
});

async function receiveShare(request) {
  try {
    const form = await request.formData();
    const files = form.getAll("files").filter(entry => typeof entry !== "string" && entry.size > 0);
    const cache = await caches.open(SHARE_CACHE);
    await cache.delete(SHARE_REQUEST);
    if (files.length > 0) {
      await cache.put(
        SHARE_REQUEST,
        new Response(JSON.stringify({ count: files.length }), { headers: { "Content-Type": "application/json" } })
      );
      // A multipart response body is not addressable by name per file, so the
      // files travel as one blob each under their own cache key.
      for (const [index, file] of files.entries()) {
        await cache.put(
          `${SHARE_REQUEST}/${index}`,
          new Response(file, { headers: { "Content-Type": file.type || "application/octet-stream" } })
        );
      }
    }
    return Response.redirect("/share-target", 303);
  } catch {
    return Response.redirect("/share-target?error=1", 303);
  }
}
