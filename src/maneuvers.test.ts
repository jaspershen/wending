import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  advance,
  assemble,
  available,
  check,
  closeBattle,
  finish,
  zhouCampaign,
  valid,
  intercept,
  recallSortie,
  holdCity,
  start,
  settleWar,
  totalArmy,
  CENTRAL,
  PERSONAL,
  tick,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import {
  fieldPlan,
  brief,
  scout,
  clearFields,
  pursue,
  tactics,
} from "./maneuvers.ts";
import { strengthOf, enemyField } from "./invasions.ts";
import { ongoing, whitePeace } from "./war.ts";
import { suggestions } from "./blockade.ts";
import { ledger, totals } from "./accounts.ts";
import { deployments } from "./deployments.ts";
import { supplyOrder } from "./supply.ts";
import { enemyRelief } from "./opposition.ts";

function base(d = 1) {
  const s = zhouCampaign(d, 959);
  s.story = 3;
  s.grain = 100000;
  return s;
}
function go(s: Game, n: number) {
  for (let i = 0; i < n && !s.event && !s.battle && !s.ending; i++)
    advance(s, 1, () => 0.95);
}
function wave(d = 1) {
  const s = base(d);
  go(s, 33);
  return s;
}
function reload(s: Game) {
  assert.ok(valid(s), "invalid day " + s.day);
  assert.equal(totals(ledger(s)).closing, s.money + s.fiscal.locked);
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
const enemy = (s: Game, id: number) =>
  s.cities.reduce(
    (n, c) => n + (c.owner === id ? c.guards : 0),
    enemyField(s, id),
  );
test("十日前军报有误差，斥候与密探能查实，重读不重掷、不重复收银", () => {
  const s = wave(),
    r = s.invasions[0],
    n = s.money,
    k = s.points,
    q = brief(s, r);
  assert.ok(!q.exact);
  assert.notEqual(q.estimate, strengthOf(r));
  assert.equal(
    deployments(s).find((d) => d.kind === "来袭")!.estimate,
    q.range,
  );
  const copy = reload(s);
  assert.deepEqual(brief(copy, copy.invasions[0]), q);
  assert.equal(scout(s, r.target), "");
  assert.ok(scout(s, r.target));
  assert.equal(s.money, n - 120);
  assert.equal(s.points, k - 1);
  assert.equal(brief(s, r).estimate, strengthOf(r));
  reload(s);
  copy.intel.effects.push({
    enemy: r.owner,
    kind: "刺探军情",
    target: s.cities[r.origin].id,
    until: s.day + 10,
  });
  assert.ok(brief(copy, copy.invasions[0]).exact);
  reload(copy);
});
test("会齐再赴道路，包抄不能同地出兵，地图分兵且不重复占用。撤令不退行军粮", () => {
  const s = wave(),
    r = s.invasions[0],
    list = suggestions(s, r),
    rows = list.slice(0, 2).flatMap((x) => x.rows),
    n = totalArmy(s),
    food = s.grain;
  const bad = [
    { source: PERSONAL, count: 2000 },
    { source: CENTRAL, count: 2000 },
  ];
  assert.match(intercept(s, r.target, "侧翼包抄", 1, bad), /两处/);
  const p = fieldPlan(s, r, "侧翼包抄", rows);
  assert.equal(p.muster, 35);
  assert.equal(p.met, 37);
  assert.equal(intercept(s, r.target, "侧翼包抄", 1, rows), "");
  assert.equal(totalArmy(s), n);
  assert.ok(!available(s, 1));
  assert.ok(intercept(s, s.invasions[1].target, "正面迎击", 1, bad));
  const markers = deployments(s).filter((d) => d.meet);
  assert.equal(markers.length, 2);
  assert.equal(
    markers.reduce((n, d) => n + d.count, 0),
    p.count,
  );
  const g = reload(s);
  assert.equal(recallSortie(g, r.target), "");
  assert.ok(available(g, 1));
  assert.equal(totalArmy(g), n);
  assert.equal(g.grain, food - p.cost);
  reload(g);
  const forged = structuredClone(s);
  forged.rescues[0].sortie!.met++;
  assert.ok(!valid(forged));
  const poor = wave();
  poor.grain = 0;
  assert.match(intercept(poor, r.target, "正面迎击", 1, rows), /粮/);
  go(poor, 9);
  poor.grain = 10000;
  assert.match(intercept(poor, r.target, "正面迎击", 1, rows), /来不及/);
});
test("五种野战途中接敌、撤退不丢城，断粮延续到围城，伏兵有成败", () => {
  for (const tactic of tactics) {
    const s = wave(),
      r = s.invasions[0],
      rows = suggestions(s, r)
        .slice(0, tactic === "侧翼包抄" ? 2 : 1)
        .flatMap((o) => o.rows);
    scout(s, r.target);
    assert.equal(intercept(s, r.target, tactic, 1, rows), "");
    const when = s.rescues[0].arrival;
    go(s, when - s.day - 1);
    assert.equal(s.battle, null);
    const g = reload(s);
    go(g, 1);
    assert.ok(g.battle?.sortie);
    assert.equal(g.battle.sortie.tactic, tactic);
    assert.equal(g.day, when);
    assert.ok(g.day < r.arrival);
    if (tactic === "绕后断粮") assert.ok(g.battle.assault!.march!.cut);
    finish(g, "撤军");
    reload(g);
    closeBattle(g);
    assert.equal(g.cities[r.target].owner, g.side);
    assert.deepEqual(ongoing(g, r.owner)!.lost, []);
    assert.equal(g.day, when);
    reload(g);
    go(g, 10);
    assert.equal(g.event, "边关急报");
    reload(g);
  }
  const s = wave(),
    r = s.invasions[0];
  s.officers[1].skill = 20;
  assert.equal(
    intercept(s, r.target, "设伏", 1, suggestions(s, r)[0].rows),
    "",
  );
  go(s, 10);
  assert.ok(s.battle!.sortie!.bonus < 0);
});
test("胜后追击先扣粮再纳俘，战前敌兵与战后伤亡、俘虏、归营者守恒", () => {
  const s = wave(),
    r = s.invasions[0],
    n = enemy(s, r.owner);
  assert.equal(
    intercept(s, r.target, "正面迎击", 1, [{ source: 9, count: 8000 }]),
    "",
  );
  go(s, 10);
  const b = s.battle!;
  tick(s);
  if (!b.outcome) finish(s, "大捷");
  const g = reload(s),
    w = ongoing(g, r.owner)!,
    food = g.grain,
    prisoners = w.prisoners;
  assert.equal(pursue(g), "");
  assert.ok(pursue(g));
  assert.ok(g.grain < food);
  assert.ok(w.prisoners > prisoners);
  assert.equal(n, enemy(g, r.owner) + w.theirs + w.prisoners);
  reload(g);
  closeBattle(g);
  assert.equal(n, enemy(g, r.owner) + w.theirs + w.prisoners);
  reload(g);
});
test("双路同日野战冻结日期，途中议和或夺敌出发地交还兵将", () => {
  const s = wave(),
    n = totalArmy(s);
  for (const [i, r] of s.invasions.entries())
    assert.equal(
      intercept(s, r.target, "正面迎击", i + 1, [
        { source: CENTRAL, count: 6000 },
      ]),
      "",
    );
  const g = reload(s),
    x = reload(s);
  assert.equal(
    settleWar(g, g.invasions[0].owner, { ...whitePeace(), cash: -1800 }),
    "",
  );
  assert.equal(g.rescues.length, 0);
  assert.equal(totalArmy(g), n);
  reload(g);
  const base = x.cities[x.invasions[0].origin];
  base.owner = x.side;
  base.guards = 0;
  check(x);
  assert.equal(x.rescues.length, 1);
  assert.ok(available(x, 1));
  reload(x);
  go(s, 10);
  const d = s.day;
  assert.equal(s.defenses.length, 1);
  for (let i = 1; i <= 2; i++) {
    assert.equal(s.battle?.leader, i);
    finish(s, "大捷");
    closeBattle(s);
    assert.equal(s.day, d);
    reload(s);
  }
});
test("待命军团出击保留番号，重兵压境促敌改道", () => {
  const s = base(0);
  assert.equal(
    assemble(
      s,
      3,
      114,
      1,
      { name: "先锋", deputies: [2], generals: [] },
      [
        { source: CENTRAL, count: 10000 },
        { source: PERSONAL, count: 3000 },
      ],
      true,
    ),
    "",
  );
  go(s, 33);
  const r = s.invasions[0],
    id = s.legions[0].banner.id,
    g = reload(s);
  assert.equal(intercept(s, r.target, "正面迎击", 1, [], id), "");
  assert.equal(s.legions.length, 0);
  reload(s);
  go(s, 10);
  assert.equal(s.battle!.deputy, 2);
  finish(s, "大捷");
  closeBattle(s);
  assert.equal(s.legions[0].banner.id, id);
  reload(s);
  go(g, 4);
  assert.ok(g.invasions[0].march!.shifted);
  assert.notEqual(g.invasions[0].target, r.target);
  reload(g);
});
test("坚壁清野提前断粮，补给完好的围军能撑过十五日", () => {
  const s = wave(0),
    r = s.invasions[0],
    g = reload(s),
    c = s.cities[r.target],
    love = c.love;
  assert.equal(clearFields(s, r.target), "");
  assert.ok(clearFields(s, r.target));
  assert.equal(c.love, love - 4);
  go(s, 10);
  go(g, 10);
  g.invasions[0].march!.food = 30;
  for (const x of [s, g])
    for (let i = 0; i < 5 && x.invasions.length; i++) {
      assert.equal(holdCity(x, i > 0), "");
      go(x, 3);
      reload(x);
    }
  assert.equal(s.invasions.length, 0);
  assert.ok(s.day < 58);
  assert.equal(g.invasions.length, 1);
  assert.equal(g.day, 58);
});
test("围点打援只从真实来援兵力中扣减一次，袭击战果计入战报", () => {
  const s = base();
  assert.equal(start(s, 4, 1, 8000, 0, false, -1, CENTRAL), "");
  assert.ok(supplyOrder(s, 4, { type: "围点打援" }));
  assert.equal(supplyOrder(s, 4, { type: "围城", value: 3 }), "");
  assert.equal(supplyOrder(s, 4, { type: "围点打援" }), "");
  go(s, 7);
  const b = s.battle!,
    initial = b.foes,
    n = enemyRelief(s, 4, 1, 24).total,
    w = ongoing(s, 1)!;
  tick(s);
  const trapped = n + initial - b.foes;
  assert.ok(trapped > 0);
  assert.equal(trapped, w.prisoners + w.theirs);
  reload(s);
  tick(s);
  assert.equal(trapped, w.prisoners + w.theirs);
});
test("V46 的守城与驰援进程原日续接，拒收篡改的行军补给", () => {
  const raw = readFileSync(
    new URL("./fixtures/v46-siege.json", import.meta.url),
    "utf8",
  );
  const s = decode(raw),
    old = JSON.parse(raw);
  assert.equal(s.day, old.day);
  assert.equal(s.grain, old.grain);
  assert.deepEqual(s.rescues, old.rescues);
  assert.deepEqual(s.invasions[0].siege, old.invasions[0].siege);
  assert.ok(s.invasions[0].march);
  reload(s);
  s.invasions[0].march!.food = -1;
  assert.throws(() => decode(JSON.stringify(s)));
});
