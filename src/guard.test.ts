import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  advance,
  battleCounts,
  campName,
  CENTRAL,
  check,
  choose,
  cityDefense,
  configureGuard,
  enact,
  fieldArmy,
  finish,
  fresh,
  guardDraft,
  guardSlots,
  JOINT,
  payroll,
  plan,
  post,
  posted,
  rations,
  redirect,
  reinforce,
  rolls,
  start,
  station,
  strength,
  totalArmy,
  transfer,
  travel,
  valid,
  type Game,
} from "./game.ts";
import { decode, migrate } from "./migration.ts";
import { realms } from "./realms.ts";
const order = { kind: 3, scope: "全国", tier: 1, limit: 5 } as const;
function next(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const day = s.day;
    advance(s, 1);
    assert.equal(s.day, day + 1);
    assert.ok(valid(s));
    assert.deepEqual(decode(JSON.stringify(s)), s);
    assert.equal(
      rolls(s).reduce((t, r) => t + r.total, 0),
      totalArmy(s),
    );
  }
}
function deployed() {
  const s = fresh();
  s.story = 3;
  assert.equal(transfer(s, CENTRAL, 1, 5000), "");
  next(s, 2);
  return s;
}
test("开封禁军调至洛阳、卫州再回京，驻军独立，战力、军饷、粮耗和全国兵力不变", () => {
  const s = deployed(),
    before = fresh();
  const verify = () => {
    assert.equal(totalArmy(s), 270600);
    assert.equal(rolls(s)[1].total, 30000);
    assert.equal(payroll(s), payroll(before));
    assert.equal(rations(s), rations(before));
    assert.equal(realms(s)[0].mobile! + fieldArmy(s), 32200);
  };
  verify();
  assert.equal(s.regular, 25000);
  assert.equal(s.cities[1].guards, 5100);
  assert.equal(cityDefense(s, 1), 10100);
  assert.equal(campName(s, post(1)), "洛阳禁军");
  assert.equal(transfer(s, post(1), 87, 5000), "");
  verify();
  next(s, travel(1, 87));
  verify();
  assert.equal(strength(s, post(87)), 5000);
  assert.equal(s.cities[87].guards, 2300);
  assert.equal(transfer(s, post(87), CENTRAL, 5000), "");
  next(s, travel(87, 0));
  verify();
  assert.equal(s.regular, 30000);
  assert.equal(posted(s), 0);
});
test("外驻禁军与同城驻军合征，按所在地行军，增援合兵后各归原营", () => {
  const s = deployed();
  const mixed = [
    { source: post(1), count: 2000 },
    { source: 1, count: 2000 },
  ];
  assert.equal(start(s, 4, 1, mixed, 3), "");
  const b = s.fronts[0];
  assert.equal(b.arrival, s.day + travel(1, 4));
  assert.deepEqual(battleCounts(s, b), [0, 2000, 2000]);
  assert.equal(reinforce(s, 4, 2, post(1), 1000), "");
  next(s, 4);
  assert.deepEqual(battleCounts(s, b), [0, 3000, 2000]);
  b.ours = [600, 1300, 600];
  finish(s, "败退", b);
  assert.equal(s.cities[1].imperial, 3500);
  assert.equal(s.cities[1].guards, 4100);
  assert.equal(s.regular, 25000);
  assert.equal(rolls(s)[1].total, 28500);
  assert.ok(valid(s));
});
test("分批参战的后军含外驻禁军，升级读档和提前撤军仍保留原军种", () => {
  const s = deployed();
  configureGuard(s, 30000, true);
  assert.equal(
    start(
      s,
      4,
      1,
      [
        { source: 2, count: 2500 },
        { source: post(1), count: 3000 },
      ],
      3,
      false,
      2,
      JOINT,
      "先到先战",
    ),
    "",
  );
  assert.equal(guardSlots(s).room, 0);
  next(s, 2);
  assert.equal(rolls(s)[1].away, 3000);
  assert.equal(redirect(s, 4, 87, false), "");
  while (s.moves.length) next(s, 1);
  assert.equal(s.cities[87].imperial, 3000);
  assert.equal(rolls(s)[1].total, 30000);
  assert.equal(s.cities[1].imperial, 2000);
});
test("外驻禁军协同守城，战损按军种分摊，失城余部返京", () => {
  for (const outcome of ["大捷", "败退"]) {
    const s = deployed();
    s.ambush = 1;
    s.raidOwner = 1;
    s.event = "边关急报";
    assert.equal(choose(s, 3), "");
    assert.deepEqual(battleCounts(s, s.battle!), [0, 5000, 5100]);
    s.battle!.ours = [1000, 3050, 1000];
    finish(s, outcome);
    assert.equal(rolls(s)[1].total, 27500);
    assert.equal(posted(s), outcome === "大捷" ? 2500 : 0);
    if (outcome === "大捷") assert.equal(s.cities[1].guards, 2550);
    assert.deepEqual(migrate(s), s);
  }
});
test("外驻地失守、调防目的地失守、京师移驻时兵员不会丢失或重复", () => {
  const s = deployed();
  transfer(s, post(1), 87, 2500);
  s.cities[87].owner = 1;
  check(s);
  next(s, 4);
  assert.equal(s.cities[1].imperial, 5000);
  s.cities[0].owner = 1;
  check(s);
  assert.equal(s.regular, 30000);
  assert.equal(s.cities[1].imperial, 0);
  assert.ok(valid(s));
});
test("每旬补员，禁军仅剩 5 人时按 800 人一批恢复，尾批按实际人数计费，满编停止", () => {
  const s = fresh();
  s.story = 3;
  s.regular = 5;
  const off = structuredClone(s);
  assert.equal(configureGuard(s, 1000, true), "");
  next(s, 9);
  assert.equal(s.regular, 5);
  next(s, 1);
  next(off, 10);
  assert.equal(s.regular, 805);
  assert.equal(off.money - s.money, 900);
  assert.equal(off.cities[0].pop - s.cities[0].pop, 800);
  assert.equal(s.points, 100);
  assert.deepEqual(guardDraft(s), { count: 195, cost: 220, reason: "" });
  next(s, 10);
  assert.equal(s.regular, 1000);
  next(s, 10);
  assert.equal(s.regular, 1000);
  configureGuard(s, 500, true);
  next(s, 10);
  assert.equal(s.regular, 1000);
  assert.ok(enact(s, order));
  assert.ok(transfer(s, 1, CENTRAL, 100));
});
test("欠饷、低人口、钱粮不足暂停补员，关闭后停止，无效上限不得修改存档", () => {
  const s = fresh();
  s.story = 3;
  for (const n of [-1, 2.5, NaN, 1e10]) assert.ok(configureGuard(s, n, true));
  assert.equal(s.autoGuard, false);
  assert.equal(s.guardLimit, 50000);
  configureGuard(s, 35000, true);
  s.money = 0;
  s.arrears = 50000;
  next(s, 10);
  assert.equal(s.regular, 30000);
  assert.match(guardDraft(s).reason, /欠饷/);
  s.arrears = 0;
  assert.match(guardDraft(s).reason, /府库/);
  s.money = 5000;
  s.grain = 0;
  assert.match(guardDraft(s).reason, /军粮/);
  s.grain = 20000;
  s.cities[0].pop = 1000;
  next(s, 10);
  assert.equal(s.regular, 30000);
  s.cities[0].pop = 10000;
  next(s, 10);
  assert.equal(s.regular, 30800);
  configureGuard(s, 35000, false);
  next(s, 10);
  assert.equal(s.regular, 30800);
});
test("手动招募与在途调入共用空额，最后一城只征所需人数", () => {
  const s = deployed();
  configureGuard(s, 32001, true);
  assert.equal(transfer(s, 1, CENTRAL, 1000), "");
  assert.ok(transfer(s, 1, CENTRAL, 1100));
  const p = plan(s, order);
  assert.equal(p.ids.length, 2);
  assert.equal(p.recruits, 1001);
  assert.equal(p.money, -1127);
  const before = s.cities[p.ids[1]].pop;
  assert.equal(enact(s, order), "");
  assert.equal(before - s.cities[p.ids[1]].pop, 201);
  assert.equal(guardSlots(s).room, 0);
  next(s, 8);
  assert.equal(rolls(s)[1].total, 32001);
});
test("混编部队撤京优先保留禁军，地方兵只按空额改编，降低上限不擅自裁军", () => {
  const s = deployed();
  configureGuard(s, 30200, true);
  start(
    s,
    4,
    1,
    [
      { source: post(1), count: 2000 },
      { source: 1, count: 2000 },
    ],
    3,
  );
  redirect(s, 4, CENTRAL, false);
  while (s.moves.length) next(s, 1);
  assert.equal(s.regular, 27200);
  assert.equal(posted(s), 3000);
  assert.equal(s.cities[0].guards, 10300);
  assert.equal(totalArmy(s), 270600);
});
test("旧档 5 名禁军原样保留，不臆测已改编兵源。V9 重排城市后外驻营与行军部队仍能对应", () => {
  const old = JSON.parse(
    readFileSync(
      new URL("./fixtures/v8-vanguard.json", import.meta.url),
      "utf8",
    ),
  );
  old.regular = 5;
  const s = migrate(old);
  assert.equal(s.regular, 5);
  assert.equal(posted(s), 0);
  assert.equal(s.autoGuard, false);
  assert.equal(s.guardLimit, 50000);
  assert.equal(s.cities[1].guards, old.cities[1].guards);
  const game = deployed();
  transfer(game, post(1), 87, 2500);
  const changed = structuredClone(game);
  [changed.cities[1], changed.cities[2]] = [
    changed.cities[2],
    changed.cities[1],
  ];
  changed.moves[0].origin = 2;
  changed.moves[0].units[0].source = post(2);
  assert.deepEqual(migrate(changed), game);
  assert.equal(station(game, post(1)), 1);
  changed.moves[0].units[0].source = post(900);
  assert.throws(() => migrate(changed));
  game.cities[1].imperial = -1;
  assert.ok(!valid(game));
});
