import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  start,
  advance,
  totalArmy,
  fieldArmy,
  army,
  available,
  travel,
  redirect,
  reinforce,
  declareWar,
  relocate,
  command,
  council,
  valid,
  reason,
  power,
  choose,
  check,
  continueCampaign,
  canContinue,
  tick,
  closeBattle,
  food,
  finish,
  sum,
} from "./game.ts";
import { decode, migrate, SaveError } from "./migration.ts";
import { realms } from "./realms.ts";
const tang = fresh().cities.findIndex((c) => c.id === "润州");
const deploy = (first = 3500) => {
  const s = fresh();
  assert.equal(start(s, 4, 1, first, 3, false, 2), "");
  assert.equal(start(s, tang, 3, 3500, 3, false, 4), "");
  return s;
};
test("分兵锁定主副将和人数，军权与粮耗仍按总兵力计算", () => {
  const s = deploy();
  assert.equal(army(s), 25200);
  assert.equal(fieldArmy(s), 7000);
  assert.equal(power(s), power(fresh()));
  assert.equal(food(s), food(fresh()));
  assert.equal(s.grain, 33600);
  assert.equal(s.battle, null);
  assert.equal(s.fronts.length, 2);
  const copy = structuredClone(s);
  assert.ok(start(s, 5, 1, 1200, 3));
  assert.ok(start(s, 5, 2, 1200, 2));
  assert.ok(start(s, 5, 0, 1200, 3));
  assert.ok(start(s, 5, 5, 1200, 3, false, 5));
  assert.ok(start(s, 5, 5, 1200, 3, false, 4));
  assert.ok(start(s, 5, 5, 25300, 3));
  assert.ok(start(s, 5, 5, 1200.5, 3));
  assert.ok(start(s, 4, 5, 1000, 3));
  assert.deepEqual(s, copy);
  assert.ok(valid(s));
});
test("两线按同一日历推进，军报停表，增援换将与撤回精确结算", () => {
  // Smaller vanguard keeps both fronts open at the higher troop ratings.
  const s = deploy(1800);
  advance(s, 30);
  assert.equal(s.day, 3);
  assert.equal(s.unread, 1);
  assert.match(s.reports[0], /辽州/);
  // 禁军战力提高后，野战捷报会先于第二路抵达。
  advance(s, 30);
  assert.equal(s.day, 6);
  assert.match(s.reports[0], /野战告捷/);
  advance(s, 30);
  assert.equal(s.day, 7);
  assert.match(s.reports[0], /润州/);
  assert.ok(s.fronts[0].duration > 0);
  assert.equal(s.fronts[1].duration, 0);
  const spare = army(s),
    total = totalArmy(s),
    other = structuredClone(s.fronts[1]);
  assert.equal(reinforce(s, 4, 6, -1, 500), "");
  assert.equal(army(s), spare - 500);
  assert.equal(totalArmy(s), total);
  assert.ok(reinforce(s, 4, 7, -1, spare));
  assert.ok(command(s, 4, "换将", 3));
  assert.equal(command(s, 4, "换将", 5), "");
  assert.ok(available(s, 1));
  assert.equal(command(s, 4, "方略", 1), "");
  assert.deepEqual(s.fronts[1], other);
  const saved = decode(JSON.stringify(s));
  advance(s, 1);
  advance(saved, 1);
  assert.deepEqual(s, saved);
  assert.ok(s.fronts.every((f) => f.duration > 0));
  const survivors = totalArmy(s);
  assert.equal(redirect(s, 4, -1, false), "");
  assert.ok(redirect(s, 4, -1, false));
  assert.equal(redirect(s, tang, -1, false), "");
  assert.equal(totalArmy(s), survivors);
  for (let i = 0; i < 16; i++) {
    if (s.event) choose(s, 0);
    advance(s, 1);
  }
  assert.equal(totalArmy(s), survivors);
  assert.ok(s.wars[1] && s.wars[3]);
  assert.equal(fieldArmy(s), 0);
  assert.ok(valid(s));
});
test("多国与同国多城并行，议和只撤相应敌境，停战到期可再宣战", () => {
  const s = deploy();
  const other = s.cities.findIndex((c) => c.id === "沁州");
  assert.equal(start(s, other, 5, 1200, 3), "");
  assert.equal(s.fronts.length, 3);
  assert.equal(realms(s).find((r) => r.id === 1)?.relation, "交战中");
  assert.equal(council(s, "和谈", 1), "");
  assert.equal(s.fronts.length, 1);
  assert.equal(s.fronts[0].target, tang);
  assert.equal(totalArmy(s), 270600);
  assert.ok(!s.wars[1] && s.wars[3]);
  assert.ok(declareWar(s, 1));
  assert.equal(reason(s, 4), "停战期内");
  s.day = 60;
  assert.equal(declareWar(s, 1), "");
  assert.ok(valid(s));
});
test("主动宣战后优先遭交战国进攻，出征兵不能重复派去解围", () => {
  const s = fresh();
  declareWar(s, 3);
  s.nextRaid = 1;
  advance(s, 1);
  assert.equal(s.raidOwner, 3);
  assert.equal(s.event, "边关急报");
  const g = deploy();
  g.nextRaid = 1;
  advance(g, 1);
  choose(g, 0);
  assert.equal(g.battle?.start, 25200);
  assert.ok(valid(g));
});
test("驻地不改变军营位置，失守自动迁驻，攻势途中可同时进行亲指战", () => {
  const s = fresh();
  assert.ok(relocate(s, 4));
  assert.equal(relocate(s, 2), "");

  s.cities[4].guards = 8500;
  assert.equal(start(s, 4, 1, 4000, 3), "");
  assert.equal(s.fronts[0].arrival, travel(0, 4));
  assert.equal(start(s, tang, 0, 5000, 2, false, 3), "");
  assert.deepEqual(decode(JSON.stringify(s)), s);
  for (let d = 0; d < 7; d++) advance(s, 1);
  while (!s.battle!.outcome) tick(s);
  closeBattle(s);
  assert.equal(s.fronts.length, 1);
  assert.ok(valid(s));
  s.cities[2].owner = 1;
  check(s);
  assert.equal(s.hq, 0);
  assert.match(s.reports[0], /移驻开封/);
});
test("出征中易帜先归营再整编，旧胜局能继续", () => {
  for (const k of [1, 2]) {
    const s = deploy(),
      g = fresh();
    for (const game of [s, g]) {
      game.trust = 100;
      game.glory = 100;
      game.event = "陈桥驿变";
      assert.equal(choose(game, k), "");
    }
    assert.equal(s.fronts.length, 0);
    assert.equal(army(s), army(g));
    assert.ok(valid(s));
  }
  const s = fresh();
  s.path = "效忠后周";
  s.ending = "周室中兴";
  assert.ok(canContinue(s));
  assert.equal(continueCampaign(s), "");
  check(s);
  assert.equal(s.ending, "");
  s.cities.forEach((c) => (c.owner = s.side));
  check(s);
  assert.equal(s.ending, "天下一统");
  assert.ok(!canContinue(s));
});
test("多线战斗结算只记一次，副将获得战功，归营人数与伤亡一致", () => {
  const s = fresh();
  start(s, 4, 1, 7500, 3, false, 2);
  const b = s.fronts[0];
  for (let i = 0; i < 40 && s.fronts.length; i++) {
    if (s.event) choose(s, 0);
    advance(s, 1);
  }
  assert.equal(b.outcome, "大捷");
  assert.equal(s.cities[4].owner, s.side);
  assert.equal(s.officers[2].merit, 1);
  assert.equal(s.fronts.length, 0);
  assert.equal(army(s), 24700 + sum(b.ours));
  const copy = structuredClone(s);
  finish(s, "大捷", b);
  assert.deepEqual(s, copy);
  assert.ok(valid(s));
});
test("重排后驻地、出发城、目标、主副将保持一致，拒绝重复占用和损坏数据", () => {
  const s = deploy(),
    m = structuredClone(s);
  m.cities.reverse();
  m.officers.reverse();
  const c = (i: number) => m.cities.length - 1 - i,
    o = (i: number) => m.officers.length - 1 - i;
  m.hq = c(m.hq);
  for (const b of m.fronts) {
    b.leader = o(b.leader);
    b.deputy = o(b.deputy);
    b.origin = c(b.origin);
    b.target = c(b.target);
  }
  assert.deepEqual(migrate(m), s);
  for (const bad of [
    { leader: 2 },
    { deputy: 3 },
    { leader: 3 },
    { origin: 4 },
    { stance: -1 },
    { units: [{ source: -1, count: 3500, personal: 6000 }] },
    { ours: [2000, 2000, 2000] },
  ]) {
    assert.throws(
      () =>
        migrate({ ...s, fronts: [{ ...s.fronts[0], ...bad }, s.fronts[1]] }),
      SaveError,
    );
  }
  assert.throws(() => migrate({ ...s, hq: 4 }), SaveError);
  assert.throws(() => migrate({ ...s, unread: 55 }), SaveError);
});
test("前线耗尽预备兵或钱粮时，急报不得透支或替玩家弃城", () => {
  const s = deploy();
  start(s, 5, 5, army(s), 3);
  s.ambush = 2;
  s.event = "边关急报";
  s.money = 700;
  const before = structuredClone(s);
  assert.ok(choose(s, 0));
  assert.ok(choose(s, 1));
  assert.deepEqual(s, before);
  s.event = "诸将夜宴";
  assert.ok(choose(s, 0));
  assert.equal(s.money, 700);
  s.event = "河朔流民";
  s.grain = 600;
  assert.ok(choose(s, 0));
  assert.equal(s.grain, 600);
  assert.ok(valid(s));
});
