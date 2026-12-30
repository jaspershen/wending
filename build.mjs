import { build } from "esbuild";
import { readFileSync as read, writeFileSync as write } from "node:fs";
import { createHash } from "node:crypto";
import QRCode from "qrcode";
const gameVersion = "1.01";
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
      GAME_VERSION: JSON.stringify(gameVersion),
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
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="script-src 'self' 'unsafe-inline'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>问鼎 · 五代十国｜陈桥风云 V${gameVersion}</title><meta name="wending-build" content="${release.id}"><meta name="theme-color" content="#162c2b">${inline ? "" : '<link rel="manifest" href="manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="陈桥风云"><link rel="apple-touch-icon" href="icon.png"><link rel="icon" href="icon.png">'}<style>${css}</style><body><div id="root"></div><script>const assets=${JSON.stringify(img)};\n${js.replaceAll("</script", "<\\/script")}</script></body></html>`;
}
const worker = read("src/worker.js", "utf8");
const files = [
  "manifest.webmanifest",
  "icon.png",
  ...names.map((n) => n + ".webp"),
];
const hash = (data) => createHash("sha256").update(data).digest("hex");
const integrity = Object.fromEntries(
  files.map((file) => [file, hash(read("play/" + file))]),
);
const release = { version: gameVersion, id: "" };
release.id = hash(JSON.stringify([html(false), integrity, worker])).slice(
  0,
  20,
);
const page = html(false);
write("play/index.html", page);
write("陈桥风云.html", html(true));
integrity["index.html"] = hash(page);
write("play/release.json", JSON.stringify(release) + "\n");
write(
  "play/sw.js",
  "const release=" +
    JSON.stringify(release) +
    ", integrity=" +
    JSON.stringify(integrity) +
    ";\n" +
    worker,
);
const entry = await build({
  entryPoints: ["src/update-entry.ts"],
  minify: true,
  write: false,
  bundle: true,
  target: "safari16",
});
write(
  "play/update.html",
  `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="script-src 'self' 'unsafe-inline'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'">
<title>问鼎 · 检查更新</title>
<style>body{margin:0;background:#153431;color:#543d23;display:grid;min-height:100svh;place-items:center;font:16px/1.6 system-ui}main{margin:20px;padding:20px;background:#fff3d7;max-width:22em;border:3px double #bf9964;border-radius:8px}h1{font: bold 23px serif;color:#873a20}a,button{display:inline-block;background:#22564e;color:#fff3d7;font:inherit;text-decoration:none;border:none;border-radius:4px;padding:9px 14px;margin-right:10px}button:disabled{opacity:.55}small{display:block;margin-bottom:18px}</style>
<main><h1>问鼎 · 检查更新</h1><p role="status">正在检查更新…</p><small>只更新游戏程序，保留此浏览器中的本地存档。请在平时玩游戏的浏览器中打开。</small>
<button>重试</button><a href="./">进入游戏</a></main>
<script>${entry.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></html>\n`,
);
