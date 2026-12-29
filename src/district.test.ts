import { monthlyTax } from "./finance.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  zhouCampaign,
  issueZone,
  organize,
  guardDraft,
  configureGuard,
  choose,
  advance,
  available,
  finish,
  closeBattle,
  food,
  payroll,
  power,
  rolls,
  totalArmy,
  selection,
  recruitPlan,
  recruit,
  transfer,
  start,
  standDown,
  cityTroops,
  valid,
  CENTRAL,
  type Game,
  type ZoneOrder,
} from "./game.ts";
import { bases, depot, district, color, assigned } from "./regions.ts";
import { migrate, decode } from "./migration.ts";
const head: ZoneOrder = {
  id: -1,
  name: "河朔",
  hub: 87,
  cities: [87, 90],
  chief: 1,
  deputy: 2,
  giveTo: -1,
};
const totals = (s: Game) => rolls(s).map((r) => r.total);
const pop = (s: Game) => s.cities.reduce((n, c) => n + c.pop, 0);
function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(migrate(s), s);
  assert.equal(
    totalArmy(s),
    totals(s).reduce((a, b) => a + b, 0),
  );
}
test("新局开封三万亲军、五万禁军，十三军区合计二十万城防军，旧档保留兵额", () => {
  const s = zhouCampaign();
  assert.deepEqual(totals(s), [30000, 50000, 200000]);
  assert.equal(totalArmy(s), 280000);
  assert.equal(
    bases(s).reduce((n, i) => n + cityTroops(s, i)[2], 0),
    200000,
  );
  assert.equal(new Set(bases(s).map((i) => color(district(i, s).id))).size, 13);
  assert.equal(monthlyTax(s), 3774);
  assert.equal(payroll(s), 106);
  assert.equal(food(s), -834);
  assert.equal(power(s), 57);
  verify(s);
  const raw = JSON.parse(
    readFileSync(new URL("./fixtures/v11-field.json", import.meta.url), "utf8"),
  );
  const old = organize(migrate(raw));
  assert.deepEqual(totals(old), [2200, 30000, 238400]);
  assert.equal(old.scaled, false);
  assert.deepEqual(
    old.legions,
    raw.legions.map((a: object) => ({ ...a, review: "", retreat: false })),
  );
  assert.deepEqual(
    old.fronts.map(({ rival, ...f }) => f),
    raw.fronts,
  );
  verify(old);
});
test("新设、调入、划出、迁营、合并可连续进行，各州恰属一个军区，原驻军不复制", () => {
  const s = zhouCampaign(),
    before = structuredClone(s);
  assert.equal(issueZone(s, head), "");
  const z = district(87, s);
  assert.equal(z.name, "河朔军区");
  assert.equal(depot(s, 90), 87);
  assert.equal(bases(s).length, 14);
  assert.notEqual(district(87, before).name, z.name);
  assert.equal(transfer(s, 1, 87, 1001), "");
  advance(s, 4);
  verify(s);
  assert.equal(
    issueZone(s, { ...head, id: z.id, cities: [87, 90, 53], hub: 90 }),
    "",
  );
  assert.equal(depot(s, 53), 90);
  assert.equal(s.cities[90].guards, 1001);
  assert.equal(s.cities[87].guards, 0);
  verify(s);
  assert.equal(
    issueZone(s, {
      ...head,
      id: z.id,
      cities: [87, 53],
      giveTo: district(2, s).id,
    }),
    "",
  );
  assert.equal(depot(s, 90), 2);
  assert.equal(s.cities[2].guards, before.cities[2].guards + 1001);
  const target = district(1, s);
  assert.equal(
    issueZone(s, {
      ...head,
      id: target.id,
      name: target.name,
      cities: [...target.cities, 87, 53],
      hub: 1,
      chief: -1,
      deputy: -1,
    }),
    "",
  );
  assert.equal(assigned(s, 1), undefined);
  assert.equal(bases(s).length, 13);
  assert.equal(new Set(s.zones.flatMap((z) => z.cities)).size, 319);
  assert.deepEqual(totals(s), totals(before));
  verify(s);
});
test("军区将领不能兼任，辖州受袭由主副将共同迎战，卸任后可出征", () => {
  const s = zhouCampaign();
  assert.equal(issueZone(s, head), "");
  assert.equal(available(s, 1), false);
  assert.equal(available(s, 2), false);
  assert.ok(start(s, 4, 1, 8000, 3));
  assert.ok(start(s, 4, 3, 8000, 3, false, 2));
  assert.equal(recruit(s, { area: 87, tier: 2, count: 2000 }), "");
  s.ambush = 90;
  s.raidOwner = 1;
  s.event = "边关急报";
  assert.equal(choose(s, 3), "");
  verify(s);
  assert.equal(s.battle!.leader, 1);
  assert.equal(s.battle!.deputy, 2);
  assert.equal(s.battle!.defenseBase, 87);
  finish(s, "大捷");
  verify(s);
  closeBattle(s);
  verify(s);
  assert.equal(
    issueZone(s, { ...head, id: district(87, s).id, chief: -1, deputy: -1 }),
    "",
  );
  assert.equal(start(s, 4, 1, 8000, 3, false, 2), "");
  assert.ok(issueZone(s, { ...head, id: district(87, s).id }));
  assert.equal(standDown(s, 1), "");
  assert.ok(!available(s, 1));
  verify(s);
});
test("拒绝非法划区、重复军职、敌城和错误存档，不改原局", () => {
  const s = zhouCampaign(),
    before = structuredClone(s);
  for (const change of [
    { chief: 0 },
    { chief: 1, deputy: 1 },
    { chief: 8 },
    { name: "京畿" },
    { cities: [] },
    { cities: [87, 87] },
    { cities: [87, 4] },
    { hub: 0 },
    { cities: [87, 0] },
  ]) {
    assert.ok(issueZone(s, { ...head, ...change }));
    assert.deepEqual(s, before);
  }
  for (const corrupt of [
    (g: Game) => g.zones[0].cities.push(1),
    (g: Game) => (g.zones[1].id = 0),
    (g: Game) => g.zones[0].cities.pop(),
    (g: Game) => (g.zones[0].chief = 20),
    (g: Game) => (g.eliteUsed[0] = -1),
  ]) {
    const bad = structuredClone(s);
    corrupt(bad);
    assert.throws(() => migrate(bad));
  }
});
test("百姓到城防、城防到禁军、禁军到亲军，按人扣除并准确预告军饷", () => {
  const s = zhouCampaign(),
    people = pop(s);
  assert.ok(recruit(s, { area: -1, tier: 1, count: 1 }));
  for (const [tier, count, after] of [
    [2, 1100, [30000, 50000, 201100]],
    [0, 400, [30400, 49600, 201100]],
    [1, 400, [30400, 50000, 200700]],
  ] as const) {
    const order = { tier, count, area: -1 },
      p = recruitPlan(s, order);
    assert.equal(p.error, "");
    assert.equal(recruit(s, order), "");
    assert.deepEqual(totals(s), after);
    assert.equal(payroll(s), p.wage);
    assert.equal(pop(s), people - 1100);
    assert.equal(totalArmy(s), 281100);
    verify(s);
  }
  assert.equal(s.points, 97);
  assert.equal(s.money, 12500 - 660 - 1200 - 450);
  assert.ok(transfer(s, 2, CENTRAL, 1));
  const before = structuredClone(s);
  for (const count of [0, -1, 1.5, 1e8, NaN])
    assert.ok(recruit(s, { area: -1, tier: 2, count }));
  assert.deepEqual(s, before);
});
test("选拔限驻防兵源，全国名额不可通过反复选拔或换区刷新，旬初重置", () => {
  const s = zhouCampaign();
  s.money = 1000000;
  s.story = 3;
  assert.equal(transfer(s, CENTRAL, 2, 20000), "");
  assert.equal(selection(s, 0).pool, 30000);
  advance(s, 4);
  assert.equal(start(s, 4, 4, 10000, 3, false, -1, CENTRAL), "");
  assert.equal(selection(s, 0).pool, 40000);
  assert.equal(recruit(s, { area: 2, tier: 0, count: 4000 }), "");
  assert.equal(s.cities[2].imperial, 16000);
  assert.equal(selection(s, 0).quota, 0);
  assert.ok(recruit(s, { area: 0, tier: 0, count: 1 }));
  verify(s);
  assert.equal(standDown(s, 1), "");
  while (s.day < 10) advance(s, 1);
  assert.ok(selection(s, 0).quota > 0);
  verify(s);
});
test("自动补员从城防军择优选拔，只转军种，空额不足时按实扣费", () => {
  const s = zhouCampaign();
  s.story = 3;
  assert.equal(configureGuard(s, 50250, true), "");
  const draft = guardDraft(s);
  assert.equal(draft.count, 250);
  const old = structuredClone(s);
  old.autoGuard = false;
  advance(s, 10);
  advance(old, 10);
  assert.deepEqual(totals(s), [30000, 50250, 199750]);
  assert.equal(pop(old), pop(s));
  assert.equal(old.money - s.money, draft.cost);
  assert.equal(s.eliteUsed[1], 250);
  assert.equal(totalArmy(s), 280000);
  verify(s);
});
test("新档重新排列州府和将领仍能还原军区驻地及任命", () => {
  const s = decode(
    readFileSync(
      new URL("./fixtures/v12-district.json", import.meta.url),
      "utf8",
    ),
  );
  const old = structuredClone(s);
  [old.cities[87], old.cities[90]] = [old.cities[90], old.cities[87]];
  [old.officers[1], old.officers[2]] = [old.officers[2], old.officers[1]];
  const swap = (i: number) => (i === 87 ? 90 : i === 90 ? 87 : i);
  for (const z of old.zones) {
    z.hub = swap(z.hub);
    z.cities = z.cities.map(swap);
    if (z.chief === 1) {
      z.chief = 2;
      z.deputy = 1;
    }
  }
  assert.deepEqual(migrate(old), s);
});
