import { calendar } from "./era.ts";
import { newRivals } from "./doctrine.ts";
import { newSurvey } from "./overview.ts";
import { newArsenal } from "./arsenal.ts";
import { newLeague } from "./league.ts";
import { newSchisms } from "./schism-state.ts";
import { newForeign } from "./foreign-state.ts";
import { newAnnals } from "./annals.ts";
import { newAuthority } from "./authority.ts";
import { newRevenue } from "./revenue.ts";
import { newRecovery } from "./recovery.ts";
import { newFiscal } from "./accounts.ts";
import { newPolitics } from "./politics.ts";
import { newPatents } from "./patents.ts";
import { newCareers } from "./careers.ts";
import { newArms } from "./arms.ts";
import { newTheaters } from "./theaters.ts";
import { newDesk } from "./watch.ts";
import { newEmbassy } from "./embassy.ts";
import { newChronicle } from "./chronicle.ts";
import { newHouse } from "./dynasty.ts";
import { begin } from "./war.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  army,
  battleCounts,
  combatRating,
  corps,
  enact,
  fieldArmy,
  finish,
  fresh,
  frontier,
  govern,
  localArmy,
  plan,
  payroll,
  reinforce,
  rolls,
  start,
  sum,
  tick,
  totalArmy,
  transfer,
  valid,
  CENTRAL,
  PERSONAL,
  JOINT,
  type Order,
} from "./game.ts";
import { decode, migrate, SaveError } from "./migration.ts";

