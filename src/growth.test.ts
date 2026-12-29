import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  zhouCampaign,
  advance,
  choose,
  buyGrain,
  payroll,
  develop,
  check,
  valid,
  rations,
  setTax,
  type Game,
} from "./game.ts";
import {
  monthlyTax,
  forecast,
  grainPrice,
  ordinary,
  assessment,
} from "./finance.ts";
import { bonus, isPort, type Construction } from "./works.ts";
import { decode, migrate } from "./migration.ts";

function reload(s: Game) {
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
const reform = (index: number): Construction => ({ kind: "reform", index });
const project = (index: number, ...ids: number[]): Construction => ({
  kind: "local",
  index,
  ids,
});
const build = (s: Game, o: Construction) => assert.equal(develop(s, o), "");
function topFive(s: Game, index: number) {
  return s.cities
    .flatMap((c, id) =>
      c.owner === s.side
        ? [{ id, gain: ordinary(c, s.reforms, index) - ordinary(c, s.reforms) }]
        : [],
    )
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 5)
    .map((x) => x.id);
}
function firstMonth() {
  const s = zhouCampaign(1, 959),
    money = s.money;
  build(s, reform(0));
  build(s, reform(1));
  const ids = topFive(s, 0);
  assert.deepEqual(
    ids.map((i) => s.cities[i].name),
    ["开封", "洛阳", "大名", "襄州", "徐州"],
  );
  build(s, project(0, ...ids));
  assert.equal(s.points, 97);
  assert.equal(s.money, money - 3500);
  assert.equal(monthlyTax(s), 6255);
  assert.equal(s.taxTotal, 0);
  advance(s, 10);
  assert.equal(choose(s, 0), "");
  build(s, project(1, ...topFive(s, 1)));
  assert.equal(s.money, money - 5000 - 10 * payroll(s));
  const g = reload(s);
  advance(g, 19);
  assert.equal(g.day, 29);
  const estimate = monthlyTax(g);
  const g0 = g.money;
  advance(g, 1);
  assert.equal(g.taxTotal, estimate);
  assert.equal(g.money, g0 + estimate - payroll(g));
  assert.equal(g.taxTotal, 7269);
  assert.equal(g.taxGain, 3479);
  assert.equal(g.cities[0].works[1], -1);
  assert.ok(
    g.taxTotal > 30 * payroll(g) + Math.ceil((30 * rations(g)) / grainPrice),
  );
  return reload(g);
}
test("两项新政、五州市集和工坊按日完工，月初先竣工再收税，开支只扣一次", () => {
  firstMonth();
});
test("休闲难度保持两成上缴，购粮、守边、建宋及夜市增收可连续运行八个月", () => {
  const s = firstMonth();
  s.difficulty = 0; // One paid border response per wave in this budget scenario.
  assert.ok(develop(s, reform(2)));
  for (let d = 31; d <= 240; d++) {
    if (s.event === "陈桥驿变") {
      assert.equal(choose(s, 1), "");
      assert.equal(s.side, 7);
      assert.equal(s.reforms[0], -1);
      const before = monthlyTax(s);
      build(s, reform(2));
      assert.ok(monthlyTax(s) > before);
    }
    if (s.event)
      assert.equal(
        choose(s, s.event === "边关急报" || s.event === "禁中密诏" ? 1 : 0),
        "",
      );
    if (s.grain < rations(s) * 3)
      assert.equal(buyGrain(s, Math.ceil((rations(s) * 10) / grainPrice)), "");
    const expected = d === 210 ? monthlyTax(s) : 0;
    advance(s, 1);
    assert.equal(s.day, d);
    assert.equal(s.arrears, 0);
    assert.ok(s.grain > 0);
    // A flood can change the tax base before the night market opens.
    if (d === 210) {
      assert.equal(s.taxTotal, expected);
      assert.equal(expected, 10755);
    }
  }
  assert.equal(s.reforms[2], -1);
  assert.ok(s.cities.every((c) => c.rate === 20));
  assert.ok(s.taxTotal > 10000);
  reload(s);
});
test("水利增加本州人口和富裕度，不向国库直接送粮，免征期间继续受益", () => {
  const s = zhouCampaign();
  s.story = 3;
  const g = structuredClone(s);
  build(s, project(2, 1));
  assert.equal(setTax(s, 1, 20, "免征"), "");
  advance(s, 30);
  advance(g, 30);
  assert.equal(s.grain, g.grain);
  assert.equal(s.cities[1].lastTax, 0);
  assert.equal(s.cities[1].pop - g.cities[1].pop, 360);
  assert.equal(s.cities[1].wealth, g.cities[1].wealth + 1);
  assert.equal(bonus(s.cities[1], s.reforms), 35);
  assert.equal(bonus(s.cities[1], [0, -1, 0]), 80);
  assert.ok(forecast(s, s.cities[1]).due > forecast(g, g.cities[1]).due);
});
test("港口只在沿海州可建，与工坊、市集和夜市的加成按税基相加", () => {
  const s = zhouCampaign(),
    id = s.cities.findIndex((c) => isPort(c) && c.owner === s.side);
  s.story = 3;
  const c = s.cities[id];
  assert.ok(develop(s, project(3, 0)));
  build(s, project(3, id));
  advance(s, 30);
  assert.equal(bonus(c, s.reforms), 140);
  assert.equal(bonus({ ...c, works: [0, -1, 0, -1] }, s.reforms), 300);
  assert.equal(bonus({ ...c, works: [-1, -1, 0, -1] }, [0, 0, -1]), 490);
  reload(s);
});
test("工程失守暂停，收复后续建，月底未完工不计入上缴", () => {
  const s = zhouCampaign();
  s.day = 24;
  s.nextRaid = 999; // Isolate construction from military reports.
  s.story = 3;
  const c = s.cities[1];
  build(s, project(0, 1));
  assert.equal(assessment(c).due, forecast(s, c).due);
  advance(s, 2);
  c.owner = 1;
  check(s);
  advance(s, 4);
  assert.equal(c.lastTax, -1);
  assert.equal(c.works[0], 8);
  c.owner = s.side;
  check(s);
  advance(s, 8);
  assert.equal(c.works[0], -1);
  assert.ok(forecast(s, c).due > assessment(c).due);
  reload(s);
});
test("越权、重复、并行占州或资金不足均拒绝整单，缺政令不得开工", () => {
  const s = zhouCampaign();
  build(s, reform(0));
  build(s, project(1, 1));
  const before = structuredClone(s);
  for (const o of [
    reform(0),
    reform(2),
    reform(-1),
    project(0),
    project(1, 0, 4),
    project(2, 0, 1),
    project(3, 0),
    project(2, 0, 0),
    project(1, 0, 1000),
    project(4, 0),
  ]) {
    assert.ok(develop(s, o));
    assert.deepEqual(s, before);
  }
  s.money = 300;
  assert.ok(develop(s, project(0, 0, 2)));
  assert.equal(s.money, 300);
  s.points = 0;
  assert.ok(develop(s, project(0, 0)));
  assert.equal(s.money, 300);
});
test("旧版税令、历史实缴、钱粮与军团不变，损坏项目不能载入", () => {
  const raw = JSON.parse(
    readFileSync(new URL("./fixtures/v21-rate.json", import.meta.url), "utf8"),
  );
  const s = migrate(raw);
  assert.equal(s.taxTotal, raw.taxTotal);
  assert.equal(s.taxGain, 0);
  assert.equal(s.money, raw.money);
  assert.equal(s.grain, raw.grain);
  assert.deepEqual(s.legions, raw.legions);
  assert.deepEqual(
    s.cities.slice(0, raw.cities.length).map(({ works, ...c }) => c),
    raw.cities,
  );
  assert.ok(valid(s));
  for (const works of [
    [0, 1, 1, 0],
    [0, 0, 0, 1],
    [11, 0, 0, 0],
    [0, 0, 0],
    [-2, 0, 0, 0],
  ]) {
    assert.ok(
      !valid({
        ...s,
        cities: [{ ...s.cities[0], works }, ...s.cities.slice(1)],
      }),
    );
  }
  assert.ok(!valid({ ...s, reforms: [0, 0, -1] }));
  reload(s);
});
