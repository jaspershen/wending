import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import {
  advance,
  start,
  CENTRAL,
  sum,
  tick,
  valid,
  zhouCampaign,
  raidStrength,
  choose,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { enemyRelief } from "./opposition.ts";
import { deployments } from "./deployments.ts";
const roundTrip = (s: Game) => decode(JSON.stringify(s));
function attack(level: number) {
  const s = zhouCampaign(level);
  assert.equal(start(s, 4, 1, [{ source: CENTRAL, count: 8000 }], 2), "");
  advance(s, 3);
  assert.ok(s.battle);
  return s;
}
test("同将同兵攻辽州，标准比休闲损失更多，困难强攻败退", () => {
  const losses = [0, 1, 2].map((level) => {
    const s = attack(level),
      b = s.battle!;
    while (!b.outcome) tick(s);
    assert.equal(b.outcome, level === 2 ? "败退" : "大捷");
    assert.ok(valid(s));
    return b.start - sum(b.ours);
  });
  assert.ok(losses[0] < losses[1] && losses[1] < losses[2]);
});
test("首刻从邻城守军抽调，读档和下一刻不重复扣兵，分路出征也生效", () => {
  const s = attack(1),
    before = s.cities.map((c) => c.guards);
  const plan = enemyRelief(s, 4);
  assert.equal(plan.total, 4160);
  assert.equal(s.battle!.foes, 2800);
  tick(s);
  assert.equal(s.battle!.foes, 6960);
  assert.equal(s.cities[4].guards, 6960);
  assert.equal(sum(s.cities.map((c) => c.guards)), sum(before));
  for (const { city, count } of plan.sources)
    assert.equal(s.cities[city].guards, before[city] - count);
  const g = roundTrip(s);
  tick(g);
  assert.equal(g.battle!.foes, 6960);
  assert.deepEqual(g.cities, s.cities);
  const f = zhouCampaign();
  assert.equal(start(f, 4, 1, [{ source: CENTRAL, count: 8000 }], 3), "");
  for (let i = 0; i < 5 && !f.fronts[0].duration; i++) advance(f, 1);
  assert.equal(f.fronts[0].foes, 6960);
  assert.ok(valid(f));
});
test("牵制沁州阻断其出援，弱城留兵，难度切换不重算已派出的军令", () => {
  const s = zhouCampaign(2);
  assert.equal(enemyRelief(s, 4).total, 5200);
  assert.equal(start(s, 4, 1, 12000, 2), "");
  assert.equal(start(s, 132, 2, 3000, 3), "");
  assert.equal(enemyRelief(s, 4).total, 4100);
  s.difficulty = 0;
  const g = roundTrip(s);
  for (let i = 0; i < 6 && !g.battle; i++) advance(g, 1);
  tick(g);
  assert.equal(g.battle!.foes, 6900);
  assert.equal(g.cities[132].guards, 2200);
  assert.ok(valid(g));
  const other = zhouCampaign(2);
  other.cities[132].guards = 801;
  assert.equal(
    enemyRelief(other, 4).sources.find((r) => r.city === 132)?.count,
    1,
  );
  other.cities[3].guards = 30000;
  assert.equal(enemyRelief(other, 4).total, 10000);
});
test("来袭军情、地图和救援实际兵力相符", () => {
  for (const d of [0, 1, 2]) {
    const s = zhouCampaign(d);
    s.nextRaid = 1;
    const forecast = deployments(s).find((m) => m.kind === "来袭")!;
    advance(s, 1);
    assert.equal(s.event, "边关急报");
    assert.equal(choose(s, 0), "");
    assert.equal(s.battle!.foes, forecast.count);
    assert.equal(forecast.count, raidStrength(1, 0) * (1 + d));
    assert.ok(valid(s));
  }
});
test("升级后默认标准，旧战斗不追加援军，非法难度被拒绝", () => {
  const raw = readFileSync(
    new URL("./fixtures/v23-relief.json", import.meta.url),
    "utf8",
  );
  const s = decode(raw);
  assert.equal(s.difficulty, 1);
  assert.deepEqual(s.battle, JSON.parse(raw).battle);
  const g = attack(0);
  g.difficulty = 2;
  tick(g);
  assert.equal(g.battle!.foes, 2800);
  for (const difficulty of [-1, 3, 1.5, "0", null]) {
    assert.ok(!valid({ ...g, difficulty }));
    assert.ok(!valid({ ...g, battle: { ...g.battle, difficulty } }));
  }
});
