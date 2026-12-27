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
import { newRecovery } from "./recovery.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  zhouCampaign,
  advance,
  buyGrain,
  recruit,
  payroll,
  rations,
  valid,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { decree } from "./civil.ts";
import { build } from "./works.ts";
import {
  newFiscal,
  ledger,
  totals,
  room,
  beginYear,
  unrestricted,
  dueBy,
  fiscalYear,
} from "./accounts.ts";
import {
  quoteBond,
  credit,
  issueBond,
  repay,
  settleBonds,
  transferReserve,
  releasePolicy,
  enactBudget,
  manageGrain,
  recommend,
  outlook,
} from "./fiscal.ts";

function base(day = 0) {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.day = day;
  s.nextRaid = 1000;
  s.grain = 300000;
  return s;
}
function reload(s: Game) {
  assert.equal(totals(ledger(s)).closing, s.money + s.fiscal.locked);
  assert.ok(valid(s));
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
test("V43 升级逐项保留旧政令和战局，既往开支不追记", () => {
  const raw = readFileSync(
      new URL("./fixtures/v43-politics.json", import.meta.url),
      "utf8",
    ),
    s = decode(raw);
  assert.deepEqual(s, {
    ...withGovernors(JSON.parse(raw)),
    version: 59,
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
  });
  assert.equal(ledger(s).start, s.day);
  assert.equal(totals(ledger(s)).net, 0);
  reload(s);
});
test("年度测算只含余下税期，临时免征一次，代拟不动钱或政令", () => {
  const s = base(),
    o = outlook(s);
  assert.equal(o.months, 5);
  assert.equal(o.days, 179);
  assert.equal(o.wages, payroll(s) * 179);
  s.cities
    .filter((c) => c.owner === s.side)
    .forEach((c) => (c.taxOrder = "免征"));
  const before = structuredClone(s);
  assert.equal(outlook(s).taxes, (o.taxes * 4) / 5);
  const draft = recommend(s, 1000);
  assert.equal(
    Object.values(draft).reduce((n, x) => n + x, 0),
    outlook(s).left - 1000,
  );
  assert.deepEqual(s, before);
  s.day = 179;
  assert.equal(outlook(s).income, 0);
  s.day = 180;
  assert.equal(outlook(s).months, 11);
});
test("四项限额同时执行，超额不扣款、不扣令，可追加限额", () => {
  const s = base(29),
    p = { caps: { 州政: 0, 兴业: 0, 募兵: 0, 购粮: 50 }, days: 0, floor: 500 };
  assert.equal(
    decree(s, { budget: 1200, policy: "兴商富民", auto: true, term: 0 }, true),
    "",
  );
  assert.equal(enactBudget(s, p), "");
  assert.equal(buyGrain(s, 50), "");
  const copy = structuredClone(s);
  assert.match(build(s, { kind: "local", index: 0, ids: [0] }), /预算/);
  assert.match(recruit(s, { tier: 2, count: 1000, area: -1 }), /预算/);
  assert.match(buyGrain(s, 1), /预算/);
  assert.match(enactBudget(s, { ...p, caps: { ...p.caps, 购粮: 49 } }), /已用/);
  assert.deepEqual(s, copy);
  advance(s, 1);
  assert.equal(ledger(s).amounts.州政, 0);
  assert.ok(ledger(s).amounts.军饷 > 0);
  assert.ok(ledger(s).amounts.州税 > 0);
  assert.equal(enactBudget(s, { ...p, caps: unrestricted() }), "");
  assert.equal(buyGrain(s, 1), "");
  assert.equal(recruit(s, { tier: 2, count: 1000, area: -1 }), "");
  assert.equal(build(s, { kind: "local", index: 0, ids: [0] }), "");
  assert.ok(ledger(s).amounts.兴业 > 0 && ledger(s).amounts.募兵 > 0);
  reload(s);
});
test("元旦先封上年账，再收州税，限额沿用，结余与封存款不丢", () => {
  const s = base(178);
  assert.equal(
    enactBudget(s, {
      ...s.fiscal.plan,
      caps: { ...unrestricted(), 购粮: 200 },
    }),
    "",
  );
  assert.equal(transferReserve(s, "封存库钱", 500), "");
  assert.equal(buyGrain(s, 200), "");
  advance(s, 1);
  assert.equal(room(s, "购粮"), 0);
  const end = s.money + 500;
  advance(s, 1);
  assert.equal(s.day, 180);
  assert.equal(ledger(s).opening, end);
  assert.equal(room(s, "购粮"), 200);
  assert.ok(ledger(s).amounts.州税 > 0);
  const h = s.fiscal.history[0];
  assert.equal(h.amounts.州税, 0);
  assert.equal(h.amounts.购粮, 200);
  assert.equal(h.sealed, 500);
  assert.equal(totals(h).closing, end);
  const g = reload(s);
  assert.equal(beginYear(g), false);
  for (let i = 0; i < 6; i++) {
    g.day += 360;
    beginYear(g);
  }
  assert.deepEqual(
    g.fiscal.history.map((b) => fiscalYear(b.start)),
    [965, 964, 963, 962, 961],
  );
});
test("月初采买服从留底与预算，日耗只从储备补差，读档不重扣", () => {
  const s = base(29);
  s.grain = 8000;
  assert.equal(transferReserve(s, "粮食入储", 8000), "");
  assert.equal(releasePolicy(s, true), "");
  assert.equal(
    enactBudget(s, {
      caps: { ...unrestricted(), 购粮: 25 },
      days: 30,
      floor: 1000,
    }),
    "",
  );
  const daily = rations(s);
  advance(s, 1);
  assert.equal(ledger(s).amounts.购粮, 25);
  assert.equal(s.grain, 0);
  assert.equal(s.fiscal.stores, 8000 - daily + 200);
  assert.equal(s.fiscal.drawn, daily - 200);
  const g = reload(s);
  manageGrain(g, daily);
  assert.deepEqual(g, s);
  const z = base(30);
  z.grain = 0;
  assert.equal(
    enactBudget(z, { caps: unrestricted(), days: 15, floor: z.money - 10 }),
    "",
  );
  manageGrain(z, rations(z));
  assert.equal(z.money, z.fiscal.plan.floor);
  assert.equal(z.grain, 80);
});
test("封存与放粮为内部转移，越界与重复操作无效", () => {
  const s = base(),
    money = s.money,
    food = s.grain;
  for (const n of [0, -1, NaN, 1.5, Infinity, money + 1])
    assert.ok(transferReserve(s, "封存库钱", n));
  assert.ok(transferReserve(s, "开仓放粮", 5));
  assert.equal(s.points, 100);
  for (const act of ["封存库钱", "启用库钱", "粮食入储", "开仓放粮"] as const)
    assert.equal(transferReserve(s, act, 100), "");
  assert.ok(transferReserve(s, "启用库钱", 100));
  assert.equal(s.grain, food);
  assert.equal(s.money, money);
  assert.equal(totals(ledger(s)).outgo, 0);
  assert.equal(totals(ledger(s)).income, 0);
  reload(s);
});
test("借款不充收入，先息后本，提前还清不重复收息，额度随本金恢复", () => {
  const s = base(),
    c = credit(s),
    q = quoteBond(s, 2000, 6);
  for (const n of [101, 0, c.left + 100]) assert.ok(issueBond(s, n, 6));
  assert.ok(issueBond(s, 2000, 9));
  assert.equal(issueBond(s, 2000, 6), "");
  assert.equal(credit(s).used, 2000);
  assert.equal(outlook(s).debt, 0);
  assert.equal(dueBy(s, 180), q.total);
  assert.equal(totals(ledger(s)).income, 0);
  assert.equal(repay(s, 1, q.fee + 300), "");
  assert.equal(ledger(s).amounts.还本, 300);
  assert.equal(credit(s).used, 1700);
  assert.equal(ledger(s).amounts.利息, q.fee);
  const g = reload(s);
  assert.equal(repay(g, 1, 1700), "");
  assert.ok(repay(g, 1, 1));
  assert.equal(credit(g).left, c.left);
  assert.equal(totals(ledger(g)).net, -q.fee);
  reload(g);
});
test("到期先发军饷再还债，不动封存款，逾期惩罚一次，清偿后才可发债", () => {
  const s = base(),
    glory = s.glory,
    q = quoteBond(s, 1000, 3);
  assert.equal(issueBond(s, 1000, 3), "");
  s.cities.forEach((c) => (c.rate = 0));
  s.day = 89;
  assert.equal(transferReserve(s, "封存库钱", s.money - payroll(s) - 50), "");
  const locked = s.fiscal.locked;
  advance(s, 1);
  assert.equal(s.day, 90);
  assert.equal(s.money, 0);
  assert.equal(s.arrears, 0);
  assert.equal(s.fiscal.locked, locked);
  assert.equal(s.glory, glory - 3);
  assert.equal(dueBy(s, 90), q.total - 50);
  const g = reload(s);
  settleBonds(g);
  assert.deepEqual(g, s);
  assert.match(issueBond(g, 100, 3), /逾期/);
  advance(g, 1);
  assert.equal(g.glory, glory - 3);
  assert.equal(transferReserve(g, "启用库钱", locked), "");
  advance(g, 1);
  assert.equal(g.fiscal.bonds.length, 0);
  assert.equal(ledger(g).amounts.利息, q.fee);
  assert.equal(ledger(g).amounts.还本, 1000);
  reload(g);
});
test("拒绝损坏的年度限额、重复债券、负数储备、错年账和无效还款", () => {
  const s = base();
  issueBond(s, 1000, 3);
  buyGrain(s, 10);
  for (const change of [
    (g: Game) => (g.fiscal.plan.caps.购粮 = 5),
    (g: Game) => g.fiscal.bonds.push(g.fiscal.bonds[0]),
    (g: Game) => (g.fiscal.stores = -5),
    (g: Game) => (g.fiscal.current!.start = 181),
    (g: Game) => (g.fiscal.bonds[0].paid = 2000),
  ]) {
    const g = structuredClone(s);
    change(g);
    assert.equal(valid(g), false);
    assert.throws(() => decode(JSON.stringify(g)));
  }
});
test("收税前先看可用库钱，预警含提前到期的债，不预扣收税日到期款", () => {
  const s = base();
  s.money = 1200;
  assert.ok(outlook(s).left > 0);
  assert.equal(outlook(s).shortfall, 29 * payroll(s) - 1200);
  const first = quoteBond(s, 1000, 3);
  assert.equal(issueBond(s, 1000, 3), "");
  s.day = 1;
  const next = quoteBond(s, 1000, 3);
  assert.equal(issueBond(s, 1000, 3), "");
  s.day = 89;
  assert.equal(transferReserve(s, "封存库钱", s.money), "");
  assert.equal(outlook(s).shortfall, 0);
  s.day = 90;
  settleBonds(s);
  assert.equal(
    outlook(s).shortfall,
    29 * payroll(s) + first.total + next.total,
  );
});
test("元旦到期国债在新年扣本息，旧年仍列未清本息，新档不会重复偿还", () => {
  const s = base(),
    q = quoteBond(s, 1500, 6);
  assert.equal(issueBond(s, 1500, 6), "");
  s.day = 179;
  advance(s, 1);
  const old = s.fiscal.history[0];
  assert.equal(old.debt, q.total);
  assert.equal(old.amounts.举债, 1500);
  assert.equal(old.amounts.利息, 0);
  assert.equal(ledger(s).amounts.还本, 1500);
  assert.equal(ledger(s).amounts.利息, q.fee);
  const g = reload(s);
  settleBonds(g);
  assert.deepEqual(g, s);
});
