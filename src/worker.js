// The build supplies release and integrity. A failed install never evicts the
// working shell. The directory and index.html use one verified response.
const prefix = "wending-959-" + self.registration.scope;
const version = prefix + release.id;
const base = self.registration.scope;
async function installShell() {
  const verified = await Promise.all(
    Object.entries(integrity).map(async ([file, expected]) => {
      const url = new URL(file, base);
      const response = await fetch(url.href + "?build=" + release.id, {
        cache: "no-store",
        redirect: "error",
      });
      if (!response.ok) throw new Error("Missing " + file);
      const bytes = await response.clone().arrayBuffer();
      const digest = new Uint8Array(
        await crypto.subtle.digest("SHA-256", bytes),
      );
      const actual = Array.from(digest, (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      if (actual !== expected) throw new Error("Incomplete release " + file);
      return [url.href, response];
    }),
  );
  const cache = await caches.open(version);
  await Promise.all(
    verified.map(([url, response]) => cache.put(url, response)),
  );
  await self.skipWaiting();
}
self.addEventListener("install", (event) => event.waitUntil(installShell()));
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(prefix) && k !== version)
          .map((k) => caches.delete(k)),
      );
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data === "wending-release") event.ports[0]?.postMessage(release.id);
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(base)) return;
  const path =
    new URL(req.url).pathname.slice(new URL(base).pathname.length) ||
    "index.html";
  if (!Object.hasOwn(integrity, path)) return;
  event.respondWith(
    caches
      .open(version)
      .then((c) => c.match(new URL(path, base).href))
      .then((r) => r || fetch(req)),
  );
});
