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
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  zhouCampaign,
  declareWar,
  valid,
  start,
  tick,
  CENTRAL,
  settleWar,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { enemyRelief, opposition } from "./opposition.ts";
import { activeIntel, newIntel, type Target } from "./intel-state.ts";
import { dispatch, estimate, processIntel, recall } from "./intelligence.ts";
import { capture, rivalFor, service, foreignStaff } from "./command.ts";
import { whitePeace } from "./war.ts";
const scout: Target = { kind: "刺探军情", target: "太原", enemy: 1 };
const cut: Target = { kind: "破坏粮道", target: "辽州", enemy: 1 };
const trick: Target = { kind: "反间计", target: "杨业", enemy: 1 };
const recruit: Target = { ...trick, kind: "策反敌将" };
const base = () => {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  return s;
};
function send(s: Game, r: Target, random = 0) {
  assert.equal(
    dispatch(s, r, () => random),
    "",
  );
  return s.intel.orders.at(-1)!;
}
function reload(s: Game) {
  assert.ok(valid(s));
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
test("旧档保持商路、月报和迁徙，密探初始待命", () => {
  const raw = readFileSync(
    new URL("./fixtures/v32-trade.json", import.meta.url),
    "utf8",
  );
  assert.deepEqual(decode(raw), {
    ...withGovernors(JSON.parse(raw)),
    version: 69,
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
    intel: newIntel(),
  });
});
test("跨日密令计程扣款只一次，抵达暂停，推演敌军不触动守军", () => {
  const s = base(),
    control = base(),
    money = s.money,
    points = s.points;
  const before = estimate(s, recruit).chance;
  const o = send(s, scout);
  assert.equal(s.money, money - 180);
  assert.equal(s.points, points - 1);
  assert.ok(o.due > 1);
  advance(s, o.due - 1);
  assert.equal(s.intel.reports.length, 0);
  const g = reload(s);
  advance(g, 30);
  advance(control, o.due);
  assert.equal(g.day, o.due);
  assert.equal(g.money, control.money - 180);
  assert.deepEqual(g.cities, control.cities);
  assert.deepEqual(g.invasions, control.invasions);
  assert.match(g.intel.reports[0].detail, /驰援/);
  assert.match(g.intel.reports[0].detail, /推演/);
  assert.equal(g.intel.unread, 1);
  assert.equal(estimate(g, recruit).chance, before + 15);
  const done = reload(g);
  processIntel(done);
  assert.deepEqual(done, g);
});
test("失败戒备限于该国三十日，读档不改变派遣时的判定", () => {
  const s = base(),
    other: Target = { ...scout, enemy: 3, target: "金陵" };
  const chance = estimate(s, recruit).chance,
    far = estimate(s, other).chance;
  const baseChance = estimate(s, trick).chance;
  const order = send(s, scout, 0.99);
  const copy = reload(s);
  advance(copy, 20);
  assert.equal(copy.intel.reports[0].outcome, "失手");
  assert.equal(estimate(copy, recruit).chance, Math.max(5, chance - 15));
  assert.equal(estimate(copy, trick).chance, baseChance - 15);
  assert.equal(estimate(copy, other).chance, far);
  copy.day = order.due + 30;
  processIntel(copy);
  assert.equal(estimate(copy, recruit).chance, chance);
});
test("反间停职影响敌将任命及迎战，策反后可直接领军，原国不能重复任用", () => {
  const s = base(),
    id = s.officers.findIndex((o) => o.name === "杨业"),
    old = s.officers[id].loyal,
    prior = estimate(s, recruit).chance;
  assert.equal(rivalFor(s, 1, 3), "杨业");
  send(s, trick);
  advance(s, 20);
  assert.equal(s.officers[id].loyal, old - 15);
  assert.ok(!foreignStaff(s, 1).some((p) => p.id === id));
  assert.notEqual(rivalFor(s, 1, 3), "杨业");
  assert.ok(estimate(s, recruit).chance > prior);
  const g = reload(s);
  send(g, recruit);
  advance(g, 20);
  assert.equal(service(g, id), g.side);
  assert.equal(g.officers[id].loyal, 55);
  assert.equal(g.intel.effects.length, 0);
  assert.notEqual(rivalFor(g, 1, 3), "杨业");
  assert.ok(dispatch(g, recruit));
  assert.equal(start(g, 4, id, [{ source: CENTRAL, count: 8000 }], 2), "");
  reload(g);
});
test("停职到期复任，停职者也在灭国俘册之列", () => {
  const s = base();
  send(s, trick);
  advance(s, 20);
  const g = reload(s);
  declareWar(g, 1);
  capture(g, g.conflicts[0]);
  assert.ok(
    g.conflicts[0].generals.some((x) => g.officers[x.id].id === "杨业"),
  );
  s.day += 30;
  processIntel(s);
  assert.equal(rivalFor(s, 1, 3), "杨业");
});
test("断粮影响首刻实际增援及反击，读档不重扣，议和后恢复", () => {
  const s = base();
  assert.ok(dispatch(s, cut));
  declareWar(s, 1);
  const normal = enemyRelief(s, 4).total;
  send(s, cut);
  advance(s, 10);
  assert.equal(enemyRelief(s, 4).total, Math.floor(normal / 2));
  const peace = reload(s);
  assert.equal(settleWar(peace, 1, { ...whitePeace(), cash: -4000 }), "");
  assert.ok(!activeIntel(peace, cut.kind, 1));
  assert.equal(enemyRelief(peace, 4).total, normal);
  assert.equal(start(s, 4, 1, [{ source: CENTRAL, count: 8000 }], 2), "");
  // The sortie may depart in heavy rain. Inspect first contact, not a fixed date.
  advance(s, s.fronts[0].arrival - s.day);
  const b = s.battle!,
    before = b.foes;
  assert.ok(b);
  const uncut = structuredClone(s);
  uncut.intel.effects = [];
  assert.equal(
    opposition(s, b, 80).pressure,
    0.8 * opposition(uncut, b, 80).pressure,
  );
  tick(s);
  assert.equal(b.foes, before + Math.floor(enemyRelief(uncut, 4).total / 2));
  const g = reload(s);
  tick(g);
  assert.equal(g.battle!.foes, b.foes);
  assert.deepEqual(s.cities, g.cities);
});
test("易主、停战、将领已被俘或出征时撤回，禁止复制将领", () => {
  const s = base();
  declareWar(s, 1);
  send(s, scout);
  send(s, cut);
  send(s, recruit);
  s.cities[3].owner = 3;
  s.wars[1] = false;
  capture(s, s.conflicts[0]);
  s.day = 15;
  processIntel(s);
  assert.equal(s.intel.reports.length, 3);
  assert.ok(s.intel.reports.every((r) => r.outcome === "撤回"));
  assert.equal(s.officers[23].hired, false);
  const g = base();
  send(g, recruit);
  g.invasions.push({ leader: "杨业" } as Game["invasions"][number]);
  g.day = 15;
  processIntel(g);
  assert.equal(g.intel.reports[0].outcome, "撤回");
  assert.ok(dispatch(g, trick));
});
test("白银与政令不足、重复、超人数或伪造目标均不扣钱，撤回不退款", () => {
  const s = base();
  send(s, trick);
  assert.ok(dispatch(s, recruit));
  send(s, scout);
  send(s, { ...scout, target: "金陵", enemy: 3 });
  const before = structuredClone(s);
  assert.ok(dispatch(s, { ...scout, target: "幽州", enemy: 2 }));
  assert.deepEqual(s, before);
  assert.equal(recall(s, trick), "");
  assert.equal(s.money, before.money);
  assert.equal(s.intel.orders.length, 2);
  assert.ok(dispatch(s, { ...trick, target: "赵匡胤" }));
  assert.ok(dispatch(s, { ...scout, target: "开封" }));
  s.points = 0;
  assert.ok(dispatch(s, trick));
  s.points = 10;
  s.money = 10;
  assert.ok(dispatch(s, trick));
  assert.equal(s.money, 10);
  reload(s);
});
test("损坏密令拒绝加载，同日回报不漏结", () => {
  const s = base();
  send(s, trick);
  send(s, scout);
  const g = reload(s);
  g.intel.orders[0].roll = 100;
  assert.equal(valid(g), false);
  g.intel.orders[0].roll = 0;
  g.intel.orders[0].target = "虚构";
  assert.equal(valid(g), false);
  s.intel.orders[1].due = s.intel.orders[0].due;
  advance(s, 15);
  assert.equal(s.intel.unread, 2);
  assert.equal(s.intel.orders.length, 0);
  reload(s);
});
test("同一国可分城刺探，情报加成不叠加", () => {
  const s = base(),
    chance = estimate(s, recruit).chance;
  send(s, scout);
  assert.ok(dispatch(s, scout));
  send(s, { ...scout, target: "辽州" });
  s.day = 10;
  processIntel(s);
  assert.equal(estimate(s, recruit).chance, chance + 15);
  assert.equal(s.intel.reports.length, 2);
  reload(s);
});
