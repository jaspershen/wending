import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  assemble,
  repairUnderSiege,
  available,
  CENTRAL,
  PERSONAL,
  closeBattle,
  finish,
  holdCity,
  zhouCampaign,
  relieve,
  resumeSiege,
  settleWar,
  stagingSites,
  totalArmy,
  valid,
  type Game,
} from "./game.ts";
import { whitePeace } from "./war.ts";
import { pressure, suggestions } from "./blockade.ts";
import { strengthOf, incoming } from "./invasions.ts";
import { decode } from "./migration.ts";
import { ledger, totals } from "./accounts.ts";
import {
  establishVenture,
  production,
  sellSalt,
  sellGrain,
  yieldOf,
  collectRevenue,
  saltPrice,
} from "./revenue.ts";
const staff = { name: "龙骧军", deputies: [], generals: [] };
const go = (s: Game, n: number) => {
  for (let i = 0; i < n && !s.event && !s.battle && !s.ending; i++)
    advance(s, 1, () => 0.95);
};
function attack(d = 0, day = 43) {
  const s = zhouCampaign(d, 959);
  s.story = 3;
  s.grain = 100000;
  go(s, day);
  assert.equal(s.day, day);
  return s;
}
function reload(s: Game) {
  assert.ok(valid(s), "invalid save on day " + s.day);
  assert.equal(totals(ledger(s)).closing, s.money + s.fiscal.locked);
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
test("闭城分城计时，三日请旨，抢修有冷却，缺粮损耗加重", () => {
  const s = attack(1),
    r = incoming(s)!,
    grain = s.grain;
  assert.equal(holdCity(s), "");
  assert.notEqual(incoming(s), r);
  assert.equal(holdCity(s), "");
  const p = pressure(s, r),
    enemies = strengthOf(r);
  go(s, 10);
  assert.equal(s.day, 46);
  assert.equal(s.event, "边关急报");
  assert.ok(s.grain < grain - p.grain * 3);
  assert.ok(r.siege!.fort < p.fort);
  assert.ok(strengthOf(r) < enemies);
  const damaged = r.siege!.fort,
    money = s.money;
  assert.equal(holdCity(s, true), "");
  assert.equal(s.money, money - 300);
  assert.equal(r.siege!.fort, Math.min(100, damaged + 18));
  assert.equal(holdCity(s), "");
  assert.equal(resumeSiege(s, r.target), "");
  assert.match(holdCity(s, true), /三日/);
  assert.equal(holdCity(s), "");
  const g = reload(s);
  g.grain = 0;
  go(g, 1);
  go(s, 1);
  assert.equal(g.invasions[0].siege!.fort, s.invasions[0].siege!.fort - 5);
  reload(g);
});
test("按抵达日、战力推荐，先守后救，混编援军真实行军，失利后可改派", () => {
  const s = attack(),
    r = incoming(s)!,
    list = suggestions(s, r),
    before = totalArmy(s);
  for (let i = 1; i < list.length; i++)
    assert.ok(
      list[i - 1].days < list[i].days || list[i - 1].power >= list[i].power,
    );
  assert.equal(holdCity(s), "");
  go(s, 1);
  assert.equal(resumeSiege(s, r.target), "");
  const first = list[0];
  assert.ok(first.days > 0);
  assert.equal(
    relieve(s, 1, staff, 0, [...first.rows, { source: PERSONAL, count: 2500 }]),
    "",
  );
  assert.equal(s.rescues.length, 1);
  assert.equal(s.rescues[0].pending.length, 1);
  assert.equal(totalArmy(s), before);
  assert.ok(!available(s, 1));
  assert.ok(resumeSiege(s, r.target));
  const bad = structuredClone(s);
  bad.rescues[0].arrival++;
  assert.ok(!valid(bad));
  const g = reload(s);
  go(g, first.days - 1);
  assert.ok(!g.battle);
  reload(g);
  go(g, 1);
  assert.equal(g.battle?.target, r.target);
  assert.equal(g.day, 44 + first.days);
  reload(g);
  finish(g, "败退", g.battle!, () => 0.99);
  reload(g);
  closeBattle(g);
  assert.equal(g.event, "边关急报");
  assert.equal(g.cities[r.target].owner, g.side);
  reload(g);
  assert.equal(relieve(g, 2, staff, 0, list[1].rows), "");
  assert.equal(g.rescues[0].leader, 2);
  go(g, list[1].days);
  assert.ok(g.battle);
  finish(g, "大捷");
  closeBattle(g);
  assert.equal(g.invasions.length, 0);
  reload(g);
});
test("多城驰援在途，途中议和，一并撤回并保留三军人数", () => {
  const s = attack(1),
    n = totalArmy(s),
    owner = incoming(s)!.owner;
  for (const leader of [1, 2])
    assert.equal(
      relieve(s, leader, staff, 0, [
        { source: CENTRAL, count: 4000 },
        { source: PERSONAL, count: 4500 },
      ]),
      "",
    );
  assert.equal(s.rescues.length, 2);
  go(s, 1);
  const repair = s.rescues[0].target;
  const g = reload(s);
  assert.equal(repairUnderSiege(g, repair), "");
  assert.ok(repairUnderSiege(g, repair));
  reload(g);
  assert.equal(settleWar(g, owner, { ...whitePeace(), cash: -1800 }), "");
  assert.equal(g.rescues.length, 0);
  assert.equal(totalArmy(g), n);
  assert.ok(available(g, 1) && available(g, 2));
  reload(g);
});
test("城防耗尽陷落，迟到的援军撤回，敌粮耗尽则撤围", () => {
  const s = attack(),
    r = incoming(s)!,
    g = reload(s);
  assert.equal(
    relieve(s, 1, staff, 0, [{ source: CENTRAL, count: 10000 }]),
    "",
  );
  r.siege!.fort = 2;
  go(s, 1);
  assert.equal(s.cities[r.target].owner, r.owner);
  assert.equal(s.rescues.length, 0);
  assert.equal(s.regular, 50000);
  reload(s);
  g.invasions[0].march!.food = 8;
  g.invasions[0].march!.cleared = true;
  for (let i = 0; i < 2; i++) {
    assert.equal(holdCity(g, i > 0), "");
    go(g, 3);
    reload(g);
  }
  assert.equal(g.day, 49);
  assert.equal(g.cities[r.target].owner, g.side);
  assert.equal(g.invasions.length, 0);
  assert.equal(g.wins, 1);
});
test("军团就绪可整团驰援，议和保留番号并请旨", () => {
  const s = attack(0, 33),
    r = s.invasions[0],
    site = stagingSites(s, r.owner).find((id) => id !== r.target)!;
  assert.equal(
    assemble(s, r.owner, site, 1, staff, [{ source: CENTRAL, count: 5000 }]),
    "",
  );
  go(s, 10);
  const a = s.legions[0],
    key = a.banner.id;
  assert.ok(suggestions(s, r).some((q) => q.key === key));
  assert.equal(relieve(s, 1, staff, 0, [], key), "");
  reload(s);
  assert.equal(settleWar(s, r.owner, { ...whitePeace(), cash: -1800 }), "");
  assert.equal(s.legions[0].banner.id, key);
  assert.ok(s.legions[0].review);
  reload(s);
});
test("旧档项目默认关闭，零库钱可开办，预售仅抵一次，月初及重读不重收", () => {
  const raw = readFileSync(
    new URL("./fixtures/v45-recovery.json", import.meta.url),
    "utf8",
  );
  const old = decode(raw);
  assert.deepEqual(old.revenue.opened, []);
  assert.equal(old.money, JSON.parse(raw).money);
  reload(old);
  const s = attack(0, 0);
  s.money = 0;
  s.nextRaid = 500;
  for (const k of ["盐茶专营", "军屯积谷"] as const)
    assert.equal(establishVenture(s, k), "");
  assert.ok(establishVenture(s, "盐茶专营"));
  assert.ok(establishVenture(s, "官营织造"));
  const n = saltPrice(s);
  assert.equal(sellSalt(s), "");
  assert.equal(s.money, n);
  assert.ok(sellSalt(s));
  assert.equal(yieldOf(s, 2).money, production(s).盐茶专营);
  const g = reload(s);
  go(g, 30);
  assert.equal(g.revenue.money, 0);
  assert.ok(g.revenue.grain > 0);
  assert.ok(!g.revenue.advance);
  const copy = reload(g);
  collectRevenue(copy);
  assert.deepEqual(copy, g);
  go(g, 30);
  assert.ok(g.revenue.money > 0);
  assert.equal(ledger(g).amounts.官营, n + g.revenue.money);
  reload(g);
});
test("官田织造遵守兴业限额，平粜只卖常粮，核对实收和账簿", () => {
  const s = attack(0, 0);
  s.fiscal.plan.caps.兴业 = 1200;
  assert.equal(establishVenture(s, "官营织造"), "");
  assert.match(establishVenture(s, "官田招佃"), /预算/);
  s.fiscal.plan.caps.兴业 = 2700;
  assert.equal(establishVenture(s, "官田招佃"), "");
  const m = s.money,
    g = s.grain;
  for (const n of [-10, 0, 11, Infinity, g + 10]) assert.ok(sellGrain(s, n));
  assert.equal(sellGrain(s, 1000), "");
  assert.equal(s.money, m + 100);
  assert.equal(s.grain, g - 1000);
  assert.equal(ledger(s).amounts.售粮, 100);
  go(s, 30);
  assert.ok(s.revenue.money && s.revenue.grain);
  reload(s);
});