const five: Order = { kind: 3, scope: "全国", tier: 1, limit: 5 };
test("三军分账，京师合兵不多算，军饷按实际编制逐日结算", () => {
  const s = fresh();
  assert.deepEqual(
    rolls(s).map((t) => [t.total, t.power, t.pay]),
    [
      [2200, 500, 12],
      [30000, 300, 6],
      [238400, 100, 2],
    ],
  );
  assert.equal(payroll(s), 69);
  assert.equal(start(s, 4, 1, 1500, 3, false, -1, PERSONAL), "");
  assert.equal(s.personal, 700);
  assert.equal(s.regular, 30000);
  assert.ok(start(s, 5, 2, 1000, 3, false, -1, PERSONAL));
  assert.equal(start(s, 5, 2, 3000, 3, false, -1, CENTRAL), "");
  assert.equal(s.regular, 27000);
  assert.equal(transfer(s, 1, 0, 1200), "");
  assert.deepEqual(
    rolls(s).map((t) => t.away),
    [1500, 3000, 1200],
  );
  assert.equal(sum(rolls(s).map((r) => r.total)), totalArmy(s));
  assert.equal(payroll(s), 69);
  const cash = s.money - 69;
  advance(s, 1);
  assert.equal(s.money, cash);
  assert.deepEqual(decode(JSON.stringify(s)), s);
});
test("同将同兵同战场，亲军杀伤高于禁军，禁军高于驻军", () => {
  const damage = [PERSONAL, CENTRAL, 0].map((source) => {
    const s = fresh();
    assert.equal(start(s, 4, 1, 2000, 3, false, -1, source), "");
    advance(s, 3);
    const b = s.fronts[0],
      before = sum(b.enemy);
    tick(s, b);
    return before - sum(b.enemy);
  });
  assert.ok(damage[0] > damage[1] && damage[1] > damage[2]);
});
test("会师后依余部战力加权，伤亡按军种结算，归营不重复发饷", () => {
  const s = fresh();
  assert.equal(start(s, 4, 1, 2000, 3, false, -1, CENTRAL), "");
  assert.equal(reinforce(s, 4, 2, PERSONAL, 1000), "");
  assert.equal(reinforce(s, 4, 3, 0, 1000), "");
  advance(s, 3);
  const b = s.fronts[0];
  assert.deepEqual(battleCounts(s, b), [1000, 2000, 1000]);
  assert.equal(combatRating(battleCounts(s, b)), 300);
  b.ours = [500, 1000, 500];
  assert.deepEqual(
    rolls(s).map((r) => r.total),
    [1700, 29000, 237900],
  );
  const bill = payroll(s);
  finish(s, "败退", b);
  assert.equal(fieldArmy(s), 0);
  assert.equal(payroll(s), bill);
  assert.equal(s.personal, 1700);
  assert.equal(s.regular, 29000);
  assert.equal(s.cities[0].guards, 8000);
  assert.equal(sum(rolls(s).map((r) => r.total)), totalArmy(s));
  const g = fresh();
  assert.equal(start(g, 4, 1, army(g), 0, false, -1, JOINT), "");
  advance(g, 3);
  assert.deepEqual(battleCounts(g, g.battle!), [2200, 30000, 0]);
});
test("欠饷记账、受损军心、读档、补发与拒绝负数", () => {
  const s = fresh();
  s.money = 0;
  s.regular = 300000;
  const due = payroll(s),
    trust = s.trust;
  advance(s, 1);
  assert.equal(s.money, 0);
  assert.equal(s.arrears, due);
  assert.equal(s.trust, trust - 3);
  assert.ok(valid(s));
  const g = migrate(s);
  assert.throws(() => migrate({ ...g, arrears: -1 }), SaveError);
  g.money = 5000;
  const next = g.money - payroll(g) - due;
  advance(g, 1);
  assert.equal(g.arrears, 0);
  assert.equal(g.money, next);
});
test("一道征兵令由五城出人，按兵种到营，未选城池不变", () => {
  for (const [tier, group] of corps.entries()) {
    const s = fresh(),
      before = structuredClone(s),
      order = { ...five, tier };
    const preview = plan(s, order);
    assert.deepEqual(s, before);
    assert.equal(preview.ids.length, 5);
    assert.equal(enact(s, order), "");
    assert.equal(s.points, 99);
    assert.equal(s.money, before.money - 5 * group.cost);
    assert.equal(totalArmy(s), totalArmy(before) + 5 * group.levy);
    assert.equal(s.personal - before.personal, tier === 0 ? 2000 : 0);
    assert.equal(s.regular - before.regular, tier === 1 ? 4000 : 0);
    for (const [id, c] of s.cities.entries()) {
      const prev = before.cities[id];
      if (!preview.ids.includes(id)) {
        assert.deepEqual(c, prev);
        continue;
      }
      assert.equal(prev.pop - c.pop, group.levy);
      assert.equal(c.guards - prev.guards, tier === 2 ? 1000 : 0);
    }
    assert.ok(valid(s));
  }
});
test("全国屯田可遍及全境，边境与腹地分开，按钱粮限制城数", () => {
  const s = fresh(),
    farm: Order = { ...five, kind: 1, limit: 284 };
  const border = plan(s, { ...farm, scope: "边境" }),
    back = plan(s, { ...farm, scope: "腹地" });
  assert.ok(border.ids.every((i) => frontier(s, i)));
  assert.ok(back.ids.every((i) => !frontier(s, i)));
  assert.equal(border.possible + back.possible, 118);
  assert.equal(plan(s, farm).ids.length, 20);
  s.money = 118 * 600;
  const prev = structuredClone(s);
  assert.equal(enact(s, farm), "");
  assert.equal(s.grain, prev.grain);
  assert.equal(s.money, 0);
  for (const [i, c] of s.cities.entries()) {
    assert.equal(c.love, prev.cities[i].love + (c.owner === s.side ? 2 : 0));
    assert.equal(
      c.wealth,
      prev.cities[i].wealth + (c.owner === s.side ? 5 : 0),
    );
  }
  const copy = structuredClone(s);
  assert.ok(enact(s, farm));
  assert.deepEqual(s, copy);
});
test("不重复整训，安民、城防及征税排除不合格城，保留指定单城治理", () => {
  const s = fresh();
  assert.equal(enact(s, { ...five, kind: 4 }), "");
  assert.equal(s.drill, 74);
  assert.equal(s.grain, 35100);
  s.cities[0].refugees = 0;
  s.cities[1].love = 5;
  s.cities[2].pop = 3000;
  const max = { ...five, limit: 284 };
  assert.ok(!plan(s, { ...max, kind: 0 }).ids.includes(0));
  assert.ok(!plan(s, { ...max, kind: 2 }).ids.includes(1));
  assert.ok(!plan(s, { ...max, kind: 5 }).ids.includes(2));
  assert.equal(enact(s, { ...five, kind: 0 }), "");
  assert.equal(s.grain, 30100);
  const old = localArmy(s);
  assert.equal(enact(s, { ...five, kind: 5 }), "");
  assert.equal(localArmy(s) - old, 2500);
  const prev = s.cities[1].guards;
  assert.equal(govern(s, 1, 3, 2), "");
  assert.equal(s.cities[1].guards, prev + 1000);
  assert.equal(s.points, 96);
  assert.equal(enact(s, five), "");
  assert.equal(s.points, 95);
});
test("越界、透支、敌城和导致终局的批量政令均不得部分执行", () => {
  const s = fresh(),
    before = structuredClone(s);
  for (const bad of [
    { scope: 4 },
    { limit: 0 },
    { limit: 1.8 },
    { limit: -1 },
    { tier: 3 },
    { kind: 7 },
    { kind: 2, limit: 30 },
  ]) {
    assert.ok(enact(s, { ...five, ...bad }));
    assert.deepEqual(s, before);
  }
});
test("V5 混编行军档原样升级，军饷只从下一日起计", () => {
  const raw = JSON.parse(
    readFileSync(
      new URL("./fixtures/v5-marching.json", import.meta.url),
      "utf8",
    ),
  );
  const s = migrate(raw);
  const upgraded = (f: object) => ({ ...f, routes: [] });
  assert.deepEqual(s, {
    ...raw,
    version: 65,
    calendar: calendar(raw.side, raw.day),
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
    fiscal: newFiscal(),
    politics: newPolitics(),
    patents: newPatents(),
    careers: newCareers(),
    arms: newArms(),
    theaters: newTheaters(),
    desk: newDesk(),
    embassy: newEmbassy(),
    chronicle: newChronicle(),
    house: newHouse(),
    intel: fresh().intel,
    economy: fresh().economy,
    counsel: fresh().counsel,
    world: fresh().world,
    civil: fresh().civil,
    invasions: [],
    defenses: [],
    difficulty: 1,
    points: raw.points + 96,
    taxGain: 0,
    reforms: [0, 0, 0],
    taxDay: -1,
    taxTotal: 0,
    wars: [...raw.wars, ...fresh().wars.slice(11)],
    truce: [...raw.truce, ...fresh().truce.slice(11)],
    officers: [
      ...raw.officers.map((o: any) => ({
        ...o,
        honors: { ...fresh().officers[0].honors, credited: o.merit },
      })),
      ...fresh().officers.slice(raw.officers.length),
    ],
    conflicts: raw.wars.flatMap((w: boolean, i: number) =>
      w
        ? [
            begin(
              i,
              raw.day,
              raw.cities.filter((c: any) => c.owner === i).length,
              true,
            ),
          ]
        : [],
    ),
    scaled: false,
    eliteUsed: [0, 0],
    zones: [],
    regional: false,
    legions: [],
    nextLegion: 1,
    guardLimit: 50000,
    autoGuard: false,
    cities: [
      ...raw.cities.map((c: object, i: number) => ({
        wealth: fresh().cities[i].wealth,
        rate: 20,
        works: [0, 0, 0, 0],
        taxOrder: "照常",
        lastTax: -1,
        ...c,
        imperial: 0,
        royal: 0,
        guests: [],
      })),
      ...fresh().cities.slice(284),
    ],
    arrears: 0,
    fronts: raw.fronts.map((f: object, i: number) => ({
      rival: ["杨业", "林仁肇"][i],
      ...upgraded(f),
      timing: "会齐再战",
      pending: [],
      ahead: 0,
    })),
    moves: raw.moves.map(upgraded),
  });
  assert.deepEqual(
    rolls(s).map((t) => t.total),
    [2200, 30000, 238400],
  );
  const expected = s.money - payroll(s);
  advance(s, 1);
  assert.equal(s.money, expected);
  assert.deepEqual(migrate(s), s);
});
test("皇家亲军外驻保留编制与待遇，不能以普通调防补亲军", () => {
  const s = fresh();
  assert.ok(transfer(s, 1, PERSONAL, 1000));
  assert.ok(transfer(s, CENTRAL, PERSONAL, 1000));
  assert.equal(transfer(s, PERSONAL, 1, 2000), "");
  assert.equal(payroll(s), 69);
  assert.deepEqual(
    rolls(s).map((t) => t.total),
    [2200, 30000, 238400],
  );
  advance(s, 2);
  assert.deepEqual(
    rolls(s).map((t) => t.total),
    [2200, 30000, 238400],
  );
  assert.equal(s.cities[1].royal, 2000);
  assert.equal(payroll(s), 69);
  assert.equal(totalArmy(s), 270600);
});
