import assert from "node:assert/strict";
import test from "node:test";
import {
  advance,
  battleCounts,
  CENTRAL,
  check,
  choose,
  cityTroops,
  finish,
  fresh,
  homeward,
  JOINT,
  payroll,
  PERSONAL,
  post,
  reinforce,
  returnHome,
  rolls,
  royalPost,
  start,
  totalArmy,
  transfer,
  valid,
  type Game,
} from "./game.ts";
import { decode, migrate } from "./migration.ts";

function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
  assert.equal(
    rolls(s).reduce((n, r) => n + r.total, 0),
    totalArmy(s),
  );
}
function next(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const day = s.day;
    advance(s, 1);
    assert.equal(s.day, day + 1);
    verify(s);
  }
}
function deployed() {
  const s = fresh();
  s.story = 3;
  s.nextRaid = 999;
  assert.deepEqual(cityTroops(s, 0), [2200, 30000, 8500]);
  assert.equal(transfer(s, PERSONAL, 1, 1200), "");
  assert.equal(transfer(s, CENTRAL, 1, 5000), "");
  assert.equal(transfer(s, 87, 1, 1000), "");
  assert.deepEqual(cityTroops(s, 0), [1000, 25000, 8500]);
  next(s, 2);
  assert.deepEqual(cityTroops(s, 1), [1200, 5000, 6100]);
  return s;
}
test("开封、洛阳分列三军，分军或合并回京不动城防，全部归营保留行程、军饷及人数", () => {
  for (const scope of ["royal", "guard", "court", "local", "all"] as const) {
    const s = deployed();
    const before = structuredClone(s);
    const plan = homeward(s, scope);
    assert.deepEqual(s, before);
    assert.equal(returnHome(s, scope), "");
    const [p, g, l] = plan.counts;
    assert.deepEqual(cityTroops(s, 1), [1200 - p, 5000 - g, 6100 - l]);
    assert.deepEqual(cityTroops(s, 0), [1000, 25000, 8500]);
    assert.ok(returnHome(s, scope));
    assert.equal(homeward(s, scope).total, 0);
    assert.equal(payroll(s), payroll(fresh()));
    assert.equal(totalArmy(s), 270600);
    next(s, plan.last - s.day);
    assert.deepEqual(cityTroops(s, 0), [1000 + p, 25000 + g, 8500]);
    assert.deepEqual(cityTroops(s, 87), [0, 0, 1300 + l]);
    if (scope === "court") assert.deepEqual([p, g, l], [1200, 5000, 0]);
    if (scope !== "all") assert.equal(returnHome(s, "all"), "");
    next(s, 2);
    for (const id of [0, 1, 87])
      assert.deepEqual(cityTroops(s, id), cityTroops(fresh(), id));
    assert.equal(totalArmy(s), 270600);
  }
});
test("两地城防混编再换防，部分调动后能分别归乡，开封城防不编入禁军", () => {
  const s = deployed();
  assert.equal(transfer(s, 1, 0, 3050), "");
  assert.equal(transfer(s, 0, 87, 800), "");
  next(s, 2);
  assert.deepEqual(s.cities[1].guests, [{ home: 87, count: 500 }]);
  assert.deepEqual(s.cities[0].guests, [
    { home: 87, count: 500 },
    { home: 1, count: 2550 },
  ]);
  assert.equal(homeward(s, "local").total, 4350);
  assert.equal(returnHome(s, "local"), "");
  verify(s);
  next(s, 2);
  assert.deepEqual(cityTroops(s, 0), [1000, 25000, 8500]);
  assert.deepEqual(cityTroops(s, 1), [1200, 5000, 5100]);
  assert.deepEqual(cityTroops(s, 87), [0, 0, 2300]);
  assert.equal(homeward(s, "local").total, 0);
});
test("外驻三军攻城或守城损失一半后，只召回存活士兵，城防仍按原籍分配", () => {
  for (const defending of [false, true]) {
    const s = deployed();
    if (defending) {
      s.ambush = 1;
      s.raidOwner = 1;
      s.event = "边关急报";
      assert.equal(choose(s, 3), "");
    } else {
      assert.equal(
        start(
          s,
          4,
          1,
          [
            { source: royalPost(1), count: 1200 },
            { source: post(1), count: 5000 },
            { source: 1, count: 6100 },
          ],
          3,
        ),
        "",
      );
    }
    const b = s.battle ?? s.fronts[0];
    assert.deepEqual(battleCounts(s, b), [1200, 5000, 6100]);
    b.ours = [1000, 4150, 1000];
    finish(s, defending ? "大捷" : "败退", b);
    verify(s);
    assert.deepEqual(cityTroops(s, 1), [600, 2500, 3050]);
    assert.deepEqual(homeward(s, "all").counts, [600, 2500, 500]);
  }
});
test("普通归营不撤前线，全军撤回包含先行军、后军和援军，重复下令不重置行程", () => {
  const s = deployed();
  assert.equal(
    start(
      s,
      4,
      1,
      [
        { source: 2, count: 2000 },
        { source: royalPost(1), count: 1200 },
        { source: 1, count: 6100 },
      ],
      3,
      false,
      2,
      JOINT,
      "先到先战",
    ),
    "",
  );
  assert.equal(reinforce(s, 4, 3, post(1), 2000), "");
  assert.equal(returnHome(s, "all"), "");
  assert.equal(s.fronts.length, 1);
  assert.equal(s.fronts[0].pending.length, 2);
  assert.equal(s.moves.length, 2);
  next(s, 1);
  const plan = homeward(s, "all", true);
  assert.deepEqual(plan.counts, [1200, 2000, 8100]);
  assert.equal(returnHome(s, "all", true), "");
  assert.equal(s.fronts.length, 0);
  assert.ok(s.moves.every((m) => m.kind === "回营"));
  assert.deepEqual(s.moves.flatMap((m) => m.officers).sort(), [1, 2, 3]);
  verify(s);
  const ordered = structuredClone(s);
  assert.ok(returnHome(s, "all", true));
  assert.deepEqual(s, ordered);
  next(s, plan.last - s.day);
  assert.equal(s.moves.length, 0);
  assert.equal(totalArmy(s), 270600);
  for (const id of [0, 1, 2, 87])
    assert.deepEqual(cityTroops(s, id), cityTroops(fresh(), id));
});
test("原驻地已失守则留驻，途中失守转至京师，收复后仍可重新归营", () => {
  for (const marching of [true, false]) {
    const s = deployed();
    if (marching) assert.equal(returnHome(s, "local"), "");
    s.cities[87].owner = 1;
    check(s);
    next(s, 4);
    assert.equal(homeward(s, "local").blocked, 1000);
    assert.ok(returnHome(s, "local"));
    assert.equal(s.regular, 25000);
    assert.deepEqual(s.cities[marching ? 0 : 1].guests, [
      { home: 87, count: 1000 },
    ]);
    s.cities[87].owner = s.side;
    check(s);
    assert.equal(returnHome(s, "local"), "");
    next(s, 2);
    assert.deepEqual(cityTroops(s, 87), [0, 0, 2300]);
  }
});
test("换防兵原驻地随城市标识迁移，拒绝人数超限、重复或错误原驻地", () => {
  const s = deployed();
  assert.equal(transfer(s, 1, 0, 3050), "");
  const old = structuredClone(s);
  [old.cities[2], old.cities[87]] = [old.cities[87], old.cities[2]];
  old.cities[1].guests[0].home = 2;
  old.moves[0].units[0].guests![0].home = 2;
  assert.deepEqual(migrate(old), s);
  for (const rows of [
    [{ home: 87, count: 9999 }],
    [
      { home: 87, count: 30 },
      { home: 87, count: 30 },
    ],
    [{ home: 1, count: 30 }],
    [{ home: 999, count: 30 }],
  ]) {
    const bad = structuredClone(s);
    bad.cities[1].guests = rows;
    assert.throws(() => migrate(bad));
    const invalid = structuredClone(s);
    invalid.moves[0].units[0].guests = rows;
    assert.throws(() => migrate(invalid));
  }
});
