import { withFrontier } from "./legacy-roster.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  type Game,
  advance,
  declareWar,
  check,
  newCampaign,
  valid,
  council,
  settleWar,
  choose,
  totalArmy,
} from "./game.ts";
import { acquire } from "./recovery.ts";
import { acceptLand } from "./events.ts";
import { ongoing, whitePeace } from "./war.ts";
import { strengthOf } from "./invasions.ts";
import { relation } from "./world.ts";
import { court } from "./foreign-state.ts";
import {
  newLeague,
  member,
  counter,
  quote,
  position,
  routes,
} from "./league.ts";
import { decode } from "./migration.ts";
const reload = (s: Game) => {
  assert.ok(valid(s), "day " + s.day);
  const t = decode(JSON.stringify(s));
  assert.deepEqual(t, s);
  return t;
};
function pass(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const d = s.day;
    advance(s, 1, () => 0.999);
    assert.equal(s.day, d + 1);
    assert.ok(valid(s), "invalid on " + s.day);
  }
}
function game(level = 2) {
  const s = newCampaign(level, 959);
  s.extended = true;
  s.money = 100000;
  s.grain = 500000;
  return s;
}
function assembly(level = 2) {
  const s = game(level);
  s.league.threat = 70;
  pass(s, 1);
  assert.equal(s.league.members.length, level + 2);
  return s;
}
test("V0.53 已有宗藩和外战逐项保留，不追计威胁和盟期", () => {
  const old = JSON.parse(
    readFileSync(
      new URL("./fixtures/v54-patronage.json", import.meta.url),
      "utf8",
    ),
  );
  const { survey, rivals, arsenal, league, version, ...rest } = reload(
    decode(JSON.stringify(old)),
  );
  assert.deepEqual(league, newLeague());
  assert.equal(version, 72);
  assert.deepEqual({ ...rest, version: 54 }, withFrontier(old));
});
test("攻州、灭国、割让与和平归附分别计威胁，声望独立，休养按月消退", () => {
  const s = game(),
    glory = s.glory;
  assert.equal(declareWar(s, 6), "");
  for (const [i, c] of s.cities.entries())
    if (c.owner === 6) acquire(s, i, "攻取");
  check(s);
  assert.equal(s.league.threat, 42);
  assert.equal(s.glory, glory);
  check(s);
  assert.equal(s.league.threat, 42);
  const i = s.cities.findIndex((c) => c.owner === 3);
  acquire(s, i, "割让");
  check(s);
  assert.equal(s.league.threat, 45);
  acceptLand(s, 5, true);
  check(s);
  assert.equal(s.league.threat, 49);
  pass(s, 30);
  assert.equal(s.league.threat, 45);
  assert.equal(s.league.members.length, 0);
  reload(s);
});
test("盟约、敌对关系及对宋好感约束会盟，援助记入财政且三十日不可重发", () => {
  const s = game();
  s.world.relations.push({
    a: 1,
    b: 2,
    kind: "交战",
    since: s.day,
    lostA: 0,
    lostB: 0,
    wonA: 0,
    wonB: 0,
  });
  assert.equal(council(s, "和谈", 4), "");
  const before = s.money;
  assert.equal(counter(s, 5, "援助修好"), "");
  assert.equal(before - s.money, 800);
  assert.equal(court(s, 5)!.favor, 18);
  assert.ok(position(s, 5).reason);
  const copy = reload(s);
  assert.ok(counter(s, 5, "援助修好"));
  assert.deepEqual(s, copy);
  s.league.threat = 80;
  pass(s, 1);
  assert.ok(!member(s, 4) && !member(s, 5));
  assert.ok(!member(s, 1) || !member(s, 2));
  reload(s);
});
test("毁约有代价，拒绝对没有约束的国家反复撕约", () => {
  const s = game(),
    glory = s.glory;
  assert.equal(council(s, "和谈", 1), "");
  assert.equal(counter(s, 1, "撕毁和约"), "");
  assert.equal(s.league.threat, 20);
  assert.equal(s.glory, glory - 8);
  assert.ok(counter(s, 1, "撕毁和约"));
  assert.equal(declareWar(s, 1), "");
  reload(s);
});
test("预览不扣兵。二十日后四国各发一军，十日后同时抵达，逐路处置并保存", () => {
  const s = assembly(),
    copy = reload(s),
    army = totalArmy(s);
  assert.equal(routes(s).length, 4);
  assert.deepEqual(s, copy);
  pass(s, 19);
  assert.equal(s.invasions.length, 0);
  const before = s.cities.map((c) => c.guards);
  pass(s, 1);
  const g = reload(s);
  assert.equal(g.invasions.length, 4);
  assert.equal(new Set(g.invasions.map((r) => r.target)).size, 4);
  assert.equal(new Set(g.invasions.map((r) => r.owner)).size, 4);
  for (const r of g.invasions) {
    assert.equal(r.arrival, g.day + 10);
    assert.ok(g.wars[r.owner]);
    assert.equal(member(g, r.owner)!.sent, strengthOf(r));
    for (const c of r.columns)
      assert.equal(before[c.city] - s.cities[c.city].guards, c.count);
  }
  assert.equal(totalArmy(g), army);
  pass(g, 10);
  for (let n = 4; n > 0; n--) {
    assert.equal(g.event, "边关急报");
    assert.equal(g.invasions.length, n);
    assert.equal(choose(g, 1), "");
    reload(g);
  }
  assert.equal(g.event, "");
  assert.equal(g.invasions.length, 0);
});
test("离间使低战意成员按兵不动，读档不刷新遣使，换约阻止出征", () => {
  const s = assembly();
  const id = s.league.members[1].id;
  assert.equal(counter(s, id, "离间诸侯"), "");
  assert.ok(member(s, id)!.will < 40);
  assert.ok(!routes(s).some((r) => r.owner === id));
  const copy = reload(s);
  assert.ok(counter(copy, id, "离间诸侯"));
  assert.deepEqual(copy, s);
  const other = s.league.members[2].id;
  assert.equal(council(s, "和谈", other), "");
  assert.ok(!member(s, other));
  pass(s, 20);
  assert.equal(member(s, id)!.idle, 1);
  assert.equal(s.invasions.length, 2);
  assert.ok(!s.wars[id] && !s.wars[other]);
  reload(s);
});
test("重金劝退实际扣款，盟主退出后休盟，钱不足或重发诏令不扣款", () => {
  const s = assembly(),
    id = s.league.members[0].id;
  const fee = quote(s, id, "重金劝退").fee;
  s.money = fee - 1;
  const old = reload(s);
  assert.ok(counter(s, id, "重金劝退"));
  assert.deepEqual(old, s);
  s.money = fee;
  assert.equal(counter(s, id, "重金劝退"), "");
  assert.equal(s.money, 0);
  assert.equal(s.fiscal.current!.amounts["外交军情"], fee);
  assert.equal(s.league.cooldown, s.day + 120);
  assert.equal(s.league.members.length, 0);
  assert.ok(counter(s, id, "重金劝退"));
  pass(s, 20);
  assert.ok(!s.invasions.length);
  reload(s);
});
test("战时单独议和只召回该国在途军队，盟主溃败不强行终止其他战事", () => {
  const s = assembly();
  pass(s, 20);
  const [lead, other] = s.league.members;
  assert.equal(settleWar(s, other.id, { ...whitePeace(), cash: -1800 }), "");
  assert.equal(s.invasions.length, 3);
  assert.ok(!member(s, other.id));
  assert.ok(!s.invasions.some((a) => a.owner === other.id));
  const w = ongoing(s, lead.id)!;
  w.wins += 2;
  check(s);
  assert.equal(s.league.members.length, 0);
  assert.equal(s.invasions.length, 3);
  assert.equal(w.envoy, "求和");
  reload(s);
});
test("重创使盟军退出求和，离间可使邻国反戈", () => {
  const s = assembly();
  pass(s, 20);
  const other = s.league.members[2],
    w = ongoing(s, other.id)!;
  w.theirs += 12000;
  check(s);
  assert.equal(w.envoy, "求和");
  assert.ok(!member(s, other.id));
  reload(s);
  const g = assembly();
  member(g, 1)!.will = 43;
  assert.equal(counter(g, 1, "离间诸侯"), "");
  assert.ok(!member(g, 1));
  assert.equal(relation(g, 1, 2)?.kind, "交战");
  reload(g);
});
test("拒绝重复成员、伪造日期、战意和出兵轮数", () => {
  for (const mutate of [
    (s: Game) => (s.league.members[1].id = s.league.members[0].id),
    (s: Game) => (s.league.threat = 101),
    (s: Game) => (s.league.next = s.day - 1),
    (s: Game) => (s.league.waves = 4),
    (s: Game) => (s.league.members[1].will = -1),
  ]) {
    const s = assembly();
    mutate(s);
    assert.ok(!valid(s));
    assert.throws(() => decode(JSON.stringify(s)));
  }
});

test("盟主独取一州，次轮分利不均使弱盟国按兵不动", () => {
  const s = assembly();
  pass(s, 30);
  while (s.event === "边关急报") {
    assert.equal(choose(s, s.raidOwner === 2 ? 2 : 1), "");
  }
  assert.equal(ongoing(s, 2)!.lost.length, 1);
  pass(s, 50);
  assert.equal(s.league.waves, 2);
  assert.ok(s.league.news.some((n) => n.text.includes("独占战功")));
  assert.equal(member(s, 5)!.idle, 1);
  assert.ok(!s.invasions.some((r) => r.owner === 5));
  reload(s);
});
