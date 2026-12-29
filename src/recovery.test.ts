import { newRivals } from "./doctrine.ts";
import { newSurvey } from "./overview.ts";
import { newArsenal } from "./arsenal.ts";
import { newLeague } from "./league.ts";
import { newSchisms } from "./schism-state.ts";
import { newForeign } from "./foreign-state.ts";
import { newAnnals } from "./annals.ts";
import { withGovernors } from "./legacy-roster.ts";
import { newAuthority } from "./authority.ts";
import { newRevenue } from "./revenue.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  type Game,
  zhouCampaign,
  advance,
  valid,
  check,
  start,
  tick,
  closeBattle,
  settleWar,
  canContinue,
  continueCampaign,
  totalArmy,
  choose,
  declareWar,
  finish,
} from "./game.ts";
import { decode } from "./migration.ts";
import { border, whitePeace } from "./war.ts";
import { totals, ledger, unrestricted } from "./accounts.ts";
import { enactBudget, outlook } from "./fiscal.ts";
import { appoint } from "./civil.ts";
import { openLine } from "./economy.ts";
import {
  newRecovery,
  mandate,
  agree,
  acquire,
  recordFor,
  relief,
  levies,
  recoveryTurn,
  conditions,
  pendingTowns,
  requestOf,
} from "./recovery.ts";

