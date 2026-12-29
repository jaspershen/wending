import { withFrontier } from "./legacy-roster.ts";
import { defendersLeft } from "./game.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  type Game,
  newCampaign,
  advance,
  valid,
  declareWar,
  settleWar,
  start,
  CENTRAL,
  tick,
  finish,
  sum,
} from "./game.ts";
import { whitePeace } from "./war.ts";
import { decode } from "./migration.ts";
import { deployed } from "./arms.ts";
import {
  study,
  pattern,
  forge,
  trade,
  offer,
  newArsenal,
  policy,
  equip,
  plan,
  bonus,
  demand,
} from "./arsenal.ts";
function game() {
  const s = newCampaign(1, 959);
  s.extended = true;
  s.nextRaid = 90000;
  s.money = 100000;
  s.grain = 500000;
  return s;
}
function pass(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const d = s.day;
    advance(s, 1, () => 0.999);
    assert.equal(s.day, d + 1);
    assert.ok(valid(s), "day " + s.day);
  }
}
function reload(s: Game) {
  assert.ok(valid(s));
  const t = decode(JSON.stringify(s));
  assert.deepEqual(t, s);
  return t;
}
function march(s: Game, target = 4, leader = 2) {
  assert.equal(
    start(s, target, leader, [{ source: CENTRAL, count: 8000 }], 0),
    "",
  );
  return s.fronts.find((f) => f.target === target)!;
}
const stock = [5000, 5000, 100, 5000];
test("V0.54 反宋盟约、军情和财政逐项保留，旧档不追补军器开支", () => {
  const old = JSON.parse(
    readFileSync(
      new URL("./fixtures/v55-league.json", import.meta.url),
      "utf8",
    ),
  );
  const { survey, rivals, arsenal, version, ...rest } = reload(
    decode(JSON.stringify(old)),
  );
  assert.equal(version, 65);
  assert.deepEqual(arsenal, newArsenal());
  assert.deepEqual({ ...rest, version: 55 }, withFrontier(old));
});
test("研制与三笔排产并行，按期入库，存读档不重复扣款或交货", () => {
  let s = game();
  const start = s.day,
    points = s.points,
    money = s.money;
  assert.equal(study(s, 0), "");
  assert.ok(study(s, 1));
  for (const i of [0, 1, 2]) assert.equal(forge(s, i, 1), "");
  assert.ok(forge(s, 0, 1));
  assert.equal(s.points, points - 4);
  assert.equal(money - s.money, 2220);
  assert.equal(s.fiscal.current!.amounts.军需, 2220);
  const [a, b, c] = s.arsenal.queue;
  assert.equal(a.due, b.start);
  assert.equal(b.due, c.start);
  pass(s, a.due - start - 1);
  s = reload(s);
  assert.deepEqual(s.arsenal.stock, [0, 0, 0, 0]);
  pass(s, 1);
  assert.deepEqual(s.arsenal.stock, [1000, 0, 0, 0]);
  pass(s, start + 20 - s.day);
  assert.deepEqual(s.arsenal.stock, [1000, 1000, 10, 0]);
  assert.equal(s.arsenal.tech[0], 1);
  assert.equal(s.arsenal.project, null);
  assert.equal(s.arsenal.queue.length, 0);
  pass(reload(s), 2);
});
test("技术和工坊缩短新单工期，已下单工期不变，满级封顶", () => {
  const s = game();
  const initial = pattern(s, 0, 5).days;
  assert.equal(forge(s, 0, 5), "");
  const due = s.arsenal.queue[0].due;
  s.cities
    .filter((c) => c.owner === s.side)
    .slice(0, 11)
    .forEach((c) => (c.works[1] = -1));
  s.arsenal.tech[0] = 3;
  assert.ok(study(s, 0));
  assert.equal(pattern(s, 0, 5).order.speed, 45);
  assert.ok(pattern(s, 0, 5).days < initial);
  assert.equal(s.arsenal.queue[0].due, due);
});
test("马队交割后遇战照常送达，官牧只供调购，出售入账且买卖共用月额", () => {
  let s = game();
  const p = offer(s, 0, 1000);
  assert.equal(trade(s, 0, 1000), "");
  assert.equal(s.money, 100000 - p.cost);
  assert.equal(declareWar(s, 2), "");
  assert.match(trade(s, 0, 500), /封市/);
  assert.equal(trade(s, 3, 1000), "");
  assert.ok(trade(s, 3, 500));
  pass(s, 6);
  s = reload(s);
  assert.equal(s.arsenal.stock[3], 1000);
  pass(s, 6);
  assert.equal(s.arsenal.stock[3], 2000);
  const old = s.money;
  assert.equal(trade(s, 1, 1000, true), "");
  assert.equal(s.money, old + 350);
  assert.equal(s.fiscal.current!.amounts.官营, 350);
  assert.equal(s.arsenal.stock[3], 1000);
  assert.ok(trade(s, 1, 1500, true));
  assert.equal(offer(s, 1, 500).room, 2000);
  pass(s, 30 - (s.day % 30));
  assert.equal(offer(s, 1, 500).room, 3000);
  assert.ok(trade(s, 3, 500, true));
  reload(s);
});
test("库存、政令或钱不足时拒绝下令，禁止负数、非整批和伪造比例", () => {
  const s = game();
  s.money = 0;
  const copy = structuredClone(s);
  for (const err of [
    study(s, 0),
    forge(s, 1, 1),
    trade(s, 0, 500),
    trade(s, 0, 500, true),
    forge(s, 3, 1),
    forge(s, 1, -1),
    study(s, -1),
    trade(s, 0, 550),
    trade(s, -1, 500),
    policy(s, [1, 1, 1, 1]),
  ])
    assert.ok(err);
  assert.deepEqual(s, copy);
  s.points = 0;
  s.money = 5000;
  assert.ok(study(s, 0));
  assert.ok(forge(s, 0, 1));
  assert.ok(trade(s, 1, 500));
});
test("同批军器不可重复调拨，优先配发覆盖留库，未交锋议和全数随军", () => {
  const s = game();
  assert.equal(policy(s, [0, 0, 0, 0]), "");
  const f = march(s);
  march(s, 5, 3);
  s.arsenal.stock = [500, 500, 1, 500];
  assert.equal(equip(s, f.target), "");
  assert.ok(equip(s, f.target));
  assert.ok(equip(s, 5));
  assert.deepEqual(s.arsenal.stock, [0, 0, 0, 0]);
  reload(s);
  assert.equal(settleWar(s, 1, { ...whitePeace(), cash: -1800 }), "");
  assert.deepEqual(s.arsenal.stock, [0, 0, 0, 0]);
  assert.deepEqual(
    s.legions.find((a) => a.banner.id === f.banner!.id)!.banner.roll!.gear,
    [500, 500, 1, 500],
  );
  reload(s);
});
test("接战时按各军种比例实发，技术和用量锁定，胜负分别计损且只结算一次", () => {
  for (const win of [true, false]) {
    const s = game();
    const f = march(s);
    s.arsenal.stock = [...stock];
    assert.equal(policy(s, [50, 100, 0, 50]), "");
    pass(s, f.arrival - s.day);
    const b = s.battle!,
      row = deployed(s, b)!,
      needed = demand(row, false);
    assert.ok(!b.arms!.load);
    tick(s);
    const t = b.arms!.load!;
    assert.deepEqual(t.issued, [
      Math.ceil(needed[0] / 2),
      needed[1],
      0,
      Math.ceil(needed[3] / 2),
    ]);
    const after = [...s.arsenal.stock];
    s.arsenal.tech[0] = 1;
    tick(s);
    assert.deepEqual(s.arsenal.stock, after);
    assert.equal(t.tech[0], 0);
    reload(s);
    const result = win ? "大捷" : "败退";
    finish(s, result, b, () => 0.999);
    finish(s, result, b, () => 0.999);
    assert.deepEqual(
      s.arsenal.stock.map((n, i) => n + s.legions[0].banner.roll!.gear[i]),
      stock.map(
        (n, i) =>
          n -
          Math.ceil((t.issued[i] * (win ? 5 : 15)) / 100) +
          (win && i !== 2
            ? Math.floor((b.foes - defendersLeft(b)) / [40, 50, 1, 80][i])
            : 0),
      ),
    );
    assert.ok(!b.arms!.load);
    reload(s);
  }
});
test("实战对照，精甲减损、强弩和良马杀敌、云梯破城", () => {
  function fight(i: number, gate = false) {
    const s = game(),
      f = march(s);
    if (i >= 0) s.arsenal.stock[i] = stock[i];
    pass(s, f.arrival - s.day);
    const b = s.battle!;
    if (gate) {
      b.phase = 1;
      b.order = [5, 5, 5];
      b.wall = 5000;
    }
    tick(s);
    return { ours: sum(b.ours), enemy: sum(b.enemy), wall: b.wall };
  }
  const base = fight(-1);
  assert.ok(fight(0).ours > base.ours);
  assert.ok(fight(1).enemy < base.enemy);
  assert.ok(fight(3).enemy < base.enemy);
  assert.ok(fight(2, true).wall < fight(-1, true).wall);
});
test("守军不配云梯，缺货按实数折算，精铁锻造提高减伤", () => {
  const s = game(),
    row = [1000, 0, 0, 0, 0, 0, 101];
  s.arsenal.stock = [500, 0, 10, 0];
  const t = plan(s, row, true);
  assert.deepEqual(t.issued, [500, 0, 0, 0]);
  assert.equal(plan(s, row, false).issued[2], 2);
  s.arsenal.tech[0] = 1;
  assert.equal(bonus(row, 4, t).protection, 9000 / 1101);
  assert.equal(bonus(row, 4, plan(s, row, true)).protection, 11000 / 1101);
});
test("导入拒绝负库存、超额配发、伪造工期、重复在途马队与越级科技", () => {
  const s = game();
  assert.equal(study(s, 1), "");
  assert.equal(forge(s, 1, 1), "");
  assert.equal(trade(s, 0, 500), "");
  march(s);
  s.arsenal.stock = [...stock];
  assert.equal(equip(s, 4), "");
  reload(s);
  for (const corrupt of [
    (g: Game) => (g.arsenal.stock[0] = -1),
    (g: Game) => g.arsenal.project!.due++,
    (g: Game) => (g.arsenal.queue[0].speed = 44),
    (g: Game) => g.arsenal.caravans.push(g.arsenal.caravans[0]),
    (g: Game) => g.fronts[0].arms!.load!.issued[0]++,
    (g: Game) => g.fronts[0].arms!.load!.tech[1]++,
  ]) {
    const g = structuredClone(s);
    corrupt(g);
    assert.equal(valid(g), false);
    assert.throws(() => decode(JSON.stringify(g)));
  }
});
