// Network metadata and the running offline package must agree before navigation.
export type Release = { version: string; id: string };
export function parseRelease(x: unknown): Release {
  const r = x as Release | undefined;
  if (
    !r ||
    typeof r.version !== "string" ||
    !/^\d{1,5}\.\d{1,5}(\.\d{1,5})?$/.test(r.version) ||
    typeof r.id !== "string" ||
    !/^[a-f0-9]{20}$/.test(r.id)
  )
    throw new Error("版本信息无效，请稍后再试。");
  return { version: r.version, id: r.id };
}
export function compareVersion(a: string, b: string) {
  const aa = a.split(".").map(Number),
    bb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (aa[i] ?? 0) - (bb[i] ?? 0);
    if (diff) return diff;
  }
  return 0;
}
function guard(signal: AbortSignal) {
  if (signal.aborted) throw new Error("检查已停止。");
}
function deadline<T>(job: Promise<T>, signal: AbortSignal): Promise<T> {
  guard(signal);
  return new Promise((resolve, reject) => {
    const abort = () => reject(new Error("操作超时，请检查网络后重试。"));
    signal.addEventListener("abort", abort, { once: true });
    job
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
}
async function published(signal: AbortSignal) {
  try {
    const response = await fetch("./release.json?check=" + Date.now(), {
      cache: "no-store",
      signal,
    });
    if (!response.ok) throw new Error();
    return parseRelease(await response.json());
  } catch {
    throw new Error("无法获取版本信息，请联网后重试。");
  }
}
// Wait for control of this particular tab, including when an automatic install
// has already finished and controllerchange will not fire again.
async function ready(id: string) {
  const worker = navigator.serviceWorker.controller;
  if (!worker || worker.state !== "activated") return false;
  return new Promise<boolean>((resolve) => {
    const pipe = new MessageChannel();
    function finish(ok: boolean) {
      clearTimeout(timer);
      pipe.port1.close();
      resolve(ok);
    }
    const timer = setTimeout(() => finish(false), 450);
    pipe.port1.onmessage = (e) =>
      finish(e.data === id && navigator.serviceWorker.controller === worker);
    try {
      worker.postMessage("wending-release", [pipe.port2]);
    } catch {
      finish(false);
    }
  });
}
async function install(r: Release, signal: AbortSignal) {
  if (!("serviceWorker" in navigator)) {
    const page = await fetch("./index.html?build=" + r.id, {
      cache: "reload",
      signal,
    });
    if (
      !page.ok ||
      !(await page.text()).includes(
        'name="wending-build" content="' + r.id + '"',
      )
    )
      throw new Error();
    return;
  }
  if (await ready(r.id)) return;
  guard(signal);
  const reg = await navigator.serviceWorker.register("./sw.js", {
    updateViaCache: "none",
  });
  guard(signal);
  if (!reg.installing && !reg.waiting && !(await ready(r.id)))
    await reg.update();
  for (let i = 0; i < 100; i++) {
    guard(signal);
    if (await ready(r.id)) return;
    if (
      i >= 6 &&
      !reg.installing &&
      !reg.waiting &&
      reg.active?.state === "activated"
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 230));
  }
  throw new Error();
}
export async function checkUpdate(
  current: Release | null,
  show: (text: string) => void,
  snapshot: () => Promise<void>,
  signal: AbortSignal,
) {
  show("正在检查更新…");
  const next = await deadline(published(signal), signal);
  guard(signal);
  if (current && compareVersion(next.version, current.version) < 0)
    throw new Error("服务器版本较早，已保留当前版本。");
  if (current && current.id === next.id) {
    show("已是最新版本 V" + next.version + "。");
    return;
  }
  if (current) {
    show("发现 V" + next.version + "，正在备份进度…");
    await deadline(snapshot(), signal);
    guard(signal);
  }
  show("正在下载并校验 V" + next.version + "…");
  try {
    await deadline(install(next, signal), signal);
  } catch {
    throw new Error("新版尚未准备好，请稍后重试。");
  }
  guard(signal);
  return next;
}
export async function upgrade(
  current: Release | null,
  show: (text: string) => void,
  snapshot: () => Promise<void>,
  controller: AbortController,
  verify?: () => Promise<void>,
) {
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const next = await checkUpdate(current, show, snapshot, controller.signal);
    if (!next || controller.signal.aborted) return;
    if (verify) await deadline(verify(), controller.signal);
    if (controller.signal.aborted) return;
    show("更新就绪，正在打开 V" + next.version + "…");
    const url = new URL(
      "serviceWorker" in navigator ? "./" : "./index.html",
      location.href,
    );
    url.searchParams.set("build", next.id);
    location.replace(url.href);
  } catch (error) {
    show(
      (error instanceof Error ? error.message : "更新失败，请重试。") +
        (current ? " 仍可继续游戏。" : ""),
    );
  } finally {
    clearTimeout(timeout);
  }
}
