import { decode, SaveError } from "./migration.ts";
import { valid, SAVE_VERSION, type Game } from "./game.ts";
let connection: Promise<IDBDatabase> | null = null;
function connect() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const req = indexedDB.open("wending-959", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("records");
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error("blocked"));
      req.onsuccess = () => resolve(req.result);
    });
  return connection;
}
export type Slot = "auto" | "manual" | "checkpoint" | "update";
function keyFor(slot: Slot, version: number) {
  return version === 1 ? slot : slot + ":v" + version;
}
async function raw(key: string): Promise<string | null> {
  let fallback: string | null = null;
  try {
    fallback = localStorage.getItem("wd959-" + key);
  } catch (e) {
    if (typeof indexedDB === "undefined") throw e;
  }
  if (fallback !== null || typeof indexedDB === "undefined") return fallback;
  const db = await connect();
  return new Promise((resolve, reject) => {
    const req = db.transaction("records").objectStore("records").get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

// Old versions retain their own immutable slots. A tab still running the
// previous build cannot overwrite a newer campaign when it saves.
export async function latest(slot: Slot, from = SAVE_VERSION) {
  // The separate update slot was introduced with save format 72.
  const first = slot === "update" ? 72 : 1;
  for (let v = from; v >= first; v--) {
    const json = await raw(keyFor(slot, v));
    if (json !== null) return { json, version: v };
  }
  return null;
}
// A reload can interrupt the queue before IndexedDB even starts writing the
// latest auto slot. Only mirror an in-flight save when leaving the page.
let leaving: { key: string; json: string } | null = null;
if (typeof window !== "undefined") {
  const flush = () => {
    if (leaving)
      try {
        localStorage.setItem("wd959-" + leaving.key, leaving.json);
      } catch {}
  };
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flush();
  });
}
async function write(key: string, json: string) {
  const fallback = "wd959-" + key;
  try {
    const db = await connect();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("records", "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.objectStore("records").put(json, key);
    });
  } catch {
    if (leaving?.key !== key || leaving.json === json)
      localStorage.setItem(fallback, json);
    return;
  }
  try {
    if (leaving?.key !== key || leaving.json === json)
      localStorage.removeItem(fallback);
  } catch {}
}

let pending = Promise.resolve();
export async function save(s: Game, slot: Slot = "auto") {
  if (!valid(s)) throw new SaveError("状态异常，未写入存档");
  return enqueue(JSON.stringify(s), slot);
}
// Checkpoints and automatic saves capture the same immutable turn.
export async function persistTurn(s: Game) {
  if (!valid(s)) throw new SaveError("状态异常，未写入存档");
  const json = JSON.stringify(s);
  const jobs = [];
  if (!s.ending && !s.event && !s.battle && !s.defenses.length)
    jobs.push(enqueue(json, "checkpoint"));
  jobs.push(enqueue(json, "auto"));
  await Promise.all(jobs);
}
function enqueue(json: string, slot: Slot) {
  const entry = { key: keyFor(slot, SAVE_VERSION), json };
  if (slot === "auto") leaving = entry;
  const task = pending
    .then(() => write(entry.key, json))
    .finally(() => {
      if (leaving === entry) leaving = null;
    });
  pending = task.catch(() => {});
  return task;
}
export async function read(slot: Slot = "auto") {
  await pending;
  const data = await latest(slot);
  if (!data) return null;
  const game = decode(data.json);
  const upgraded = data.version < SAVE_VERSION;
  if (upgraded) await save(game, slot);
  return { game, upgraded };
}

// The app queues each turn before the menu becomes interactive. Verify that
// the current tab still owns that turn before making a separate restart copy.
export async function verifyUpdate(s: Game) {
  await pending;
  const json = JSON.stringify(s);
  if (
    (await raw(keyFor("auto", SAVE_VERSION))) !== json ||
    (await raw(keyFor("update", SAVE_VERSION))) !== json
  )
    throw new SaveError("进度发生变化，请核对当前存档后重试。");
}
export async function backupForUpdate(s: Game) {
  try {
    if (!valid(s)) throw new Error();
    const json = JSON.stringify(s);
    const auto = keyFor("auto", SAVE_VERSION);
    await pending;
    if ((await raw(auto)) !== json) throw new Error();
    await enqueue(json, "update");
    await verifyUpdate(s);
  } catch {
    throw new SaveError(
      "进度未能核实，请先导出存档，检查存储空间或其他游戏窗口。",
    );
  }
}
