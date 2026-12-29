import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  cityTroops,
  valid,
  check,
  rolls,
  reform,
  advance,
  post,
  royalPost,
  travel,
  returnHome,
  totalArmy,
  choose,
  reliefStrength,
  selection,
  musterPlan,
  transfer,
  CENTRAL,
  PERSONAL,
  type Game,
} from "./game.ts";
import { depot } from "./regions.ts";
import { decode } from "./migration.ts";
import { forwardPlan, deployForward, staging, defaults } from "./forward.ts";

const fresh = () => newCampaign(1, 959);
function days(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const before = s.day;
    advance(s, 1, () => 0.999);
    assert.equal(s.day, before + 1);
    assert.ok(valid(s));
  }
}
function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
  assert.equal(totalArmy(s), 280000);
  assert.deepEqual(
    rolls(s).map((r) => r.total),
    [30000, 50000, 200000],
  );
}
test("战前就近部署到非大营的府州，驻守、行军、读档与归营守恒", () => {
  const s = fresh(),
    order = { ...defaults, targets: [312] },
    before = structuredClone(s);
  const p = forwardPlan(s, order);
  assert.deepEqual(before, s);
  assert.equal(p.sites[0].to, 107);
  assert.notEqual(depot(s, 107), 107);
  assert.deepEqual(p.totals, [15000, 25000]);
  assert.equal(deployForward(s, order), "");
  assert.deepEqual(s.wars, before.wars);
  assert.deepEqual(
    s.cities.map((c) => c.guards),
    before.cities.map((c) => c.guards),
  );
  assert.deepEqual([s.personal, s.regular], p.reserve);
  assert.ok(
    s.moves.every((m) => m.arrival === s.day + travel(0, 107) && m.forward),
  );
  verify(s);
  const clone = structuredClone(s);
  assert.ok(deployForward(s, order));
  assert.deepEqual(s, clone);
  days(s, travel(0, 107) - 1);
  assert.deepEqual(cityTroops(s, 107), [0, 0, 0]);
  days(s, 2);
  assert.deepEqual(cityTroops(s, 107), [15000, 25000, 0]);
  assert.equal(selection(s, 0).pool, 50000);
  assert.equal(forwardPlan(s, order).total, 0);
  assert.equal(
    musterPlan(s, 312, [
      { source: royalPost(107), count: 15000 },
      { source: post(107), count: 25000 },
    ]).error,
    "",
  );
  verify(s);
  assert.equal(returnHome(s, "court"), "");
  days(s, travel(0, 107));
  assert.deepEqual([s.personal, s.regular], [30000, 50000]);
  verify(s);
});
test("优先从近处前哨抽兵，允许限定军种、驻地和比例", () => {
  const s = fresh();
  assert.equal(deployForward(s, { ...defaults, targets: [106] }), "");
  days(s, travel(0, 106));
  const order = {
    ...defaults,
    targets: [100],
    corps: "禁军" as const,
    percent: 25,
  };
  const p = forwardPlan(s, order);
  assert.deepEqual(
    p.routes.map((r) => [r.source, r.count]),
    [[post(106), 12500]],
  );
  assert.deepEqual(
    forwardPlan(s, { ...order, from: 0 }).routes.map((r) => [
      r.source,
      r.count,
    ]),
    [[CENTRAL, 6250]],
  );
  assert.equal(deployForward(s, { ...order, from: -2, percent: 100 }), "");
  days(s, travel(106, 100));
  assert.deepEqual(cityTroops(s, 100).slice(0, 2), [0, 25000]);
  assert.equal(s.cities[106].royal, 15000);
  assert.equal(s.regular, 25000);
  verify(s);
});
test("三处战场分配余数，已调部队和已有战场不重复派兵", () => {
  const s = fresh(),
    order = { ...defaults, targets: [106, 107, 100], percent: 100 };
  assert.equal(transfer(s, PERSONAL, 2, 3000), "");
  const plan = forwardPlan(s, order);
  assert.deepEqual(plan.totals, [27000, 50000]);
  assert.equal(deployForward(s, order), "");
  assert.equal(forwardPlan(s, order).total, 0);
  verify(s);
  days(s, 9);
  assert.equal(s.cities[2].royal, 3000);
  assert.deepEqual(
    order.targets.map((i) => s.cities[i].imperial).sort(),
    [16666, 16667, 16667],
  );
  verify(s);
});
test("合并军区时普通军令照旧归营，前沿军令仍到指定州", () => {
  const s = fresh();
  assert.equal(transfer(s, CENTRAL, 1, 500), "");
  assert.equal(deployForward(s, { ...defaults, targets: [51] }), "");
  assert.equal(reform(s, { retire: [1], target: 0, split: [] }), "");
  days(s, 9);
  assert.equal(depot(s, 51), 0);
  assert.deepEqual(cityTroops(s, 51), [15000, 24750, 0]);
  assert.equal(s.regular, 25250);
  verify(s);
});
test("多路预警直接进驻受袭州，先迎战，后续大营援军按程会师", () => {
  const s = fresh();
  days(s, 33);
  assert.equal(s.invasions.length, 2);
  const p = forwardPlan(s, defaults);
  assert.deepEqual(
    p.sites.map((x) => x.to),
    s.invasions.map((r) => r.target),
  );
  assert.equal(deployForward(s, defaults), "");
  days(s, 10);
  assert.equal(s.event, "边关急报");
  const t = s.ambush;
  assert.notEqual(depot(s, t), t);
  assert.notEqual(staging(s, t), t);
  assert.equal(reliefStrength(s), 20000 + s.cities[depot(s, t)].guards);
  assert.equal(choose(s, 3), "");
  assert.equal(s.defenses[0].start, 20000);
  assert.ok(s.defenses[0].pending.length);
  verify(s);
});
test("目的地失守时折返，异常指令不得扣兵", () => {
  const s = fresh(),
    before = structuredClone(s);
  for (const patch of [
    { targets: [-1] },
    { targets: [105, 100, 3, 8] },
    { percent: 26 },
    { from: 312 },
    { from: -3 },
  ]) {
    assert.ok(deployForward(s, { ...defaults, ...patch }));
    assert.deepEqual(s, before);
  }
  assert.equal(deployForward(s, { ...defaults, targets: [107] }), "");
  days(s, 2);
  s.cities[107].owner = 1;
  check(s);
  days(s, 1);
  assert.ok(s.moves.every((m) => m.kind === "回营"));
  days(s, 6);
  assert.deepEqual([s.personal, s.regular], [30000, 50000]);
  verify(s);
});
test("V0.66 已有河套敌营时推荐府州，旧军团、在途命令和战争不变", () => {
  const s = decode(
    readFileSync(new URL("./fixtures/v63-hetao.json", import.meta.url), "utf8"),
  );
  const before = structuredClone(s);
  assert.equal(forwardPlan(s, defaults).sites[0].to, 107);
  assert.equal(deployForward(s, defaults), "");
  assert.deepEqual(s.legions, before.legions);
  assert.deepEqual(s.conflicts, before.conflicts);
  assert.deepEqual(s.rivals, before.rivals);
  verify(s);
});
