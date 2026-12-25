import test from "node:test";
import assert from "node:assert/strict";
import {
  CENTRAL,
  PERSONAL,
  JOINT,
  advance,
  available,
  battleCounts,
  combatRating,
  council,
  fieldArmy,
  finish,
  fresh,
  moveCount,
  payroll,
  power,
  readyCount,
  reason,
  redirect,
  reinforce,
  rolls,
  start,
  sum,
  totalArmy,
  travel,
  valid,
  type Game,
} from "./game.ts";
import { decode, migrate, SaveError } from "./migration.ts";

const columns = [
  { source: CENTRAL, count: 2000 },
  { source: PERSONAL, count: 1000 },
  { source: 2, count: 500 },
  { source: 1, count: 1500 },
];
function dispatch(mode = 3) {
  const s = fresh();
  assert.equal(start(s, 4, 1, columns, mode, false, 2), "");
  return s;
}
function next(s: Game) {
  advance(s, 1);
  assert.deepEqual(decode(JSON.stringify(s)), s);
}
test("四营同令，单扣粮草、主副将和各营人数，先到待命，最远军营抵达后合兵", () => {
  const s = dispatch(),
    b = s.fronts[0];
  assert.equal(s.fronts.length, 1);
  assert.deepEqual(
    [s.grain, s.personal, s.regular, s.cities[2].guards, s.cities[1].guards],
    [34800, 1200, 28000, 3300, 3600],
  );
  assert.equal(b.start, 5000);
  assert.equal(b.arrival, 4);
  assert.deepEqual(
    b.routes.map((r) => r.arrival),
    [3, 3, 2, 4],
  );
  assert.deepEqual(battleCounts(s, b), [1000, 2000, 2000]);
  assert.equal(combatRating(battleCounts(s, b)), 118);
  assert.equal(fieldArmy(s), 5000);
  assert.equal(totalArmy(s), 270600);
  assert.equal(payroll(s), payroll(fresh()));
  assert.equal(power(s), power(fresh()));
  assert.ok(!available(s, 1) && !available(s, 2));
  for (const n of [500, 3500, 5000]) {
    advance(s, 30);
    assert.equal(readyCount(s, b), n);
    assert.equal(b.duration, 0);
    assert.equal(sum(b.ours), 5000);
    assert.deepEqual(migrate(s), s);
  }
  assert.equal(s.day, 4);
  assert.match(s.reports[0], /会齐/);
  next(s);
  assert.ok(b.duration > 0);
});
test("亲指、观战和委任均等待全部兵源到齐，部分抵达时读档不影响会师", () => {
  for (const mode of [0, 1, 2]) {
    let s = dispatch(mode);
    for (let d = 1; d < 4; d++) {
      next(s);
      s = migrate(s);
      assert.equal(s.battle, null);
    }
    next(s);
    assert.equal(s.battle?.mode, mode);
    assert.equal(s.fronts.length, 0);
    assert.equal(s.battle?.start, 5000);
    assert.equal(fieldArmy(s), 5000);
    s.battle!.ours = [500, 1500, 500];
    finish(s, "败退");
    assert.equal(fieldArmy(s), 0);
    assert.equal(totalArmy(s), 268100);
    assert.deepEqual(
      [s.personal, s.regular, s.cities[1].guards, s.cities[2].guards],
      [1700, 29000, 4350, 3550],
    );
    assert.deepEqual(migrate(s), s);
  }
});
test("各营可少于千人，合计不足、重复来源、合兵与京师重叠、越额或敌军均不扣款", () => {
  const s = fresh();
  s.personal = 200;
  s.regular = 300;
  for (const c of s.cities) if (c.owner === s.side) c.guards = 0;
  s.cities[1].guards = 250;
  s.cities[2].guards = 250;
  assert.equal(reason(s, 4), "");
  const exact = [
    { source: PERSONAL, count: 200 },
    { source: CENTRAL, count: 300 },
    { source: 1, count: 250 },
    { source: 2, count: 250 },
  ];
  const before = structuredClone(s);
  for (const bad of [
    [],
    exact.slice(1),
    [...exact, exact[0]],
    ...[JOINT, CENTRAL, 4, -4, 1000, 1.5].map((source) => [
      ...exact,
      { source, count: 1 },
    ]),
    ...[0, 1.5, 251, NaN].map((count) => [
      ...exact.slice(0, 3),
      { source: 2, count },
    ]),
  ]) {
    assert.ok(start(s, 4, 1, bad, 3));
    assert.deepEqual(s, before);
  }
  assert.equal(start(s, 4, 1, exact, 3), "");
  assert.equal(fieldArmy(s), 1000);
  assert.match(reason(s, 5), /合计不足/);
  assert.ok(valid(s));
});
test("多营援军等齐后一次会师，先到的外援不提前并入，战功与兵种分摊正确", () => {
  const s = dispatch();
  assert.equal(
    reinforce(s, 4, 3, [
      { source: PERSONAL, count: 500 },
      { source: 2, count: 800 },
    ]),
    "",
  );
  const before = structuredClone(s);
  assert.ok(reinforce(s, 4, 3, columns));
  assert.ok(reinforce(s, 4, 4, [...columns, { source: 7, count: 99999 }]));
  assert.deepEqual(s, before);
  assert.equal(s.grain, 34500);
  assert.equal(fieldArmy(s), 6300);
  for (let d = 1; d < 4; d++) {
    next(s);
    assert.equal(s.fronts[0].start, 5000);
  }
  next(s);
  const b = s.fronts[0];
  assert.deepEqual(b.support, [3]);
  assert.equal(b.spent, 1500);
  assert.equal(b.start, 6300);
  assert.deepEqual(battleCounts(s, b), [1500, 2000, 2800]);
  assert.equal(s.moves.length, 0);
  finish(s, "大捷", b);
  assert.equal(s.officers[3].merit, 1);
  assert.equal(s.personal, 2200);
  assert.equal(s.cities[2].guards, 3800);
  assert.equal(totalArmy(s), 271100);
});
test("会师前撤往洛阳按各营当前位置改道，休整完成后只入账一次", () => {
  const s = dispatch();
  s.story = 3;
  next(s);
  next(s);
  assert.equal(redirect(s, 4, 1, false), "");
  const retreat = s.moves[0];
  assert.equal(retreat.routes.length, 4);
  assert.equal(retreat.routes[2].origin, 4);
  assert.equal(retreat.routes[2].arrival, s.day + travel(4, 1));
  assert.equal(
    retreat.arrival,
    Math.max(...retreat.routes.map((r) => r.arrival)),
  );
  assert.equal(moveCount(retreat), 5000);
  while (s.moves.length) {
    assert.ok(!available(s, 1));
    next(s);
    assert.ok(s.day < 20);
  }
  assert.equal(s.cities[1].guards, 5600);
  assert.equal(s.cities[1].royal, 1000);
  assert.equal(s.cities[1].imperial, 2000);
  assert.equal(totalArmy(s), 270600);
  assert.ok(available(s, 1) && available(s, 2));
});
test("途中转援另一战场保留营籍，议和后在途各营分别折返", () => {
  const s = dispatch();
  s.story = 3;
  const target = s.cities.findIndex((c) => c.name === "润州");
  start(s, target, 3, 3500, 3);
  next(s);
  next(s);
  assert.equal(redirect(s, 4, target, true), "");
  assert.equal(s.moves[0].routes.length, 4);
  assert.equal(s.moves[0].kind, "转援");
  next(s);
  assert.equal(council(s, "和谈", 3), "");
  assert.ok(!available(s, 1));
  assert.equal(s.moves.length, 4);
  while (s.moves.length) {
    next(s);
    assert.ok(s.day < 30);
  }
  assert.deepEqual(rolls(s), rolls(fresh()));
  assert.deepEqual(
    s.cities.map((c) => (c.owner === s.side ? c.guards : 0)),
    fresh().cities.map((c) => (c.owner === 0 ? c.guards : 0)),
  );
  assert.ok(available(s, 1) && available(s, 2));
});
test("多营行军引用按稳定 ID 重排，拒绝残缺日程与非法到达日", () => {
  const s = dispatch();
  reinforce(s, 4, 3, [
    { source: 2, count: 500 },
    { source: 1, count: 100 },
  ]);
  const m = structuredClone(s);
  m.cities.reverse();
  const reverse = (i: number) => m.cities.length - 1 - i;
  m.hq = reverse(m.hq);
  for (const f of [...m.fronts, ...m.moves]) {
    f.origin = reverse(f.origin);
    f.target = reverse(f.target);
    for (const u of f.units) if (u.source >= 0) u.source = reverse(u.source);
    for (const r of f.routes) r.origin = reverse(r.origin);
  }
  assert.deepEqual(migrate(m), s);
  for (const modify of [
    (g: Game) => g.fronts[0].routes.pop(),
    (g: Game) => (g.fronts[0].routes[0].arrival = -1),
    (g: Game) => (g.moves[0].routes[1].origin = 9999),
  ]) {
    const bad = structuredClone(s);
    modify(bad);
    assert.throws(() => migrate(bad), SaveError);
  }
});
