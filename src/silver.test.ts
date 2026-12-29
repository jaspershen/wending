import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { advance, declareWar, newCampaign, valid, type Game } from "./game.ts";
import { decode, migrate } from "./migration.ts";
import { ledger, totals, nextYear } from "./accounts.ts";
import { outlook } from "./fiscal.ts";
import { openLine } from "./economy.ts";
import { monthlyTax } from "./finance.ts";
import { terrain } from "./arms.ts";
import {
  collectRevenue,
  establishVenture,
  leased,
  openFree,
  production,
  rentShops,
  sellSalt,
  saltPrice,
  tradeBase,
  yieldOf,
} from "./revenue.ts";
const start = () => newCampaign(1, 959);
function reload(s: Game) {
  assert.ok(valid(s));
  assert.equal(totals(ledger(s)).closing, s.money + s.fiscal.locked);
  const t = decode(JSON.stringify(s));
  assert.deepEqual(t, s);
  return t;
}
test("新局白银与免本开源，零余额可收租，租银按年入账且读档不重领", () => {
  let s = start();
  assert.equal(s.money, 25000);
  assert.equal(ledger(s).opening, 25000);
  assert.equal(monthlyTax(s), 10766);
  assert.ok(s.cities.every((c) => c.rate === 20));
  assert.equal(tradeBase(s).rent, 2464);
  s.money = 0;
  assert.equal(rentShops(s), "");
  assert.equal(s.points, 99);
  assert.equal(s.money, 2464);
  assert.equal(ledger(s).amounts.官营, 2464);
  const saved = reload(s);
  assert.ok(rentShops(saved));
  assert.deepEqual(saved, s);
  const next = nextYear(s.day);
  s.day = next - 1;
  assert.ok(leased(s));
  assert.ok(rentShops(s));
  s.day = next;
  assert.ok(!leased(s));
  assert.equal(rentShops(s), "");
  assert.equal(s.money, 4928);
  assert.equal(ledger(s).amounts.官营, 2464);
  assert.equal(s.fiscal.history[0].amounts.官营, 2464);
  reload(s);
  for (const bad of [
    { day: next + 1, amount: 200 },
    { day: next, amount: 0 },
    { day: next, amount: 0.2 },
    undefined,
  ]) {
    assert.ok(!valid({ ...s, revenue: { ...s.revenue, lease: bad } }));
  }
});
test("免本项目预检政令和已办项目，不扣银，不重办，不冲销已预售盐引", () => {
  const s = start();
  s.money = 0;
  s.points = 2;
  const before = structuredClone(s);
  assert.ok(openFree(s));
  assert.deepEqual(before, s);
  s.points = 4;
  assert.equal(establishVenture(s, "盐茶专营"), "");
  const salt = saltPrice(s);
  assert.equal(sellSalt(s), "");
  assert.equal(openFree(s), "");
  assert.equal(s.points, 0);
  assert.equal(s.money, salt);
  assert.equal(yieldOf(s).money, 1200);
  assert.equal(yieldOf(s, 2).money, 4152);
  const old = reload(s);
  assert.ok(openFree(s));
  assert.deepEqual(old, s);
});
test("月初项目实收、年度预计与账面相符，兴业预算只扣一次", () => {
  const s = start();
  assert.equal(openFree(s), "");
  assert.deepEqual(yieldOf(s), { money: 2952, grain: 14000 });
  s.fiscal.plan.caps.兴业 = 1200;
  assert.equal(establishVenture(s, "官营矿冶"), "");
  assert.match(establishVenture(s, "官舟揽运"), /预算/);
  assert.equal(s.money, 23800);
  s.fiscal.plan.caps.兴业 = 2000;
  assert.equal(establishVenture(s, "官舟揽运"), "");
  assert.equal(ledger(s).amounts.兴业, 2000);
  const o = outlook(s);
  assert.equal(o.added.money, 4176 * o.months);
  assert.equal(rentShops(s), "");
  assert.equal(outlook(s).added.money, o.added.money);
  for (let i = 0; i < 30; i++) advance(s, 1, () => 0.999);
  assert.equal(s.revenue.money, 4213);
  assert.equal(s.revenue.grain, 14000);
  assert.equal(s.money, 37335);
  assert.equal(ledger(s).amounts.官营, 2464 + 4213);
  const t = reload(s);
  collectRevenue(t);
  assert.deepEqual(t, s);
});
test("边市随战争收缩，工坊、市集、漕运和新商路带来不同收益", () => {
  const s = start();
  const p = production(s),
    rent = tradeBase(s).rent;
  assert.equal(p.边市互易, 1200);
  assert.equal(declareWar(s, 1), "");
  assert.equal(production(s).边市互易, p.边市互易 - 150);
  const hill = s.cities.find((c, i) => c.owner === s.side && terrain(i) === 1)!;
  hill.works[1] = -1;
  assert.equal(production(s).官营矿冶, p.官营矿冶 + 30);
  s.cities[0].works[0] = -1;
  s.reforms[2] = -1;
  assert.equal(tradeBase(s).rent, Math.floor((rent + 60) * 1.25));
  s.reforms[0] = -1;
  assert.equal(production(s).官舟揽运, 648);
  assert.equal(openLine(s, { from: s.cities[0].id, to: s.cities[1].id }), "");
  assert.equal(production(s).官舟揽运, 728);
  reload(s);
});
test("旧档折为白银只换单位，余额、官营合同、自定名和旧档原文不变", () => {
  const raw = JSON.parse(
    readFileSync(new URL("./fixtures/v63-hetao.json", import.meta.url), "utf8"),
  );
  raw.log.unshift("支出 1,000 \u8d2f，尚余三百\u8d2f。");
  raw.zones[0].name = "一\u8d2f军区";
  raw.revenue.opened = ["盐茶专营"];
  raw.revenue.advance = true;
  const original = structuredClone(raw);
  const s = migrate(raw);
  assert.deepEqual(raw, original);
  assert.equal(s.money, raw.money);
  assert.equal(s.log[0], "支出 1,000 两，尚余三百两。");
  assert.equal(s.zones[0].name, raw.zones[0].name);
  assert.deepEqual(s.fiscal.current, raw.fiscal.current);
  assert.deepEqual(s.revenue, { ...raw.revenue, lease: null });
  assert.equal(yieldOf(s).money, 0);
  reload(s);
});
