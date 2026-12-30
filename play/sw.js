const release={"version":"1.01","id":"4ab442845102004f9ac4"}, integrity={"manifest.webmanifest":"b0a4f01750e6ead560c1b9e7de83115968a7edb065cb458d14ba80d047261b6f","icon.png":"d60c3a9724e96347b1308578248bb84c0558fe805eb536c612b57b18f5ae615a","map.webp":"407f8db51e42dd5116a76ebc0186b662986ea7cd635934a42ce5224e3484c497","zhao.webp":"a88aa4573f717a935d0f6fe005d91de613bccf760705421ce122f5bed86fc3d7","capital.webp":"8199a86d239cdef872f76ed1840d48b38c13e4bbba141192dedb71ff6a1397ec","town.webp":"3cb28fd7d86d042da2c69fcfb55c5e760515c98c56cdde7a36d4f39c6e0682b1","relief.webp":"9c9233a1b456ff3075a2608aab57a6799c1e8cc185f7564704addfd99364a1f5","index.html":"232319b33357e24dc100972e215bdf87de1069a3d2aadd63534f8eb40891c384"};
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
