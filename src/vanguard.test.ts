import { newAnnals } from "./annals.ts";
import { newFiscal } from "./accounts.ts";
import { begin } from "./war.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CENTRAL,
  PERSONAL,
  JOINT,
  advance,
  battleCounts,
  council,
  delegate,
  fieldArmy,
  finish,
  fresh,
  isFront,
  moveCount,
  payroll,
  pendingCount,
  power,
  redirect,
  redirectPlan,
  reinforce,
  rolls,
  start,
  sum,
  tick,
  totalArmy,
  valid,
  type Game,
} from "./game.ts";
import { migrate, decode } from "./migration.ts";

function march(mode = 3, first = 3000) {
  const s = fresh();
  const camps = [
    { source: CENTRAL, count: 2000 },
    { source: 1, count: 1500 },
    { source: 2, count: first },
    { source: PERSONAL, count: 1000 },
  ];
  assert.equal(start(s, 4, 1, camps, mode, false, 2, JOINT, "先到先战"), "");
  return s;
}
function roundtrip(s: Game) {
  const next = decode(JSON.stringify(s));
  assert.deepEqual(next, s);
  return next;
}
test("辽州先到先战，三批分别于第 2、3、4 日参战，在途照常计饷，伤亡只记实际参战者", () => {
  const s = march(),
    b = s.fronts[0];
  assert.equal(s.grain, 34800);
  assert.equal(fieldArmy(s), 7500);
  assert.equal(power(s), power(fresh()));
  assert.equal(payroll(s), payroll(fresh()));
  assert.deepEqual(
    rolls(s).map((r) => r.away),
    [1000, 2000, 4500],
  );
  advance(s, 1);
  assert.equal(b.duration, 0);
  roundtrip(s);
  for (const [day, joined] of [
    [2, 3000],
    [3, 6000],
    [4, 7500],
  ]) {
    advance(s, 10);
    assert.equal(s.day, day);
    assert.ok(b.duration > 0);
    assert.equal(b.start, joined);
    assert.equal(pendingCount(b), 7500 - joined);
    assert.equal(fieldArmy(s), sum(b.ours) + 7500 - joined);
    assert.equal(totalArmy(s), totalArmy(fresh()) - (b.start - sum(b.ours)));
    assert.equal(sum(rolls(s).map((r) => r.away)), fieldArmy(s));
    if (day === 2) {
      assert.deepEqual(battleCounts(s, b), [0, 0, sum(b.ours)]);
      assert.ok(sum(b.ours) < 3000);
    }
    roundtrip(s);
  }
  assert.ok(s.reports.some((t) => t.includes("共 3,000 人参战")));
  assert.ok(s.reports.some((t) => t.includes("各营已全部参战")));
});
test("亲指、观战、委任均按两刻一日接应后军，同日抵达的亲军和禁军同时投入", () => {
  for (const mode of [0, 1, 2]) {
    let s = march(mode);
    advance(s, 10);
    assert.equal(s.day, 2);
    tick(s);
    s = roundtrip(s);
    const b = s.battle!;
    assert.ok(isFront(b));
    assert.equal(b.start, 3000);
    tick(s);
    assert.equal(b.start, 6000);
    assert.deepEqual(battleCounts(s, b).slice(0, 2), [1000, 2000]);
    assert.equal(b.units[0].count, sum(b.ours) - 3000);
    assert.equal(pendingCount(b), 1500);
    tick(s);
    tick(s);
    assert.equal(b.start, 7500);
    assert.equal(s.day, 2);
    assert.equal(pendingCount(b), 0);
    assert.equal(fieldArmy(s), sum(b.ours));
    roundtrip(s);
  }
});
test("调度沿用后军的剩余行程，另派增援不重复结算", () => {
  const s = march(0);
  advance(s, 2);
  tick(s);
  tick(s);
  assert.equal(delegate(s), "");
  const b = s.fronts[0];
  assert.equal(pendingCount(b), 1500);
  assert.equal(reinforce(s, 4, 3, 2, 500), "");
  advance(s, 1);
  assert.equal(b.start, 7500);
  assert.equal(b.pending.length, 0);
  advance(s, 1);
  assert.equal(b.start, 8000);
  assert.deepEqual(b.support, [3]);
  roundtrip(s);
});
test("出发前后改道，所有后军跟随军令，原战场的伤亡不重复扣除", () => {
  for (const aid of [false, true]) {
    for (const days of [0, 2, 3]) {
      const s = march();
      if (aid) assert.equal(start(s, 5, 3, 6000, 3), "");
      advance(s, days);
      const b = s.fronts[0],
        n = sum(b.ours) + pendingCount(b),
        dest = aid ? 5 : 0;
      const routes = redirectPlan(s, b, dest),
        total = totalArmy(s);
      assert.equal(redirect(s, 4, dest, aid), "");
      assert.equal(moveCount(s.moves[0]), n);
      assert.equal(totalArmy(s), total);
      assert.deepEqual(s.moves[0].routes, routes);
      assert.equal(routes.length, 4);
      assert.deepEqual(s.moves[0].officers, [1, 2]);
      roundtrip(s);
    }
  }
});
test("不足千人的先锋可出战，提前败退或获胜，未到各营完整折返", () => {
  for (const result of ["大捷", "败退"]) {
    const s = march(0, 500);
    advance(s, 2);
    roundtrip(s);
    const b = s.battle!;
    b.ours = [50, 100, 50];
    finish(s, result);
    assert.equal(s.moves.length, 3);
    assert.ok(s.moves.every((m) => m.kind === "回营" && !m.officers.length));
    assert.equal(fieldArmy(s), 4500);
    assert.equal(
      totalArmy(s),
      totalArmy(fresh()) - 300 + (result === "大捷" ? 500 : 0),
    );
    assert.equal(b.start, 500);
    assert.ok(b.notes.some((t) => t.includes("4,500 人未参战")));
    roundtrip(s);
    s.battle = null;
    for (let i = 0; i < 6 && s.moves.length; i++) advance(s, 1);
    assert.deepEqual(
      [s.personal, s.regular, s.cities[1].guards],
      [2200, 30000, 5100],
    );
    assert.equal(fieldArmy(s), 0);
    roundtrip(s);
  }
});
test("议和与提前溃败均不让在途各营进入下一场战斗", () => {
  const s = march(3, 1);
  advance(s, 2);
  assert.equal(s.fronts.length, 0);
  assert.equal(fieldArmy(s), 4500);
  // The first expedition’s officers may still be in enemy custody.
  assert.equal(start(s, 4, 3, 3000, 3), "");
  advance(s, 1);
  assert.equal(s.fronts[0].start, 3000);
  roundtrip(s);
  const peace = march();
  advance(peace, 2);
  const n = totalArmy(peace);
  assert.equal(council(peace, "和谈", peace.cities[4].owner), "");
  assert.equal(fieldArmy(peace), 4500);
  assert.equal(totalArmy(peace), n);
  roundtrip(peace);
});
test("旧档部分抵达仍按原计划会齐，旧版单场战斗继续，拒绝损坏的后军数据", () => {
  const raw = JSON.parse(
    readFileSync(new URL("./fixtures/v7-muster.json", import.meta.url), "utf8"),
  );
  const s = migrate(raw);
  const b = s.fronts[0];
  assert.equal(b.timing, "会齐再战");
  assert.deepEqual(b.routes, raw.fronts[0].routes);
  advance(s, 1);
  advance(s, 1);
  assert.equal(b.duration, 0);
  assert.equal(b.start, 5000);
  const old = fresh();
  start(old, 4, 1, 3000, 0);
  advance(old, 3);
  tick(old);
  const { timing, pending, ahead, ...legacy } = old.battle as any;
  assert.deepEqual(
    migrate({
      ...old,
      wars: old.wars.slice(0, 11),
      truce: old.truce.slice(0, 11),
      version: 7,
      points: 4,
      battle: legacy,
    }),
    {
      ...old,
      annals: newAnnals(),
      fiscal: newFiscal(), // No accounts or annals existed in V7.
      difficulty: 1,
      conflicts: [begin(1, old.day, 10, true)],
    },
  );
  const bad = march();
  bad.fronts[0].pending[0].arrival = 1;
  assert.equal(valid(bad), false);
  assert.throws(() => migrate(bad));
});
