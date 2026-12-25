import { valid, type Game } from "./game.ts";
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
export async function save(s: Game, key = "auto") {
  const json = JSON.stringify(s);
  try {
    const db = await connect();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("records", "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.objectStore("records").put(json, key);
    });
  } catch {
    localStorage.setItem("wd959-" + key, json);
    return;
  }
  try {
    localStorage.removeItem("wd959-" + key);
  } catch {}
}
export async function read(key = "auto"): Promise<Game | null> {
  let json;
  try {
    json = localStorage.getItem("wd959-" + key);
  } catch {}
  if (!json) {
    const db = await connect();
    json = await new Promise<string>((resolve, reject) => {
      const r = db.transaction("records").objectStore("records").get(key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  if (!json) return null;
  const s = JSON.parse(json);
  if (!valid(s)) throw new Error("invalid");
  return s;
}
