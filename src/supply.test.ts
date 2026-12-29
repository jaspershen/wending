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
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  CENTRAL,
  finish,
  isFront,
  zhouCampaign,
  redirect,
  retask,
  returnHome,
  settleWar,
  start,
  sum,
  tick,
  rations,
  type Front,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { whitePeace } from "./war.ts";
import { enemyRelief } from "./opposition.ts";
import { autoMuster, commissionMission, runMissions } from "./strategy.ts";
import {
  demand,
  issue,
  roadTo,
  siegeCut,
  supplyDay,
  supplyOrder,
} from "./supply.ts";
const file = (n: string) =>
  readFileSync(new URL("./fixtures/" + n + ".json", import.meta.url), "utf8");
function base() {
  const s = zhouCampaign(1, 959);
  s.grain = 250000;
  s.money = 50000;
  s.story = 3;
  s.extended = true;
  s.nextRaid = 1000;
  return s;
}
function attack(mode = 3) {
  const s = base();
  assert.equal(start(s, 4, 1, 8000, mode, false, -1, CENTRAL), "");
  return s;
}
function restore(s: Game) {
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
function days(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const d = s.day;
    advance(s, 1, () => 0.9);
    assert.equal(s.day, d + 1);
  }
}
function order(s: Game, load = 1000, local = false) {
  return supplyOrder(s, 4, { type: "运粮", load, local });
}
test("旧档维持原账，旧战役照常直供，新战役启用随军仓", () => {
  const raw = file("v35-chronicle");
  assert.deepEqual(decode(raw), {
    ...withGovernors(JSON.parse(raw)),
    version: 61,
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
  });
  const s = attack(),
    b = s.fronts[0];
  delete b.train;
  b.spent = 1200;
  const g = decode(JSON.stringify({ ...s, version: 35 })),
    before = g.grain;
  assert.equal(g.grain, s.grain);
  assert.equal(g.fronts[0].train, undefined);
  tick(g, g.fronts[0]);
  assert.equal(g.grain, before - 44);
  assert.equal(start(g, 5, 2, 6000, 3, false, -1, CENTRAL), "");
  assert.equal(g.fronts[1].train?.stock, 1000);
  restore(g);
});
test("十万人按七日战粮预支，粮不足不宣战不动兵；八千人交战只扣营粮", () => {
  const s = base(),
    rows = autoMuster(s, 4, 100000);
  assert.equal(issue(100000), 7774);
  s.grain = issue(100000) - 1;
  const before = structuredClone(s);
  assert.ok(start(s, 4, 1, rows, 3));
  assert.deepEqual(s, before);
  s.grain++;
  assert.equal(start(s, 4, 1, rows, 3), "");
  assert.equal(s.grain, 0);
  assert.equal(s.fronts[0].train?.stock, 7574);
  const g = attack();
  const b = g.fronts[0],
    left = g.grain;
  assert.equal(left, 248800);
  tick(g, b);
  assert.equal(b.train!.stock, 956);
  assert.equal(b.spent, 244);
  assert.equal(g.grain, left);
  finish(g, "大捷", b);
  finish(g, "大捷", b);
  assert.equal(g.grain, 250000 - 244 + 2600);
  assert.equal(g.conflicts[0].spent, 244);
});
test("京仓与军区路径不同，运费一次入账，重读不复制粮队，行军日粮照扣", () => {
  const s = attack(),
    t = s.fronts[0].train!,
    cash = s.money,
    food = s.grain;
  assert.deepEqual(
    roadTo(s, 4).path.map((i) => s.cities[i].name),
    ["开封", "卫州", "潞州", "辽州"],
  );
  assert.equal(roadTo(s, 4).days, 5);
  assert.equal(roadTo(s, 4, true).days, 2);
  assert.equal(order(s, 500, true), "");
  assert.ok(order(s));
  assert.equal(s.money, cash - 100);
  assert.equal(s.conflicts[0].expense, 100);
  assert.equal(s.grain, food - 520);
  days(s, 1);
  assert.equal(t.convoy!.left, 1);
  const g = restore(s);
  days(g, 1);
  assert.equal(g.fronts[0].train!.stock, 1500);
  assert.equal(g.fronts[0].train!.convoy, null);
  assert.equal(g.grain, food - 520 - 2 * rations(g));
  restore(g);
});
test("在途粮道失守退还实粮，国仓无路时军区仍可接济", () => {
  const s = attack(),
    b = s.fronts[0];
  assert.equal(order(s), "");
  const g = s.grain;
  const lost = b.train!.convoy!.path[1];
  s.cities[lost].owner = 1;
  supplyDay(s, b);
  assert.equal(s.grain, g + 1000);
  assert.equal(b.spent, 300);
  assert.equal(b.train!.convoy, null);
  assert.ok(!roadTo(s, 4).path.includes(lost));
  s.invasions.push({ target: 0 } as Game["invasions"][number]);
  supplyDay(s, b);
  assert.equal(roadTo(s, 4).days, 0);
  assert.ok(b.train!.blocked);
  assert.equal(order(s), "粮道不通");
  assert.equal(order(s, 300, true), "");
});
test("自动补给预留三日口粮，多线各自计粮，无钱或重复配械不扣费", () => {
  const s = attack();
  assert.equal(start(s, 5, 2, 5000, 3, false, -1, CENTRAL), "");
  const [a, b] = s.fronts;
  a.train!.stock = 0;
  const copy = structuredClone(b);
  s.grain = 3 * rations(s);
  supplyDay(s, a);
  assert.equal(a.train!.convoy, null);
  s.grain += 150;
  supplyDay(s, a);
  assert.ok(a.train!.convoy);
  assert.ok(s.grain >= 3 * rations(s));
  s.money = 479;
  const gear = { type: "军械" as const, value: 1 };
  assert.ok(supplyOrder(s, 4, gear));
  s.money++;
  assert.equal(supplyOrder(s, 4, gear), "");
  assert.ok(supplyOrder(s, 4, gear));
  assert.equal(s.money, 0);
  assert.deepEqual(b, copy);
  restore(s);
});
test("围城期间没有交锋，粮、城门、士气、密探和首刻敌援同步结算", () => {
  const s = attack(0),
    b = s.fronts[0],
    wall = b.wall;
  assert.equal(supplyOrder(s, 4, { type: "围城", value: 3 }), "");
  days(s, 3);
  assert.equal(s.battle, null);
  assert.equal(b.train!.held, 0);
  const spy = restore(s);
  spy.intel.effects.push({
    kind: "破坏粮道",
    target: s.cities[4].id,
    enemy: 1,
    until: 30,
  });
  days(spy, 3);
  days(s, 3);
  assert.ok(spy.fronts[0].wall < b.wall);
  assert.equal(b.duration, 0);
  assert.equal(b.will, 68);
  assert.ok(b.wall < wall);
  assert.equal(siegeCut(b), 24);
  assert.equal(b.train!.stock, 1000 - demand(b) * 3);
  days(s, 1);
  assert.equal(s.battle, b);
  const relief = enemyRelief(s, 4, 1, 24);
  assert.ok(relief.total > 0);
  const initial = b.foes;
  tick(s);
  assert.equal(b.foes, initial + relief.total);
  const g = restore(s);
  tick(g);
  assert.equal(g.battle!.foes, b.foes);
});
test("旧命令改成直攻能提前解围，营粮不够不空等", () => {
  for (const manual of [true, false]) {
    const s = attack(0),
      b = s.fronts[0];
    assert.equal(supplyOrder(s, 4, { type: "围城", value: 9 }), "");
    days(s, 4);
    assert.equal(b.train!.held, 1);
    if (manual) assert.equal(supplyOrder(s, 4, { type: "围城", value: 0 }), "");
    else {
      b.train!.stock = 0;
      b.train!.auto = false;
    }
    days(s, 1);
    assert.equal(s.battle, b);
    restore(s);
  }
});
test("缺粮压低士气和伤害，直接指挥每两刻运一日，补给抵达后恢复", () => {
  const s = attack(0);
  days(s, 3);
  const b = s.battle!;
  assert.ok(isFront(b));
  const g = restore(s);
  b.train!.stock = 0;
  b.train!.auto = false;
  tick(s);
  tick(g);
  assert.ok(b.morale < g.battle!.morale);
  assert.ok(sum(b.enemy) > sum(g.battle!.enemy));
  assert.equal(b.train!.hungry, 1);
  const m = attack(0);
  days(m, 2);
  assert.equal(order(m, 300, true), "");
  days(m, 1);
  const t = (m.battle as Front).train!;
  assert.equal(t.convoy!.left, 1);
  t.stock = 0;
  tick(m);
  assert.equal(t.hungry, 1);
  tick(m);
  assert.equal(t.stock, 300);
  assert.equal(t.hungry, 0);
  restore(m);
});
test("城门未破时投石车提高破门伤害，盾车减伤，战报计入军费", () => {
  function gate(i: number) {
    const s = attack(0);
    if (i) assert.equal(supplyOrder(s, 4, { type: "军械", value: i }), "");
    days(s, 3);
    const b = s.battle!;
    b.phase = 1;
    b.tick = 0;
    b.duration = 3;
    b.wall = 5000;
    b.order = [5, 5, 5];
    tick(s);
    return { wall: b.wall, men: sum(b.ours), expense: s.conflicts[0].expense };
  }
  const plain = gate(0),
    stone = gate(1),
    shield = gate(2);
  assert.ok(stone.wall < plain.wall);
  assert.equal(stone.men, plain.men);
  assert.equal(stone.expense, 480);
  assert.ok(shield.men > plain.men);
  assert.equal(shield.wall, plain.wall);
  assert.equal(shield.expense, 360);
});
test("撤军、改派、和议与全军归营结清在途粮，余粮不重复退回", () => {
  for (const action of ["撤", "改", "和", "归"]) {
    const s = attack(),
      b = s.fronts[0];
    assert.equal(order(s), "");
    if (action === "撤") assert.equal(redirect(s, 4, 0, false), "");
    if (action === "改") assert.equal(retask(s, b.banner!.id, 126), "");
    if (action === "和")
      assert.equal(settleWar(s, 1, { ...whitePeace(), cash: -900 }), "");
    if (action === "归") assert.equal(returnHome(s, "all", true), "");
    assert.equal(s.grain, 250000 - 300 - (action === "改" ? 1200 : 0), action);
    assert.equal(s.conflicts[0].spent, 300);
    restore(s);
  }
});
test("自主军团无望获援时先撤军并请旨，保留番号", () => {
  const s = base();
  assert.equal(
    commissionMission(
      s,
      3,
      111,
      1,
      { name: "南征军", deputies: [], generals: [] },
      autoMuster(s, 111, 100000),
      { goal: "攻灭", days: 360, interval: 10 },
    ),
    "",
  );
  for (let i = 0; i < 20 && !s.fronts.length; i++) days(s, 1);
  const b = s.fronts[0];
  assert.ok(b);
  b.train!.auto = false;
  b.train!.stock = 0;
  b.train!.hungry = 2;
  runMissions(s);
  assert.equal(s.fronts.length, 0);
  assert.equal(s.legions[0].banner.name, "南征军");
  assert.equal(s.legions[0].banner.mission!.status, "暂停");
  assert.match(s.legions[0].banner.mission!.note, /军粮告急/);
  restore(s);
});
test("实际围城存档可续办，拒收负粮、伪造路线和超期粮队", () => {
  const s = decode(file("v36-supply"));
  assert.equal(s.fronts[0].train!.held, 1);
  const good = restore(s);
  days(good, 1);
  assert.equal(good.fronts[0].train!.convoy, null);
  for (const change of [
    (f: Front) => (f.train!.stock = -1),
    (f: Front) => (f.train!.convoy!.path = [0, 4]),
    (f: Front) => (f.train!.convoy!.left = 999),
    (f: Front) => (f.train!.held = 20),
  ]) {
    const bad = structuredClone(s);
    change(bad.fronts[0]);
    assert.throws(() => decode(JSON.stringify(bad)));
  }
});
