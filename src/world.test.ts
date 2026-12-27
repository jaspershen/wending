import { beginYear } from "./accounts.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  check,
  declareWar,
  finish,
  zhouCampaign,
  start,
  totalArmy,
  valid,
  settleWar,
  type Game,
} from "./game.ts";
import { worldTurn, relation, includesRealm, type War } from "./world.ts";
import { decode, migrate } from "./migration.ts";
import { mobilize } from "./invasions.ts";
import { ongoing, whitePeace } from "./war.ts";
import { detained } from "./command.ts";

function setup(seed = 959) {
  const s = zhouCampaign(1, seed);
  s.nextRaid = 1000;
  s.story = 3;
  s.grain = 300000;
  return s;
}
function reload(s: Game) {
  assert.ok(valid(s));
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
const conflict = (a: number, b: number): War => ({
  kind: "交战",
  a,
  b,
  since: 0,
  wonA: 0,
  wonB: 0,
  lostA: 0,
  lostB: 0,
});
const troops = (s: Game, id: number) =>
  s.cities.reduce((n, c) => n + (c.owner === id ? c.guards : 0), 0);
test("我军不出兵，列国在月初宣战、结盟、守城、攻取和停战，原日读档结果相同", () => {
  const s = setup(),
    home = s.cities.map((c) => c.owner === s.side),
    army = totalArmy(s);
  advance(s, 29);
  assert.equal(s.world.news.length, 0);
  advance(s, 1);
  const g = reload(s);
  assert.equal(relation(s, 4, 10)?.kind, "交战");
  assert.equal(relation(s, 6, 10)?.kind, "结盟");
  advance(s, 90);
  advance(g, 90);
  assert.deepEqual(s, g);
  assert.equal(s.day, 120);
  for (const k of ["宣战", "结盟", "攻克", "议和", "守住"])
    assert.ok(
      s.world.news.some((e) => e.kind === k),
      k,
    );
  assert.equal(relation(s, 4, 10)?.kind, "停战");
  assert.equal(totalArmy(s), army);
  assert.deepEqual(
    s.cities.map((c) => c.owner === s.side),
    home,
  );
  assert.equal(s.conflicts.length, 0);
  assert.ok(!s.wars.some(Boolean));
  reload(s);
});
test("盟国实际出援承担损失，各方兵力守恒，停战、过期盟约不会支援", () => {
  const s = setup();
  advance(s, 30);
  const before = troops(s, 6);
  const cases = [structuredClone(s), structuredClone(s), structuredClone(s)];
  cases[1].world.relations.push({
    a: 4,
    b: 6,
    kind: "停战",
    since: 0,
    until: 90,
  });
  cases[2].world.relations = cases[2].world.relations.filter(
    (p) => p.kind !== "结盟",
  );
  cases[2].world.relations.push({
    a: 6,
    b: 10,
    kind: "结盟",
    since: 0,
    until: 180,
  });
  for (const [k, g] of cases.entries()) {
    const w = relation(g, 4, 10) as War;
    const a = troops(g, 4),
      b = troops(g, 10);
    g.day = k === 2 ? 180 : 60;
    beginYear(g); // This test skips the daily loop, including New Year.
    w.since = g.day - 30;
    worldTurn(g);
    assert.equal(w.lostA, a - troops(g, 4));
    assert.equal(w.lostB, b - troops(g, 10));
    assert.equal(troops(g, 6) < before, k === 0);
    assert.equal(
      g.world.news.some((e) => e.detail.includes("驰援")),
      k === 0,
    );
    reload(g);
  }
});
function lastTown() {
  const s = setup();
  s.day = 29;
  for (const [i, c] of s.cities.entries()) {
    if (c.owner === 6 && i !== 12) c.owner = 10;
    if (c.owner === 10) c.guards = 8300;
  }
  s.cities[12].guards = 130;
  s.world.relations.push(conflict(10, 6), {
    kind: "结盟",
    a: 6,
    b: 1,
    since: 0,
    until: 180,
  });
  return s;
}
test("第三国吞并我方交战国，归还在押将领，不冒领城池、军功、俘虏或战利品", () => {
  for (const peace of [true, false]) {
    const s = lastTown();
    assert.equal(declareWar(s, 6), "");
    const w = ongoing(s, 6)!;
    w.defeats = 1;
    w.captives.push({
      id: 1,
      city: 12,
      day: 29,
      method: "",
      offerDay: 39,
      retry: 0,
      paid: 0,
      swap: -1,
    });
    if (peace)
      assert.equal(settleWar(s, 6, { ...whitePeace(), cash: -4500 }), "");
    reload(s);
    advance(s, 1);
    assert.equal(s.cities[12].owner, 10);
    assert.ok(!s.world.relations.some((p) => includesRealm(p, 6)));
    assert.ok(
      s.world.news.some(
        (e) => e.kind === "吞并" && e.a === 10 && e.b === 6 && e.city === 12,
      ),
    );
    assert.ok(!s.wars[6]);
    assert.equal(w.result, peace ? "议和" : "他国吞并");
    assert.equal(w.captives[0].method, "获救");
    assert.deepEqual(
      [s.wins, w.prisoners, w.generals.length, w.gained.length, w.loot],
      [0, 0, 0, 0, 0],
    );
    assert.ok(!s.officers.some((_, i) => detained(s, i)));
    reload(s);
  }
});
test("我军正在攻取的最后一城不被抢占，亲自攻灭清除盟约与战事", () => {
  const s = lastTown();
  assert.equal(start(s, 12, 1, 8500, 3), "");
  const f = s.fronts[0];
  f.arrival += 5;
  for (const r of f.routes) r.arrival += 5;
  advance(s, 1);
  assert.equal(s.cities[12].owner, 6);
  assert.equal(s.fronts[0], f);
  finish(s, "大捷", f);
  assert.equal(s.cities[12].owner, s.side);
  assert.ok(!s.world.relations.some((p) => includesRealm(p, 6)));
  assert.equal(s.conflicts[0].result, "攻灭");
  assert.ok(!s.world.news.some((e) => e.kind === "吞并"));
  reload(s);
});
test("多路进攻优先盟友，交战双方不能联手来袭", () => {
  const s = setup();
  s.world.relations = [{ kind: "结盟", a: 1, b: 3, since: 0, until: 180 }];
  assert.deepEqual(
    mobilize(s, 93, 5000).map((r) => r.owner),
    [3, 1],
  );
  const g = setup();
  g.world.relations = [conflict(3, 4)];
  const parties = mobilize(g, 93, 5000).map((r) => r.owner);
  assert.equal(parties[0], 3);
  assert.ok(!parties.includes(4));
});
test("盟约防止互攻，休战期内不复战，邻国失去接壤时自动议和", () => {
  const s = setup();
  s.world.relations = [
    { a: 2, b: 1, kind: "结盟", since: 0, until: 180 },
    conflict(4, 5),
  ];
  advance(s, 30);
  assert.equal(relation(s, 4, 5)?.kind, "停战");
  advance(s, 60);
  assert.equal(relation(s, 4, 5)?.kind, "停战");
  assert.equal(relation(s, 2, 1)?.kind, "结盟");
  assert.ok(
    !s.world.news.some(
      (e) => e.kind === "宣战" && includesRealm(e, 1) && includesRealm(e, 2),
    ),
  );
  reload(s);
});
test("迁移不追算历史，拒绝重复、交叉、伪造、过期的外交记录", () => {
  const s = setup();
  advance(s, 60);
  const { world, ...legacy } = s;
  const g = migrate({ ...legacy, version: 27 });
  assert.deepEqual(g.cities, s.cities);
  assert.equal(g.world.relations.length, 0);
  for (const mutate of [
    (x: Game) => x.world.relations.push(conflict(6, 10)),
    (x: Game) => x.world.relations.push(conflict(x.side, 3)),
    (x: Game) => x.world.relations.push(conflict(7, 2)),
    (x: Game) =>
      x.world.relations.push({
        a: 6,
        b: 1,
        kind: "结盟",
        since: 0,
        until: 180,
      }),
    (x: Game) => (x.world.news[0].city = 400),
    (x: Game) => (x.world.news[0].day = 100),
    (x: Game) => (x.world.seed = -1),
    (x: Game) => ((x.world.relations[0] as War).lostB = -1),
  ]) {
    const copy = structuredClone(s);
    mutate(copy);
    assert.ok(!valid(copy));
    assert.throws(() => migrate(copy));
  }
});
test("十年推演中多国消长，保留吞并纪事，战场不侵入我方领土", () => {
  const s = setup();
  const initial = s.cities.map((c) => c.owner === s.side);
  for (let day = 30; day <= 3600; day += 30) {
    s.day = day;
    worldTurn(s);
    check(s);
    assert.ok(valid(s));
    assert.ok(s.cities.every((c) => c.guards >= 0));
    assert.deepEqual(
      s.cities.map((c) => c.owner === s.side),
      initial,
    );
  }
  assert.ok(s.world.news.some((e) => e.kind === "吞并"));
  assert.ok(s.world.news.length <= 100);
  reload(s);
});
