import { withFrontier } from "./legacy-roster.ts";
import { intervene } from "./schisms.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  type Game,
  newCampaign,
  advance,
  check,
  valid,
  fieldArmy,
  totalArmy,
  rolls,
  payroll,
  rations,
  guardSlots,
  held,
} from "./game.ts";
import { decode } from "./migration.ts";
import { issue, estimate, type Order } from "./vassals.ts";
import { newTies, clients } from "./vassal-state.ts";
import { deployments } from "./deployments.ts";
import { worldTurn, joinWar, relation } from "./world.ts";
import {
  bond,
  sendEnvoy,
  embassyTurn,
  tribute,
  expectedTribute,
} from "./embassy.ts";
import { courtSeat } from "./war.ts";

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
function fresh(id = 3) {
  const s = newCampaign(1, 959);
  s.money = 50000;
  s.grain = 200000;
  s.nextRaid = 90000;
  s.extended = true;
  const result = sendEnvoy(
    s,
    { kind: "招为附庸", realm: id, other: -1, gift: true },
    () => 0,
  );
  assert.equal(result, "");
  pass(s, 10);
  assert.ok(bond(s, id)?.ties);
  return s;
}
function act(s: Game, kind: Order["kind"], value = 0, id = 3) {
  assert.equal(issue(s, { id, kind, value }), "");
  assert.ok(valid(s));
}
function ties(s: Game, id = 3) {
  return bond(s, id)!.ties!;
}
function prepared() {
  const s = fresh();
  act(s, "互市兴学");
  act(s, "派驻禁军", 5000);
  act(s, "核定贡额", 0);
  pass(s, 30);
  act(s, "互市兴学");
  pass(s, 30);
  act(s, "接掌兵权");
  act(s, "互市兴学");
  pass(s, 30);
  return reload(s);
}
test("V0.51 附庸迁档保留原期限、兵力、贡额与现金，不倒推归心或重复收贡", () => {
  const old = JSON.parse(
    readFileSync(
      new URL("./fixtures/v52-schism.json", import.meta.url),
      "utf8",
    ),
  );
  old.embassy.pacts.push({
    realm: 3,
    kind: "附庸",
    since: old.day,
    until: old.day + 360,
  });
  old.truce[3] = old.day + 360;
  const s = reload(decode(JSON.stringify(old)));
  assert.equal(s.version, 62);
  assert.equal(tribute(s, 3), 500);
  assert.deepEqual(ties(s), newTies());
  const restored = structuredClone(s);
  delete restored.embassy.pacts[0].ties;
  const { survey, rivals, arsenal, league, ...prior } = restored;
  assert.deepEqual({ ...prior, version: 52 }, withFrontier(old));
});
test("减贡实际改变月贡和预算预测，一月只收一次，拒绝重复调额", () => {
  const s = fresh();
  act(s, "核定贡额", 50);
  assert.equal(expectedTribute(s), 250);
  const before = structuredClone(s);
  assert.ok(issue(s, { kind: "核定贡额", id: 3, value: 125 }));
  assert.deepEqual(s, before);
  pass(s, 20);
  const cash = s.money,
    t = ties(s);
  assert.equal(t.paid, 250);
  assert.equal(t.trust, 54);
  assert.equal(s.fiscal.current?.amounts["朝贡"], 250);
  embassyTurn(s);
  assert.equal(s.money, cash);
  assert.equal(t.trust, 54);
  reload(s);
});
test("驻外禁军自京师实扣，行军、部署与撤回不增加兵力，不腾补员名额", () => {
  const s = fresh();
  const before = [totalArmy(s), payroll(s), rations(s), guardSlots(s)];
  assert.ok(issue(s, { kind: "派驻禁军", value: 5000, id: 3 }));
  act(s, "赐金安抚");
  act(s, "派驻禁军", 5000);
  assert.equal(s.regular, 45000);
  assert.equal(rolls(s)[1].away, 5000);
  assert.equal(fieldArmy(s), 5000);
  assert.deepEqual(
    [totalArmy(s), payroll(s), rations(s), guardSlots(s)],
    before,
  );
  assert.ok(
    deployments(s).some(
      (d) => d.route && d.name.includes("驻外禁军") && d.count === 5000,
    ),
  );
  const t = reload(s);
  pass(t, ties(t).guard!.arrival - t.day);
  assert.ok(
    deployments(t).some(
      (d) => !d.route && d.status === "协防" && d.count === 5000,
    ),
  );
  assert.ok(issue(t, { kind: "接掌兵权", id: 3 }));
  act(t, "撤回禁军");
  assert.equal(t.regular, 50000);
  assert.equal(totalArmy(t), before[0]);
  assert.equal(ties(t).guard, null);
  assert.ok(issue(t, { kind: "撤回禁军", id: 3 }));
  reload(t);
});
test("协防江陵时实扣战损，失守或灭国只撤回存活余部", () => {
  for (const win of [true, false]) {
    const s = fresh(6),
      seat = courtSeat(s, 6);
    for (const [i, c] of s.cities.entries()) {
      if (c.owner === 6 && i !== seat) c.owner = 4;
      if (c.owner === 10) c.guards = win ? 3000 : 30000;
    }
    s.cities[seat].guards = 100;
    s.cities[seat].wall = 10;
    act(s, "赐金安抚", 0, 6);
    act(s, "派驻禁军", win ? 10000 : 2000, 6);
    s.day = 210;
    joinWar(s, 10, 6);
    worldTurn(s);
    check(s);
    assert.equal(s.cities[seat].owner, win ? 6 : 10);
    assert.equal(totalArmy(s), 280000 - 800);
    if (win) assert.equal(ties(s, 6).guard?.men, 9200);
    else {
      assert.equal(s.regular, 49200);
      assert.ok(!bond(s, 6));
    }
    check(s);
    assert.equal(totalArmy(s), 279200);
    reload(s);
  }
});
test("续约不重置兵权，期满当日仍收贡，驻军自动归还", () => {
  const s = fresh();
  act(s, "赐金安抚");
  act(s, "派驻禁军", 2000);
  const p = bond(s, 3)!;
  s.day = p.until - 60;
  ties(s).integration = 65;
  ties(s).trust = 80;
  act(s, "接掌兵权");
  const command = ties(s).command;
  const old = p.until;
  act(s, "续约一年");
  assert.equal(p.until, old + 360);
  assert.equal(s.truce[3], p.until);
  assert.equal(ties(s).command, command);
  assert.ok(issue(s, { kind: "续约一年", id: 3 }));
  reload(s);
  const g = fresh();
  act(g, "赐金安抚");
  act(g, "派驻禁军", 2000);
  const q = bond(g, 3)!;
  q.since = 180;
  q.until = 540;
  g.day = q.until;
  embassyTurn(g);
  assert.equal(g.embassy.received, 500);
  assert.equal(g.regular, 50000);
  assert.ok(!bond(g, 3));
});
test("重贡引发离叛预警，赐金可以挽回，放任则失去附庸", () => {
  const s = fresh();
  act(s, "赐金安抚");
  act(s, "派驻禁军", 2000);
  act(s, "核定贡额", 125);
  ties(s).trust = 23;
  pass(s, 20);
  assert.equal(ties(s).ultimatum, s.day + 30);
  const g = reload(s);
  pass(g, 10);
  act(g, "赐金安抚");
  assert.equal(ties(g).ultimatum, -1);
  pass(s, 30);
  assert.equal(clients(s).length, 0);
  assert.equal(s.regular, 50000);
  assert.ok(!s.wars[3]);
  reload(s);
});
test("和平纳土可解甲或留编，接管原有州城并进入治理，不能重复结算", () => {
  for (const keep of [0, 1]) {
    const s = prepared(),
      v = s.cities.filter((t) => t.owner === 3);
    const guards = v.reduce((n, c) => n + c.guards, 0),
      pop = v.reduce((n, c) => n + c.pop, 0);
    const total = totalArmy(s),
      count = held(s).length;
    const estimateBefore = estimate(s, {
      kind: "接纳国土",
      id: 3,
      value: keep,
    });
    assert.equal(estimateBefore.men, guards);
    act(s, "接纳国土", keep);
    assert.equal(held(s).length, count + v.length);
    assert.equal(totalArmy(s), total + keep * guards);
    assert.equal(
      v.reduce((n, c) => n + c.pop, 0),
      pop + (1 - keep) * guards,
    );
    assert.equal(
      s.recovery.towns.filter((t) => t.former === 3 && t.way === "纳土").length,
      v.length,
    );
    assert.equal(s.regular, 50000);
    assert.ok(!s.wars[3] && !bond(s, 3));
    const g = reload(s);
    assert.ok(issue(g, { kind: "接纳国土", id: 3, value: keep }));
    assert.deepEqual(g, s);
  }
});
test("战时不能纳土，调停只终止该附庸的外战", () => {
  const s = prepared();
  s.world.relations = [];
  joinWar(s, 3, 5);
  joinWar(s, 1, 2);
  reload(s);
  assert.ok(issue(s, { kind: "接纳国土", id: 3 }));
  act(s, "调停外战");
  assert.equal(relation(s, 3, 5)?.kind, "停战");
  assert.equal(relation(s, 1, 2)?.kind, "交战");
  act(s, "接纳国土");
  reload(s);
});
test("拒绝损坏的贡率、驻军、兵权与约期", () => {
  const s = fresh();
  act(s, "赐金安抚");
  act(s, "派驻禁军", 5000);
  for (const bad of [
    { trust: 150 },
    { integration: -1 },
    { rate: 10 },
    { renewals: 3 },
    { command: 190 },
    { guard: { ...ties(s).guard, seat: 0 } },
    { guard: { ...ties(s).guard, men: -1 } },
  ]) {
    const t = structuredClone(s);
    Object.assign(ties(t), bad);
    assert.throws(() => decode(JSON.stringify(t)));
  }
});

test("扶立后另遣使招抚，内战结束时保留原约与驻军", () => {
  const s = newCampaign(1, 959);
  s.nextRaid = 90000;
  s.extended = true;
  s.money = 50000;
  s.grain = 200000;
  assert.equal(intervene(s, { kind: 0, id: 3 }), "");
  pass(s, 10);
  const id = s.schisms.wars[0].parties[1].id;
  assert.equal(intervene(s, { kind: 1, id }), "");
  pass(s, 30);
  assert.equal(intervene(s, { kind: 2, id }), "");
  assert.equal(
    sendEnvoy(
      s,
      { kind: "招为附庸", realm: id, other: -1, gift: true },
      () => 0,
    ),
    "",
  );
  pass(s, 15);
  act(s, "赐金安抚", 0, id);
  act(s, "派驻禁军", 2000, id);
  const total = totalArmy(s),
    pact = structuredClone(bond(s, id));
  assert.equal(intervene(s, { kind: 3, id }), "");
  assert.equal(totalArmy(s), total);
  assert.deepEqual(bond(s, id), pact);
  reload(s);
});
