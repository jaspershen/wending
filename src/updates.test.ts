import assert from "node:assert/strict";
import test from "node:test";
import { founding, advance, SAVE_VERSION } from "./game.ts";
import {
  persistTurn,
  read,
  save,
  backupForUpdate,
  verifyUpdate,
  latest,
} from "./store.ts";
import { checkUpdate, compareVersion, parseRelease } from "./updates.ts";

const current = { version: "1.01", id: "a".repeat(20) };
const newer = { version: "1.02", id: "b".repeat(20) };
test("版本号按段比较，缺少构建编号或非法响应不能触发更新", () => {
  assert.ok(compareVersion("1.10", "1.9") > 0);
  assert.ok(compareVersion("1.01", "1.01.1") < 0);
  assert.equal(compareVersion("1.01", "1.1.0"), 0);
  for (const data of [
    null,
    {},
    { version: "1.02" },
    { ...newer, version: "1.x" },
    { ...newer, id: "invalid" },
  ])
    assert.throws(() => parseRelease(data));
});
test("更新前等自动档写入，备份可回读，手动档、检查点与原自动档不受影响", async (t) => {
  const mem = new Map<string, string>();
  let full = false;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (full) throw new Error("quota");
        mem.set(key, value);
      },
    },
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "localStorage");
  });
  const s = founding(1, 959);
  await save(s, "manual");
  const manual = JSON.stringify(s);
  advance(s, 1);
  const turn = persistTurn(s);
  await backupForUpdate(s);
  await turn;
  assert.deepEqual((await read("update"))?.game, s);
  assert.equal((await latest("manual"))?.json, manual);
  for (const slot of ["auto", "checkpoint"] as const)
    assert.equal((await latest(slot))?.json, JSON.stringify(s));
  const prior = [...mem];
  advance(s, 1);
  await assert.rejects(backupForUpdate(s), /进度未能核实/);
  assert.deepEqual([...mem], prior);
  await persistTurn(s);
  await assert.rejects(verifyUpdate(s), /进度发生变化/);
  full = true;
  const previous = [...mem];
  await assert.rejects(backupForUpdate(s), /进度未能核实/);
  assert.deepEqual([...mem], previous);
  assert.ok(mem.has("wd959-update:v" + SAVE_VERSION));
});
test("已是新版、离线、版本倒退时不触碰存档，备份失败不安装", async (t) => {
  const old = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = old;
  });
  let manifest: typeof newer | null = current,
    calls = 0,
    notice = "";
  globalThis.fetch = async (url, options) => {
    assert.match(String(url), /^\.\/release\.json\?check=/);
    assert.equal(options?.cache, "no-store");
    if (!manifest) throw new Error("offline");
    return Response.json(manifest);
  };
  const attempt = () =>
    checkUpdate(
      current,
      (msg) => (notice = msg),
      async () => {
        calls++;
        throw new Error("写入失败");
      },
      new AbortController().signal,
    );
  assert.equal(await attempt(), undefined);
  assert.match(notice, /已是最新版本/);
  manifest = null;
  await assert.rejects(attempt(), /联网/);
  manifest = { ...newer, version: "0.92" };
  await assert.rejects(attempt(), /服务器版本较早/);
  assert.equal(calls, 0);
  manifest = newer;
  await assert.rejects(attempt(), /写入失败/);
  assert.equal(calls, 1);
});
test("有新版时先存档再下载，版本校验不符或退出菜单时不切换", async (t) => {
  const old = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = old;
  });
  const order: string[] = [];
  const controller = new AbortController();
  let id = "wrong";
  globalThis.fetch = async (url) => {
    if (String(url).includes("release.json")) return Response.json(newer);
    order.push("下载");
    return new Response('<meta name="wending-build" content="' + id + '">');
  };
  const attempt = () =>
    checkUpdate(
      current,
      () => {},
      async () => {
        order.push("备份");
      },
      controller.signal,
    );
  await assert.rejects(attempt(), /尚未准备好/);
  assert.deepEqual(order, ["备份", "下载"]);
  id = newer.id;
  assert.deepEqual(await attempt(), newer);
  await assert.rejects(
    checkUpdate(
      current,
      () => {},
      async () => controller.abort(),
      controller.signal,
    ),
    /停止|超时/,
  );
  assert.deepEqual(order, ["备份", "下载", "备份", "下载"]);
});
