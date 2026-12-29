import { withFrontier } from "./legacy-roster.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  assemble,
  capital,
  CENTRAL,
  commandCandidates,
  finish,
  holdCity,
  newCampaign,
  relieve,
  settleWar,
  tick,
  valid,
  zhouCampaign,
  type Game,
} from "./game.ts";
import {
  countered,
  coordinated,
  enemyPower,
  homePower,
  newRivals,
  planOrders,
  rankOf,
  recordCommand,
  research,
  staffFor,
} from "./doctrine.ts";
import { decode } from "./migration.ts";
import { brief, clearFields, scout } from "./maneuvers.ts";
import { mobilize, strengthOf } from "./invasions.ts";
import { pressure } from "./blockade.ts";
import { whitePeace } from "./war.ts";
function go(s: Game, n: number) {
  for (let i = 0; i < n && !s.event && !s.battle; i++)
    advance(s, 1, () => 0.999);
}
function wave() {
  const s = newCampaign(1, 959);
  go(s, 33);
  assert.equal(s.invasions.length, 2);
  return s;
}
function reload(s: Game) {
  assert.ok(valid(s));
  const save = decode(JSON.stringify(s));
  assert.deepEqual(save, s);
  return save;
}
test("V0.60 迁移保留御览台与在途旧军令，不补算战功", () => {
  const raw = JSON.parse(
    readFileSync(
      new URL("./fixtures/v58-overview.json", import.meta.url),
      "utf8",
    ),
  );
  const { rivals, version, ...prev } = reload(decode(JSON.stringify(raw)));
  assert.deepEqual({ ...prev, version: 58 }, withFrontier(raw));
  assert.deepEqual(rivals, newRivals());
  const s = wave();
  for (const r of s.invasions) delete r.plan;
  const old = { ...s, version: 58, rivals: undefined };
  const migrated = reload(decode(JSON.stringify(old)));
  assert.deepEqual(migrated.invasions, s.invasions);
  assert.deepEqual(migrated.rivals, newRivals());
});
test("后周与休闲保留原难度，国势和难度决定军备速度", () => {
  for (const s of [zhouCampaign(1, 959), newCampaign(0, 959)]) {
    go(s, 33);
    assert.deepEqual(s.rivals, newRivals());
    assert.ok(s.invasions.every((r) => !r.plan));
  }
  const s = newCampaign(1, 959),
    hard = newCampaign(2, 959);
  assert.ok(
    research(s, s.rivals[0]).gain < research(hard, hard.rivals[0]).gain,
  );
  const v = staffFor(s, 3)!;
  const gain = research(s, v).gain;
  s.foreign.courts.find((c) => c.id === 3)!.crisis = "文臣";
  assert.equal(research(s, v).gain, Math.floor(gain / 2));
});
test("北汉研甲、辽研骑、南唐研攻具，政局推演中按月完成", () => {
  const s = newCampaign(1, 959);
  s.nextRaid = 10000;
  s.grain = 200000;
  s.money = 200000;
  go(s, 180);
  assert.ok(s.rivals[0].tech[1] >= 1);
  assert.ok(s.rivals[1].tech[0] >= 1);
  assert.ok(s.rivals[2].tech[2] >= 1);
  assert.ok(homePower(s, 1, 0, true) > 1);
  reload(s);
});
test("野战军团进驻后敌军换路，联军预览不扣兵，实发从各州扣足", () => {
  const s = newCampaign(1, 959);
  const preview = (commit = false) =>
    mobilize(s, s.day + 10, 12000, { ids: [1, 2], commit });
  const first = preview()[0];
  assert.equal(
    assemble(
      s,
      -1,
      capital(s),
      2,
      { name: "燕云军", deputies: [], generals: [] },
      [{ source: CENTRAL, count: 8000 }],
      true,
    ),
    "",
  );
  s.legions[0].city = first.target;
  go(s, 1);
  const before = structuredClone(s);
  const orders = preview();
  assert.deepEqual(s, before);
  assert.notEqual(orders[0].target, first.target);
  assert.deepEqual(preview(true), orders);
  assert.equal(
    before.cities.reduce((n, c, i) => n + c.guards - s.cities[i].guards, 0),
    orders.reduce((n, r) => n + strengthOf(r), 0),
  );
});
test("同国多路只出一支主力，战损后整补，已发军令锁定等级", () => {
  const s = newCampaign(1, 959),
    v = s.rivals[0];
  const [a] = mobilize(s, s.day + 10, 12000, { ids: [1], commit: false });
  const b = structuredClone(a);
  for (let i = 0; i < 7; i++) recordCommand(s, 1, true);
  planOrders(s, [a, b]);
  assert.equal(a.plan!.rank, 3);
  assert.equal(b.plan!.rank, -1);
  recordCommand(s, 1, false, a);
  assert.equal(v.ready, s.day + 30);
  assert.equal(rankOf(v.xp), 2);
  assert.equal(a.plan!.rank, 3);
  planOrders(s, [b]);
  assert.equal(b.plan!.rank, -1);
  go(s, 30);
  planOrders(s, [b]);
  assert.equal(b.plan!.rank, 2);
  reload(s);
});
test("合击被议和拆散，斥候与清野可破偷袭，重读保持战法", () => {
  const s = wave(),
    [a, b] = s.invasions;
  assert.ok(coordinated(s, a));
  assert.equal(b.plan?.tactic, "偷袭");
  assert.ok(!brief(s, b).exact);
  const damage = pressure(s, b).damage;
  assert.equal(scout(s, b.target), "");
  assert.ok(countered(s, b));
  assert.equal(pressure(s, b).damage, damage - 2);
  assert.equal(settleWar(s, a.owner, { ...whitePeace(), cash: -1800 }), "");
  assert.ok(!coordinated(s, b));
  assert.equal(pressure(s, b).damage, damage - 3);
  reload(s);
  const t = wave();
  assert.equal(clearFields(t, t.invasions[0].target), "");
  assert.ok(countered(t, t.invasions[0]));
  reload(t);
});
test("围点打援仅伏击外援前六刻，敌军战败后只结算一次", () => {
  const s = wave();
  assert.equal(settleWar(s, 2, { ...whitePeace(), cash: -1800 }), "");
  go(s, 10);
  const id = commandCandidates(s, undefined, true)[0];
  assert.equal(
    relieve(s, id, { deputies: [], generals: [] }, 0, [
      { source: CENTRAL, count: 8000 },
    ]),
    "",
  );
  go(s, 8);
  const b = s.battle!;
  assert.ok(b);
  assert.equal(b.assault?.plan?.tactic, "围点打援");
  tick(s);
  assert.equal(enemyPower(s, b) - enemyPower(s, { ...b, duration: 7 }), 0.25);
  assert.equal(
    enemyPower(s, b) -
      enemyPower(s, Object.assign({ ...b }, { origin: b.target })),
    0.25,
  );
  b.assault!.march!.checked = true;
  assert.equal(enemyPower(s, b), enemyPower(s, { ...b, duration: 7 }));
  finish(s, "大捷");
  finish(s, "大捷");
  assert.equal(s.rivals[0].losses, 1);
  assert.equal(s.rivals[0].ready, s.day + 30);
  reload(s);
});
test("偷袭破城仅前三日加成，固守预估按日扣减", () => {
  const s = wave();
  assert.equal(settleWar(s, 1, { ...whitePeace(), cash: -1800 }), "");
  go(s, 10);
  const r = s.invasions[0];
  assert.equal(r.plan!.tactic, "偷袭");
  assert.equal(holdCity(s), "");
  const hungry = pressure(s, r);
  s.grain = 50000;
  const { fort, days, damage } = pressure(s, r);
  assert.ok(hungry.days < days);
  assert.equal(days, 3 + Math.ceil((fort - damage * 3) / (damage - 2)));
  for (let i = 0; i < 3; i++) {
    const before = pressure(s, r);
    go(s, 1);
    assert.equal(before.fort - r.siege!.fort, before.damage);
  }
  const after = pressure(s, r).damage;
  r.march!.checked = true;
  assert.equal(pressure(s, r).damage, after);
  reload(s);
});
test("强攻每日多耗军粮，斥候无法化解，断粮解除加成", () => {
  const s = wave(),
    [r] = s.invasions;
  assert.equal(settleWar(s, 2, { ...whitePeace(), cash: -1800 }), "");
  r.plan!.tactic = "强攻";
  assert.equal(scout(s, r.target), "");
  assert.ok(!countered(s, r));
  go(s, 10);
  assert.equal(holdCity(s), "");
  const food = r.march!.food,
    dmg = pressure(s, r).damage;
  go(s, 1);
  assert.equal(r.march!.food, food - 2);
  r.march!.cut = true;
  assert.equal(pressure(s, r).damage, dmg - 2);
  reload(s);
});
test("中途改成休闲，已发军令沿用原难度并可继续读档", () => {
  const s = wave(),
    old = structuredClone(s.invasions);
  s.difficulty = 0;
  const t = reload(s);
  assert.deepEqual(t.invasions, old);
  assert.ok(
    !mobilize(t, t.day + 10, 12000, { ids: [3], commit: false }).some(
      (r) => r.plan,
    ),
  );
  recordCommand(t, 1, false, t.invasions[0]);
  assert.equal(t.rivals[0].losses, 1);
});
test("损坏的军备、重复朝廷和伪造出征加成被拒绝", () => {
  const s = wave();
  for (const corrupt of [
    (g: Game) => g.rivals.pop(),
    (g: Game) => (g.rivals[1].id = 1),
    (g: Game) => (g.rivals[0].tech[1] = 4),
    (g: Game) => (g.rivals[0].progress = 100),
    (g: Game) => (g.rivals[0].xp = -1),
    (g: Game) => (g.invasions[0].plan!.rank = 9),
    (g: Game) => (g.invasions[0].plan!.tech[0] = 3),
    (g: Game) => Object.assign(g.invasions[0].plan!, { tactic: "伪造" }),
  ]) {
    const g = structuredClone(s);
    corrupt(g);
    assert.ok(!valid(g));
  }
});