function verify(s: Game) {
  assert.equal(totals(ledger(s)).closing, s.money + s.fiscal.locked);
  assert.ok(valid(s));
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
function base(day = 29) {
  const s = zhouCampaign(1, 959);
  s.day = day;
  s.story = 3;
  s.nextRaid = 2000;
  s.grain = 500000;
  s.extended = true;
  return s;
}
function town(s: Game, i = 4, way: "攻取" | "割让" | "受降" = "攻取") {
  s.cities[i].guards = 0;
  acquire(s, i, way);
  check(s);
  return recordFor(s, s.cities[i].id)!;
}
function next(s: Game) {
  const day = s.day + 30 - (s.day % 30);
  while (s.day < day) {
    const d = s.day;
    advance(s, day - d, () => 0.97);
    assert.ok(s.day > d);
    if (s.event === "陈桥驿变") choose(s, 0);
  }
}
test("V44 升级保留国债、粮仓与预算，既有州府不追罚", () => {
  const raw = readFileSync(
    new URL("./fixtures/v44-fiscal.json", import.meta.url),
    "utf8",
  );
  const s = decode(raw);
  const old = JSON.parse(raw);
  Object.assign(old.fiscal.current.amounts, { 官营: 0, 售粮: 0 });
  assert.deepEqual(s, {
    ...withGovernors(old),
    version: 65,
    schisms: newSchisms(),
    league: newLeague(),
    arsenal: newArsenal(),
    survey: newSurvey(),
    rivals: newRivals(),
    foreign: newForeign(),
    annals: newAnnals(),
    authority: newAuthority(),
    startDay: 0,
    revenue: newRevenue(),
    rescues: [],
    recovery: newRecovery(),
  });
  verify(s);
});
test("攻取与议和割地分别登记，同一仗不会二次破坏州府", () => {
  const s = base(0),
    wealth = s.cities[4].wealth;
  assert.equal(start(s, 4, 1, 10000, 2), "");
  advance(s, 3);
  while (!s.battle!.outcome) tick(s);
  finish(s, "大捷");
  closeBattle(s);
  assert.equal(s.cities[4].wealth, wealth - 8);
  const id = border(s, 1, true)[0];
  assert.equal(settleWar(s, 1, { ...whitePeace(), take: [id] }), "");
  const [gift, storm] = s.recovery.towns;
  assert.equal(gift.way, "割让");
  assert.equal(storm.way, "攻取");
  assert.ok(gift.calm > storm.calm);
  assert.equal(s.recovery.towns.length, 2);
  verify(s);
});
test("受降旧档可续办乡约，拒绝重复立约、未达门槛和无效的批量颁令", () => {
  const s = decode(
    readFileSync(
      new URL("./fixtures/v45-recovery.json", import.meta.url),
      "utf8",
    ),
  );
  assert.equal(s.recovery.towns.filter((t) => t.way === "受降").length, 8);
  const before = structuredClone(s);
  assert.ok(agree(s, "辽州", "乡老共议"));
  assert.ok(agree(s, "沁州", "市约互保"));
  assert.ok(mandate(s, ["辽州", "开封"], "修复市廛"));
  assert.ok(mandate(s, ["辽州", "辽州"], "合办乡学"));
  assert.deepEqual(s, before);
  assert.equal(agree(s, "汾州", "双语乡塾"), "");
  assert.equal(mandate(s, ["辽州", "汾州"], "互市通译"), "");
  assert.equal(s.points, before.points - 2);
  verify(s);
});
test("批量治理按风险先后扣州政预算，余款不足暂缓，重载不重复发粮", () => {
  const s = base(),
    a = town(s),
    b = town(s, 3, "受降");
  const o = outlook(s);
  assert.equal(mandate(s, [b.city, a.city], "赈粮安置"), "");
  assert.equal(outlook(s).civil - o.civil, 40 * o.months);
  assert.equal(
    enactBudget(s, {
      caps: { ...unrestricted(), 州政: 20 },
      days: 0,
      floor: 0,
    }),
    "",
  );
  const n = s.cities[4].refugees;
  next(s);
  assert.equal(a.food, 300);
  assert.equal(a.returned, Math.min(600, n));
  assert.equal(a.spent, 20);
  assert.equal(b.spent, 0);
  assert.equal(b.plan, "赈粮安置");
  assert.match(b.last, /不足/);
  assert.equal(ledger(s).amounts.州政, 20);
  const g = verify(s);
  recoveryTurn(g, levies(g));
  assert.deepEqual(g, s);
  assert.equal(enactBudget(s, { ...s.fiscal.plan, caps: unrestricted() }), "");
  next(s);
  assert.equal(b.spent, 20);
  verify(s);
});
test("交融受知州、商路、乡约及互市通译共同影响", () => {
  const s = base(),
    t = town(s, 4, "受降");
  assert.equal(appoint(s, t.city, "赵普", "休养生息"), "");
  assert.equal(openLine(s, { from: "潞州", to: t.city }), "");
  assert.equal(agree(s, t.city, "市约互保"), "");
  assert.equal(mandate(s, [t.city], "互市通译"), "");
  const old = t.ties;
  next(s);
  const x = conditions(s, t);
  assert.ok(x.trade && x.help);
  assert.equal(t.ties, old + 3 + x.help + 2 + 10 + 2 + 2);
  verify(s);
});
test("临时免征仅影响当月，旧部先预警，赈济可解除且不能重复领粮", () => {
  const s = base(),
    t = town(s);
  declareWar(s, 1);
  s.cities[4].rate = 85;
  s.cities[4].taxOrder = "免征";
  next(s);
  assert.match(t.last, /实征 0%/);
  assert.equal(s.cities[4].taxOrder, "照常");
  assert.ok(t.risk < 48);
  for (let n = 0; n < 4 && t.warned < 0; n++) next(s);
  assert.equal(t.warned, s.day);
  assert.equal(s.cities[4].owner, s.side);
  const g = verify(s);
  const pop = g.cities[4].pop + g.cities[4].refugees;
  assert.equal(relief(g, t.city), "");
  assert.equal(g.cities[4].pop + g.cities[4].refugees, pop);
  assert.equal(recordFor(g, t.city)!.warned, -1);
  assert.equal(ledger(g).amounts.州政, 120);
  const after = structuredClone(g);
  assert.ok(relief(g, t.city));
  assert.deepEqual(g, after);
  g.cities[4].rate = 15;
  next(g);
  assert.equal(g.cities[4].owner, g.side);
  verify(g);
});
test("故国覆灭后旧部可复起，真实失城、重新开战和收复，知州撤任，驻军不消失", () => {
  const s = base();
  for (const c of s.cities) if (c.owner === 1 && c.id !== "辽州") c.owner = 2;
  const t = town(s);
  s.cities[4].rate = 90;
  assert.equal(appoint(s, t.city, "赵普", "休养生息"), "");
  const army = totalArmy(s);
  for (let n = 0; n < 4 && t.warned < 0; n++) next(s);
  assert.equal(t.warned, s.day);
  const g = verify(s);
  next(g);
  assert.equal(g.cities[4].owner, 1);
  assert.ok(g.wars[1]);
  assert.ok(g.cities[4].guards > 0);
  assert.deepEqual(g.conflicts.at(-1)!.lost, [4]);
  assert.equal(totalArmy(g), army);
  assert.equal(g.recovery.towns.length, 0);
  assert.ok(!g.civil.posts.some((p) => p.seat === t.city));
  verify(g);
  assert.equal(start(g, 4, 1, 12000, 2), "");
  finish(g, "大捷", g.fronts[0]);
  assert.equal(g.cities[4].owner, g.side);
  assert.equal(recordFor(g, t.city)!.since, g.day);
  assert.equal(recordFor(g, t.city)!.pact, "");
  verify(g);
});
test("停战期内旧部扰市但不绕过条约开战，州府失去后不再拨款", () => {
  const s = base(),
    t = town(s);
  s.truce[1] = 180;
  s.cities[4].rate = 100;
  for (let n = 0; n < 4 && t.warned < 0; n++) next(s);
  assert.equal(t.warned, s.day);
  next(s);
  assert.equal(s.cities[4].owner, s.side);
  assert.ok(!s.wars[1]);
  assert.match(t.last, /扰市/);
  verify(s);
  assert.equal(mandate(s, [t.city], "修复市廛"), "");
  s.cities[4].owner = 1;
  check(s);
  next(s);
  assert.equal(pendingTowns(s).length, 0);
  assert.equal(ledger(s).amounts.州政, 0);
  verify(s);
});
test("统一后可继续治国，常治自动停拨并达成四海安宁", () => {
  const s = base();
  s.path = "效忠后周";
  const t = town(s, 4, "受降");
  assert.equal(agree(s, t.city, "双语乡塾"), "");
  assert.equal(mandate(s, [t.city], "合办乡学"), "");
  for (const c of s.cities)
    if (c.owner !== s.side) {
      c.owner = s.side;
      c.guards = 0;
    }
  check(s);
  assert.equal(s.ending, "天下一统");
  assert.ok(canContinue(s));
  assert.equal(continueCampaign(s), "");
  check(s);
  assert.equal(s.ending, "");
  verify(s);
  for (let i = 0; i < 8 && !s.ending; i++) next(s);
  assert.equal(s.ending, "四海安宁");
  assert.equal(t.settled, s.day);
  assert.ok(!canContinue(s));
  assert.equal(pendingTowns(s).length, 0);
  verify(s);
});
test("拒绝重复州、敌州、越界指标、错年预警和未知方针", () => {
  const s = base();
  town(s);
  for (const change of [
    (g: Game) => g.recovery.towns.push(g.recovery.towns[0]),
    (g: Game) => (g.recovery.towns[0].city = "太原"),
    (g: Game) => (g.recovery.towns[0].ties = 101),
    (g: Game) => (g.recovery.towns[0].warned = 30),
    (g: Game) => (g.recovery.towns[0].plan = "伪造"),
  ]) {
    const g = structuredClone(s);
    change(g);
    assert.equal(valid(g), false);
    assert.throws(() => decode(JSON.stringify(g)));
  }
});
test("陈桥易帜继承仍持有的新州，弃守的州不继续扣钱", () => {
  const s = base(179);
  town(s);
  s.glory = 100;
  s.trust = 100;
  s.drill = 100;
  s.event = "陈桥驿变";
  const g = structuredClone(s);
  assert.equal(choose(s, 1), "");
  assert.equal(s.side, 7);
  assert.equal(pendingTowns(s).length, 1);
  assert.ok(!recordFor(s, "开封"));
  verify(s);
  assert.equal(choose(g, 2), "");
  assert.equal(pendingTowns(g).length, 0);
  verify(g);
});
test("多州预警至少留出一月，同月最多一州起兵，御营不被夺走", () => {
  const s = base();
  town(s);
  town(s, 3);
  declareWar(s, 1);
  s.cities[3].rate = s.cities[4].rate = 100;
  for (let n = 0; n < 3 && s.recovery.towns.some((t) => t.warned < 0); n++)
    next(s);
  assert.equal(s.recovery.towns.length, 2);
  assert.ok(s.recovery.towns.every((t) => t.warned >= 0));
  next(s);
  assert.equal(s.recovery.towns.length, 1);
  verify(s);
  const i = s.cities.findIndex((c) => c.id === s.recovery.towns[0].city);
  s.hq = i;
  next(s);
  assert.equal(s.cities[i].owner, s.side);
  assert.match(s.recovery.towns[0].last, /扰市/);
  verify(s);
});
test("紧急赈济不足时整笔拒绝，常治后不再扣款", () => {
  const s = base(),
    t = town(s, 4, "受降");
  assert.equal(
    enactBudget(s, {
      ...s.fiscal.plan,
      caps: { ...unrestricted(), 州政: 119 },
    }),
    "",
  );
  const before = structuredClone(s);
  assert.match(relief(s, t.city), /预算/);
  assert.deepEqual(s, before);
  assert.equal(enactBudget(s, { ...s.fiscal.plan, caps: unrestricted() }), "");
  assert.equal(mandate(s, [t.city], "合办乡学"), "");
  assert.equal(agree(s, t.city, "乡老共议"), "");
  for (let n = 0; n < 6 && t.settled < 0; n++) next(s);
  assert.ok(t.settled > 0);
  const spent = t.spent;
  next(s);
  assert.equal(t.spent, spent);
  assert.ok(relief(s, t.city));
  verify(s);
});
test("各地乡请有别，重划或更名军区不改变乡请", () => {
  const s = base(),
    a = town(s, 4),
    b = town(s, 10),
    c = town(s, 14);
  assert.equal(requestOf(a).pact, "市约互保");
  assert.equal(requestOf(b).pact, "乡老共议");
  assert.equal(requestOf(c).pact, "双语乡塾");
  const old = requestOf(a);
  s.zones.find((z) => z.cities.includes(4))!.name = "江南";
  assert.deepEqual(requestOf(a), old);
});
