import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assessment,
  monthlyTax,
  collectTax,
  taxBase,
  daysToTax,
} from "./finance.ts";
import {
  zhouCampaign,
  advance,
  payroll,
  check,
  rations,
  setTax,
  buyGrain,
  govern,
  finish,
  start,
  settleWar,
  valid,
  type Game,
} from "./game.ts";
import { decode, migrate } from "./migration.ts";
import { whitePeace } from "./war.ts";

function realm() {
  const s = zhouCampaign();
  s.nextRaid = 900;
  s.story = 3;
  return s;
}
function reload(s: Game) {
  const t = decode(JSON.stringify(s));
  assert.deepEqual(t, s);
  return t;
}

test("税基随人口和富裕度等比例变化，地方按常例留用，敌州不计", () => {
  const s = realm(),
    c = s.cities[0];
  c.pop = 100000;
  c.wealth = 50;
  assert.equal(taxBase(c), 500);
  assert.equal(assessment(c).due, 100);
  const tax = monthlyTax(s);
  c.wealth = 100;
  assert.equal(monthlyTax(s), tax + 100);
  c.pop = 200000;
  assert.equal(monthlyTax(s), tax + 300);
  s.cities[4].pop = 900000;
  assert.equal(monthlyTax(s), tax + 300);
});

test("仅月初自动上缴一次，军饷和军粮仍每日扣除，读档不会重收", () => {
  const s = realm();
  const start = s.money,
    grain = s.grain;
  assert.equal(daysToTax(s), 30);
  advance(s, 29);
  assert.equal(s.money, start - 29 * payroll(s));
  assert.equal(s.grain, grain - 29 * rations(s));
  assert.equal(s.taxDay, -1);
  assert.equal(daysToTax(s), 1);
  const tax = monthlyTax(s);
  advance(s, 1);
  assert.equal(s.taxDay, 30);
  assert.equal(s.money, start + tax - 30 * payroll(s));
  assert.equal(s.taxTotal, tax);
  assert.equal(
    s.taxTotal,
    s.cities.reduce((n, c) => n + Math.max(0, c.lastTax), 0),
  );
  const g = reload(s);
  collectTax(g);
  assert.deepEqual(g, s);
  advance(g, 1);
  assert.equal(g.money, s.money - payroll(s));
});

test("临时免征、减半与加征只生效一次，轻重税影响民生，上缴不超过地方税额", () => {
  const s = realm();
  s.day = 29;
  s.grain = 100000;
  assert.equal(setTax(s, 0, 55, "减半"), "");
  assert.equal(setTax(s, 1, 40, "免征"), "");
  assert.equal(setTax(s, 2, 90, "加征五成"), "");
  assert.equal(setTax(s, 6, 50, "加征五成"), "");
  assert.equal(s.money, 12500);
  assert.equal(s.points, 100);
  const g = reload(s);
  advance(g, 1);
  assert.equal(g.cities[0].lastTax, Math.floor(taxBase(s.cities[0]) * 0.275));
  assert.equal(g.cities[1].lastTax, 0);
  assert.equal(g.cities[2].lastTax, taxBase(s.cities[2]));
  assert.equal(g.cities[6].lastTax, Math.floor(taxBase(s.cities[6]) * 0.75));
  assert.equal(g.cities[1].love, s.cities[1].love + 3);
  assert.equal(g.cities[2].wealth, s.cities[2].wealth - 2);
  assert.ok(g.cities.every((c) => c.taxOrder === "照常"));
  assert.equal(g.cities[0].rate, 55);
  advance(g, 29);
  const due = assessment(g.cities[0]).due;
  advance(g, 1);
  assert.equal(g.cities[0].lastTax, due);
  assert.ok(g.cities[1].lastTax > 0);
  reload(g);
});

test("失城停止入库且不沿用旧税令，收复后按默认常例", () => {
  const s = realm();
  s.day = 29;
  setTax(s, 1, 80, "免征");
  s.cities[1].owner = 1;
  check(s);
  const due = monthlyTax(s);
  advance(s, 1);
  assert.equal(s.taxTotal, due);
  assert.equal(s.cities[1].lastTax, -1);
  s.cities[1].owner = 0;
  assert.equal(s.cities[1].rate, 20);
  assert.equal(s.cities[1].taxOrder, "照常");
});

