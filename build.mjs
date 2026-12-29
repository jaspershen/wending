import { build } from "esbuild";
import { readFileSync as read, writeFileSync as write } from "node:fs";
import { createHash } from "node:crypto";
import QRCode from "qrcode";
const gameURL = "https://www.jaspershenlab.com/wending/";
const matrix = QRCode.create(gameURL, { errorCorrectionLevel: "M" }).modules;
const qrRows = Array.from({ length: matrix.size }, (_, i) =>
  matrix.data.slice(i * matrix.size, (i + 1) * matrix.size).join(""),
);
const names = ["map", "zhao", "capital", "town", "relief"];
const js = (
  await build({
    entryPoints: ["src/app.tsx"],
    jsx: "automatic",
    minify: true,
    write: false,
    bundle: true,
    target: "safari16",
    define: {
      GAME_URL: JSON.stringify(gameURL),
      LINK_QR: JSON.stringify(qrRows),
      "process.env.NODE_ENV": '"production"',
    },
  })
).outputFiles[0].text;
const css = read("src/style.css", "utf8");
function html(inline) {
  const img = Object.fromEntries(
    names.map((n) => [
      n,
      inline
        ? "data:image/webp;base64," +
          read("play/" + n + ".webp").toString("base64")
        : n + ".webp",
    ]),
  );
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="script-src 'self' 'unsafe-inline'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>问鼎 · 五代十国｜陈桥风云 V0.69.1</title><meta name="theme-color" content="#162c2b">${inline ? "" : '<link rel="manifest" href="manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="陈桥风云"><link rel="apple-touch-icon" href="icon.png"><link rel="icon" href="icon.png">'}<style>${css}</style><body><div id="root"></div><script>const assets=${JSON.stringify(img)};\n${js.replaceAll("</script", "<\\/script")}</script></body></html>`;
}
write("play/index.html", html(false));
write("陈桥风云.html", html(true));
const files = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icon.png",
  ...names.map((n) => n + ".webp"),
];
const version = createHash("sha256")
  .update(
    files
      .slice(1)
      .map((x) => read("play/" + x).toString("base64"))
      .join(),
  )
  .digest("hex")
  .slice(0, 12);
write(
  "play/sw.js",
  `const prefix='wending-959-'+self.registration.scope,version=prefix+'${version}'
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(${JSON.stringify(files)})).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(version).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))})`,
);
