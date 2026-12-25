import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  post,
  army,
  battleCounts,
  localArmy,
  totalArmy,
  fieldArmy,
  advance,
  available,
  transfer,
  travel,
  reinforce,
  redirect,
  start,
  finish,
  fresh,
  choose,
  relocate,
  delegate,
  council,
  command,
  valid,
  check,
  sum,
  tick,
  type Game,
} from "./game.ts";
import { decode, migrate, SaveError } from "./migration.ts";
const city = (name: string) => fresh().cities.findIndex((c) => c.name === name);
const wei = city("卫州"),
  run = city("润州");
function days(s: Game, n: number) {
  while (n-- > 0) {
    assert.ok(!s.event && !s.battle && !s.ending);
    advance(s, 1);
    assert.deepEqual(decode(JSON.stringify(s)), s);
  }
}
test("禁军、京师守军和地方驻军分别核算，洛阳调卫州途中读档不重发", () => {
  const s = fresh();
  assert.deepEqual(
    [army(s), localArmy(s), totalArmy(s)],
    [32200, 238400, 270600],
  );
  assert.equal(transfer(s, 1, wei, 2000), "");
  assert.deepEqual(
    [s.cities[1].guards, s.cities[wei].guards, fieldArmy(s)],
    [3100, 2300, 2000],
  );
  const before = structuredClone(s);
  for (const args of [
    [1, wei, 3101],
    [1, 1, 1],
    [1, 4, 1],
    [4, 0, 1],
    [1, 0, 0],
    [1, 0, 1.2],
  ])
    assert.ok(transfer(s, args[0], args[1], args[2]));
  assert.deepEqual(s, before);
  days(s, 1);
  const g = migrate(s);
  days(g, 1);
  assert.equal(g.cities[wei].guards, 4300);
  assert.equal(g.moves.length, 0);
  assert.ok(transfer(g, -1, 0, 2000));
  assert.equal(transfer(g, -1, 1, 2000), "");
  assert.equal(g.personal, 2200);
  days(g, 2);
  assert.equal(g.cities[0].guards, 8500);
  assert.equal(g.cities[1].imperial, 2000);
  assert.equal(transfer(g, post(1), -1, 2000), "");
  days(g, 2);
  assert.equal(g.cities[1].imperial, 0);
  assert.equal(army(g), 32200);
  assert.equal(totalArmy(g), 270600);
});
test("移驻不会移动禁军，三种单场模式和分路都从所选城起行", () => {
  for (const mode of [0, 1, 2, 3]) {
    for (const src of [2, -1, 7]) {
      const s = fresh();
      relocate(s, 2);
      const from = src < 0 ? 0 : src;
      assert.equal(start(s, 4, 1, 1800, mode, false, -1, src), "");
      assert.equal(s.fronts[0].origin, from);
      assert.equal(s.fronts[0].arrival, travel(from, 4));
      assert.equal(totalArmy(s), 270600);
      days(s, travel(from, 4));
      assert.equal(!!s.battle, mode !== 3);
      if (s.battle) assert.equal(delegate(s), "");
      assert.equal(s.fronts[0].duration, 0);
      assert.equal(totalArmy(s), 270600);
      assert.ok(valid(s));
    }
  }
  assert.ok(travel(2, 4) < travel(0, 4) && travel(0, 4) < travel(7, 4));
});
test("禁军用尽仍可调地方军，援军先到等待主力，战胜后归建、战功只结算一次", () => {
  const s = fresh();
  s.personal = s.regular = 0;
  const before = totalArmy(s);
  assert.equal(start(s, 4, 1, 4000, 3, false, 2, 0), "");
  assert.equal(reinforce(s, 4, 3, 2, 2000), "");
  assert.ok(reinforce(s, 4, 3, 2, 500));
  assert.ok(reinforce(s, 4, 2, 1, 500));
  assert.equal(s.grain, 34500);
  assert.ok(!available(s, 3));
  days(s, 2);
  assert.equal(sum(s.fronts[0].ours), 4000);
  days(s, 1);
  const b = s.fronts[0];
  assert.equal(sum(b.ours), 6000);
  assert.equal(totalArmy(s), before);
  assert.deepEqual(b.support, [3]);
  assert.ok(!available(s, 3));
  b.ours = [1000, 2000, 1500];
  finish(s, "大捷", b);
  finish(s, "大捷", b);
  assert.equal(s.officers[3].merit, 1);
  assert.equal(s.cities[0].guards, 7500);
  assert.equal(s.cities[2].guards, 3300);
  assert.equal(army(s), 0);
  assert.equal(totalArmy(s), before - 1500 + 500);
  assert.ok(available(s, 3));
});
test("前线转援携带全部余部与主副将，抵达后归入友军，撤往洛阳休整三日", () => {
  const s = fresh();
  s.story = 3;
  start(s, 4, 1, 3600, 3, false, 2, 2);
  start(s, run, 3, 6500, 3, false, 4);
  command(s, run, "方略", 2);
  days(s, 3);
  const left = sum(s.fronts[0].ours),
    total = totalArmy(s);
  assert.ok(left < 3600);
  assert.ok(redirect(s, 4, 4, true));
  assert.ok(redirect(s, 4, run, false));
  assert.equal(redirect(s, 4, run, true), "");
  assert.equal(totalArmy(s), total);
  assert.ok(!available(s, 1) && !available(s, 2));
  const b = s.fronts[0];
  days(s, Math.max(b.arrival, s.moves[0].arrival) - s.day);
  assert.deepEqual(b.support, [1, 2]);
  assert.equal(b.start, 6500 + left);
  const [royal, imperial] = battleCounts(s, b);
  const survivors = sum(b.ours),
    before = totalArmy(s);
  assert.equal(redirect(s, run, 1, false), "");
  days(s, s.moves[0].arrival - s.day);
  assert.equal(s.moves[0].kind, "休整");
  assert.equal(s.cities[1].guards, 5100);
  days(s, 2);
  for (const i of [1, 2, 3, 4]) assert.ok(!available(s, i));
  days(s, 1);
  assert.ok(imperial > 0);
  assert.equal(s.cities[1].imperial, imperial);
  assert.equal(s.cities[1].royal, royal);
  assert.equal(s.cities[1].guards, 5100 + survivors - imperial - royal);
  assert.equal(totalArmy(s), before);
  for (const i of [1, 2, 3, 4]) assert.ok(available(s, i));
});
test("议和或战事结束时援军折返，目的地失守时调防军返回，陈桥改旗清理旧调令", () => {
  const s = fresh();
  start(s, 4, 1, 5000, 3);
  reinforce(s, 4, 2, 7, 2000);
  transfer(s, 1, wei, 500);
  days(s, 1);
  s.cities[wei].owner = 1;
  check(s);
  council(s, "和谈", 1);
  days(s, 5);
  assert.equal(s.moves.length, 0);
  assert.equal(totalArmy(s), 270600 - 2300);
  assert.equal(s.cities[1].guards, 5100);
  transfer(s, 1, 2, 1000);
  s.event = "陈桥驿变";
  assert.equal(choose(s, 2), "");
  assert.equal(s.moves.length, 0);
  assert.equal(s.cities[1].guards, 5100);
  assert.ok(valid(s));
});
test("单场指挥进行中仍有援军在路上，调度后可以回到舆图会师", () => {
  const s = fresh();
  start(s, 4, 1, 3200, 0, false, -1, 2);
  reinforce(s, 4, 2, 0, 2600);
  days(s, 2);
  tick(s);
  const g = migrate(s);
  assert.equal(delegate(g), "");
  days(g, 1);
  assert.equal(g.fronts[0].support[0], 2);
  assert.equal(g.fronts[0].start, 5800);
});
test("边关驻军迎战不重复扣禁军，主帅在外由空闲将领接替", () => {
  const s = fresh();
  start(s, 4, 0, 5000, 0);
  s.ambush = 1;
  s.event = "边关急报";
  s.raidOwner = 1;
  assert.equal(choose(s, 3), "");
  assert.equal(s.battle!.start, 5100);
  assert.equal(s.battle!.leader, 1);
  tick(s);
  finish(s, "大捷");
  assert.equal(s.cities[1].guards, sum(s.battle!.ours));
  assert.equal(army(s), 27200);
  assert.ok(valid(s));
});
test("V4在外军已扣兵，V5保留原出发地、余部及到达日，新调令按ID重绑，拒绝重复将领", () => {
  const raw = JSON.parse(
    readFileSync(new URL("./fixtures/v4-fronts.json", import.meta.url), "utf8"),
  );
  const s = migrate(raw);
  assert.equal(army(s), 900);
  assert.equal(fieldArmy(s), 7776);
  assert.equal(s.fronts[0].arrival, raw.fronts[0].arrival);
  assert.equal(s.fronts[0].units[0].source, -1);
  assert.equal(reinforce(s, 4, 5, 1, 1000), "");
  assert.equal(transfer(s, 1, wei, 500), "");
  const m = structuredClone(s),
    c = (i: number) => m.cities.length - 1 - i,
    o = (i: number) => m.officers.length - 1 - i;
  m.cities.reverse();
  m.officers.reverse();
  m.hq = c(m.hq);
  for (const b of m.fronts) {
    b.target = c(b.target);
    b.origin = c(b.origin);
    b.leader = o(b.leader);
    b.deputy = o(b.deputy);
  }
  for (const v of m.moves) {
    v.origin = c(v.origin);
    v.target = c(v.target);
    v.officers = v.officers.map(o);
    v.units[0].source = c(v.units[0].source);
  }
  assert.deepEqual(migrate(m), s);
  for (const bad of [
    { officers: [1] },
    { officers: [5, 5] },
    { units: [] },
    { target: wei },
    { arrival: -1 },
  ]) {
    assert.throws(
      () => migrate({ ...s, moves: [{ ...s.moves[0], ...bad }] }),
      SaveError,
    );
  }
});
