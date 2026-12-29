import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { alignRoster, decode, migrate, SaveError } from "./migration.ts";
import {
  advance,
  zhouCampaign,
  relocate,
  choose,
  closeBattle,
  tick,
  valid,
  SAVE_VERSION,
} from "./game.ts";
import { latest, read, save } from "./store.ts";

const dir = new URL("./fixtures/", import.meta.url);
const fixture = (name: string) =>
  readFileSync(new URL(name + ".json", dir), "utf8");
test("每个已发布的存档格式都保留可重读的样本", () => {
  const versions = new Set<number>();
  for (const file of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const json = readFileSync(new URL(file, dir), "utf8");
    versions.add(JSON.parse(json).version);
    const result = decode(json);
    assert.equal(result.version, SAVE_VERSION);
    assert.ok(valid(result));
    assert.deepEqual(decode(JSON.stringify(result)), result);
  }
  for (let v = 1; v <= SAVE_VERSION; v++)
    assert.ok(versions.has(v), "缺少存档样本 v" + v);
});
for (const name of ["siege", "event", "campaign"]) {
  test("V0.1 除称帝后清零猜忌外保留旧字段 · " + name, () => {
    const raw = JSON.parse(fixture("v1-" + name));
    const copy = structuredClone(raw);
    const s = migrate(raw);
    assert.deepEqual(raw, copy);
    const withoutId = ({
      id,
      imperial,
      royal,
      guests,
      honors,
      wealth,
      works,
      rate,
      taxOrder,
      lastTax,
      ...other
    }: any) => other;
    const {
      survey,
      rivals,
      calendar,
      arsenal,
      league,
      schisms,
      foreign,
      annals,
      authority,
      startDay,
      world,
      civil,
      counsel,
      economy,
      intel,
      house,
      chronicle,
      embassy,
      desk,
      fiscal,
      recovery,
      revenue,
      rescues,
      politics,
      patents,
      careers,
      arms,
      theaters,
      conflicts,
      difficulty,
      invasions,
      defenses,
      taxDay,
      reforms,
      taxGain,
      taxTotal,
      scaled,
      eliteUsed,
      zones,
      regional,
      legions,
      nextLegion,
      guardLimit,
      autoGuard,
      arrears,
      moves,
      fronts,
      hq,
      wars,
      reports,
      unread,
      extended,
      ...legacy
    } = s;
    const { deputy, rival, ...priorBattle } = s.battle ?? { deputy: -1 };
    assert.deepEqual(
      {
        ...legacy,
        battle: s.battle ? priorBattle : null,
        version: 1,
        truce: s.truce.slice(0, 7),
        raidOwner: undefined,
        cities: s.cities.slice(0, 15).map(withoutId),
        officers: s.officers.slice(0, raw.officers.length).map(withoutId),
      },
      {
        ...raw,
        fear: raw.side ? 0 : raw.fear,
        points: raw.points + 96,
        raidOwner: undefined,
      },
    );
    if (name === "siege") {
      assert.equal(s.officers[s.battle!.leader].name, "石守信");
      assert.equal(s.cities[s.battle!.target].name, "辽州");
      s.battle!.mode = 2;
      for (let n = 0; n < 110 && !s.battle!.outcome; n++) tick(s);
      assert.equal(s.battle!.outcome, "大捷");
      closeBattle(s);
      assert.equal(s.wins, 1);
    } else if (name === "event") {
      assert.equal(s.event, "边关急报");
      choose(s, 0);
      assert.equal(s.battle?.target, s.ambush);
    } else {
      assert.equal(s.path, "黄袍加身");
      advance(s, 1);
      assert.equal(s.day, 181);
    }
    assert.ok(valid(s));
  });
}
test("重排名单后，作战与急报仍指向原城池和主将", () => {
  const expected = decode(fixture("v1-siege"));
  expected.ambush = 6;
  const moved = structuredClone(expected);
  moved.cities.reverse();
  moved.officers.reverse();
  moved.hq = moved.cities.length - 1 - expected.hq;
  moved.ambush = moved.cities.length - 7;
  moved.battle!.target = moved.cities.length - 5;
  moved.battle!.leader = moved.officers.length - 2;
  assert.deepEqual(migrate(moved), expected);
});
test("新增名单成员使用初始值，原有成员保持历史状态", () => {
  const old = [{ id: "a", name: "甲", skill: 82 }];
  const aligned = alignRoster(
    old,
    [
      { id: "b", name: "乙", skill: 75 },
      { id: "a", name: "甲", skill: 50 },
    ],
    ["a"],
  );
  assert.equal(aligned.index(0), 1);
  assert.deepEqual(aligned.rows, [{ id: "b", name: "乙", skill: 75 }, ...old]);
});
test("拒绝损坏、截断、重复 ID、越界引用及未来格式", () => {
  const s = decode(fixture("v1-siege"));
  assert.throws(() => decode("{"), SaveError);
  for (const value of [
    { ...s, version: SAVE_VERSION + 1 },
    { ...s, version: 0 },
    { ...s, day: undefined },
    { ...s, battle: { ...s.battle, target: s.cities.length } },
    { ...s, cities: s.cities.slice(1) },
    { ...s, officers: [...s.officers, s.officers[0]] },
    { ...s, ambush: -2 },
    { ...s, cities: s.cities.slice(0, -1) },
    { ...s, officers: [null] },
  ]) {
    assert.throws(() => migrate(value), SaveError);
  }
});
test("备用存储升级、进度推进和重复启动都不覆盖旧档", async () => {
  const legacy = fixture("v1-campaign");
  const mem = new Map([
    ["wd959-auto", legacy],
    ["wd959-manual", fixture("v1-event")],
  ]);
  let full = false;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw new Error("quota");
        mem.set(k, v);
      },
    },
  });
  try {
    full = true;
    await assert.rejects(read(), /quota/);
    assert.equal(mem.get("wd959-auto"), legacy);
    full = false;
    const first = (await read())!;
    assert.ok(first.upgraded);
    advance(first.game, 1);
    await save(first.game);
    const again = (await read())!;
    assert.ok(!again.upgraded);
    assert.equal(again.game.day, 181);
    assert.equal((await read("manual"))!.game.day, 43);
    assert.equal((await latest("auto", 1))!.json, legacy);
    mem.set("wd959-auto:v" + SAVE_VERSION, "broken");
    await assert.rejects(read(), SaveError);
    assert.equal(mem.get("wd959-auto:v" + SAVE_VERSION), "broken");
    assert.equal(mem.get("wd959-auto"), legacy);
  } finally {
    Reflect.deleteProperty(globalThis, "localStorage");
  }
});
test("旧边报沿用原来的来敌，原州归属保留，新增州按路线归属", () => {
  const s = decode(fixture("v1-event"));
  assert.equal(s.cities[s.ambush].owner, 0);
  assert.equal(s.raidOwner, 1);
  choose(s, 2);
  assert.equal(s.cities[s.ambush].owner, 1);
  const g = decode(fixture("v1-campaign"));
  assert.equal(g.cities.find((c) => c.id === "扬州")?.owner, 7);
  assert.equal(g.ending, "");
  const v2 = JSON.parse(fixture("v2-siege"));
  assert.throws(
    () => migrate({ ...v2, battle: { ...v2.battle, target: 55 } }),
    SaveError,
  );
  assert.throws(
    () => migrate({ ...v2, cities: v2.cities.slice(1) }),
    SaveError,
  );
});
test("每旬可下达一百道政令，第 101 道被拒绝，读档不刷新额度", () => {
  let s = zhouCampaign();
  assert.equal(s.points, 100);
  for (let i = 1; i <= 100; i++) {
    assert.equal(relocate(s, i % 2), "");
    assert.equal(s.points, 100 - i);
    if (i === 5 || i === 100) s = decode(JSON.stringify(s));
  }
  assert.match(relocate(s, 1), /政令已用尽/);
  assert.equal(s.hq, 0);
  advance(s, 9);
  assert.equal(s.points, 0);
  advance(s, 1);
  assert.equal(s.points, 100);
  assert.ok(!valid({ ...s, points: 101 }));
});
test("旧档按本旬已用政令折算，保留救援进度，不重复增加额度", () => {
  const raw = JSON.parse(fixture("v23-relief"));
  for (let points = 0; points <= 4; points++) {
    const upgraded = migrate({ ...raw, points });
    assert.equal(upgraded.points, 96 + points);
    assert.deepEqual(upgraded.battle, raw.battle);
    assert.deepEqual(decode(JSON.stringify(upgraded)), upgraded);
  }
  for (const points of [-1, 0.5, 5, "4", null])
    assert.throws(() => migrate({ ...raw, points }), SaveError);
});