test("不能即刻征钱、越权设税或透支买粮，非法存档不写入", () => {
  const s = realm(),
    before = structuredClone(s);
  for (const bad of [-1, 101, 1.5, Infinity, NaN])
    assert.ok(setTax(s, 0, bad, "照常"));
  assert.ok(setTax(s, 4, 10, "免征"));
  assert.ok(setTax(s, 1, 80, "错令" as never));
  assert.ok(govern(s, 0, 2));
  for (const bad of [-5, 0, 1.2, NaN, s.money + 1]) assert.ok(buyGrain(s, bad));
  assert.deepEqual(s, before);
  for (const patch of [
    { rate: 101 },
    { rate: -1 },
    { wealth: 0 },
    { wealth: 101 },
    { taxOrder: "错令" },
    { lastTax: -2 },
  ]) {
    assert.equal(
      valid({
        ...s,
        cities: [{ ...s.cities[0], ...patch }, ...s.cities.slice(1)],
      }),
      false,
    );
  }
});

test("屯田增富不生粮，购买立即扣钱入库，七日预警中断快进", () => {
  const s = realm();
  const c = s.cities[1],
    wealth = c.wealth;
  assert.equal(govern(s, 1, 1), "");
  assert.equal(c.wealth, wealth + 5);
  assert.equal(s.grain, 36000);
  s.points = 0;
  const before = s.money;
  assert.equal(buyGrain(s, 123), "");
  assert.equal(s.money, before - 123);
  assert.equal(s.grain, 36000 + 984);
  assert.equal(s.points, 0);
  s.grain = 9 * rations(s);
  advance(s, 30);
  assert.equal(s.day, 2);
  assert.match(s.reports[0], /购粮/);
});

test("夺城钱粮与战史相符，战斗重复结算不增收，和约赔款单列", () => {
  const s = realm();
  assert.equal(start(s, 4, 1, 10000, 3), "");
  const b = s.fronts[0],
    money = s.money,
    grain = s.grain + b.train!.stock;
  assert.equal(b.spent, 200);
  finish(s, "大捷", b);
  finish(s, "大捷", b);
  assert.equal(s.money, money + 1500);
  assert.equal(s.grain, grain + 2600);
  assert.equal(s.conflicts[0].loot, 1500);
  assert.equal(s.conflicts[0].grain, 2600);
  assert.equal(settleWar(s, 1, { ...whitePeace(), cash: 500 }), "");
  assert.equal(s.money, money + 2000);
  assert.equal(s.grain, grain + 2600);
  reload(s);
});

test("V0.21 旧档从下一次月初起收税，原钱粮与军团请旨保留", () => {
  const raw = JSON.parse(
    readFileSync(
      new URL("./fixtures/v19-orders.json", import.meta.url),
      "utf8",
    ),
  );
  const s = migrate(raw);
  assert.deepEqual(s.legions, raw.legions);
  assert.equal(s.money, raw.money);
  assert.equal(s.grain, raw.grain);
  assert.equal(s.taxDay, -1);
  assert.ok(
    s.cities.every(
      (c) => c.rate === 20 && c.taxOrder === "照常" && c.wealth > 0,
    ),
  );
  reload(s);
});

test("新局与旧版常例改为两成，保留原税单、特令和其他自定比例，仅升级一次", () => {
  const fresh = realm();
  assert.equal(fresh.cities[0].rate, 20);
  assert.equal(assessment(fresh.cities[0], 20, "减半").percent, 10);
  assert.equal(assessment(fresh.cities[0], 20, "加征五成").percent, 30);
  const raw = JSON.parse(
    readFileSync(
      new URL("./fixtures/v20-finance.json", import.meta.url),
      "utf8",
    ),
  );
  const s = migrate(raw);
  assert.equal(s.taxTotal, raw.taxTotal);
  assert.equal(s.money, raw.money);
  assert.equal(s.grain, raw.grain);
  for (const [i, c] of s.cities.slice(0, raw.cities.length).entries()) {
    const prior = raw.cities[i];
    assert.equal(c.rate, prior.rate === 40 ? 20 : prior.rate);
    assert.equal(c.taxOrder, prior.taxOrder);
    assert.equal(c.lastTax, prior.lastTax);
  }
  assert.equal(setTax(s, 0, 40, "照常"), "");
  assert.equal(reload(s).cities[0].rate, 40);
});
