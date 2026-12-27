import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  choose,
  available,
  council,
  delegate,
  finish,
  zhouCampaign,
  settleWar,
  sortie,
  objectives,
  valid,
  totalArmy,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import {
  autoMuster,
  commissionMission,
  intervene,
  setMission,
  force,
  type Mandate,
} from "./strategy.ts";
import { ongoing, courtSeat } from "./war.ts";

const order: Mandate = { goal: "攻灭", days: 360, interval: 10 };
const staff = { name: "南征军", deputies: [], generals: [] };
function setup(spec = order, emperor = false) {
  const s = zhouCampaign(1, 959);
  s.nextRaid = 1000;
  s.story = 3;
  s.grain = 300000;
  if (emperor) {
    s.trust = 100;
    s.glory = 100;
    s.event = "陈桥驿变";
    assert.equal(choose(s, 1), "");
    s.extended = true;
  }
  assert.equal(council(s, "招揽", 10), "");
  const rows = autoMuster(s, 111, 100000),
    before = totalArmy(s);
  assert.ok(rows.length > 1);
  assert.equal(commissionMission(s, 3, 111, 10, staff, rows, spec), "");
  assert.equal(force(s.legions[0]), 100000);
  assert.equal(totalArmy(s), before);
  assert.equal(s.officers[s.legions[0].leader].name, "曹彬");
  return s;
}
function days(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const prior = s.day;
    advance(s, 1, () => 0.9);
    assert.equal(s.day, prior + 1);
    assert.ok(valid(s), "第 " + s.day + " 日存档应可用");
  }
}
function roundtrip(s: Game) {
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
test("曹彬率十万攻金陵，旬报后可奉旨受降，保留建制", () => {
  const s = setup(),
    seat = courtSeat(s, 3);
  days(s, 10);
  assert.equal(s.fronts[0].target, seat);
  assert.match(s.reports[0], /曹彬奏报.*第 10 日.*金陵.*士气.*折损/);
  const g = roundtrip(s);
  days(g, 3);
  assert.equal(g.wars[3], true);
  assert.equal(ongoing(g, 3)?.envoy, "投降");
  assert.equal(settleWar(g, 3, null), "");
  assert.equal(g.fronts.length, 0);
  assert.equal(g.legions[0].banner.mission?.status, "完成");
  assert.match(g.legions[0].review, /受降/);
  roundtrip(g);
});
test("连取三州后停驻，重下军令不重置军团战绩", () => {
  const s = setup({ ...order, goal: "连取三州" });
  days(s, 28);
  const a = s.legions[0];
  assert.equal(a.banner.mission?.status, "完成");
  assert.equal(a.banner.victories, 3);
  assert.equal(a.banner.mission?.losses, 100000 - force(a));
  assert.equal(setMission(s, 1, order, 3), "");
  days(s, 1);
  assert.equal(s.fronts[0].banner?.victories, 3);
  assert.equal(s.fronts[0].banner?.mission?.won, 0);
  roundtrip(s);
});
test("夺都不同于攻灭，京师陷落即止", () => {
  const s = setup({ ...order, goal: "夺都" });
  days(s, 16);
  assert.equal(s.wars[3], true);
  assert.equal(s.legions[0].banner.mission?.won, 1);
  assert.equal(s.legions[0].banner.mission?.status, "完成");
  roundtrip(s);
});
test("接管接战中的军团，调度后可继续自主或撤销军令", () => {
  const s = setup();
  days(s, 9);
  const b = s.fronts[0];
  assert.equal(intervene(s, 1, "接管"), "");
  assert.equal(s.battle, b);
  assert.equal(s.fronts.length, 0);
  roundtrip(s);
  assert.equal(delegate(s), "");
  assert.equal(intervene(s, 1, "恢复"), "");
  roundtrip(s);
  assert.equal(intervene(s, 1, "撤令"), "");
  days(s, 9);
  assert.equal(s.legions[0].banner.mission?.status, "终止");
  assert.ok(intervene(s, 1, "恢复"));
  roundtrip(s);
});
test("集结期间暂停，粮草不足时请示，补粮后出击，重创后撤回", () => {
  const s = setup();
  assert.equal(intervene(s, 1, "暂停"), "");
  days(s, 8);
  assert.equal(s.fronts.length, 0);
  s.grain = 3000;
  assert.equal(intervene(s, 1, "恢复"), "");
  days(s, 1);
  assert.match(s.legions[0].banner.mission!.note, /粮草不足/);
  s.grain = 100000;
  assert.equal(intervene(s, 1, "恢复"), "");
  days(s, 4);
  s.fronts[0].morale = 12;
  days(s, 1);
  assert.equal(s.fronts.length, 0);
  assert.equal(s.legions[0].banner.mission?.status, "暂停");
  assert.equal(
    s.legions[0].banner.mission?.losses,
    100000 - force(s.legions[0]),
  );
  roundtrip(s);
});
test("两个军团独立选城，手动指定的目标取代原令", () => {
  const s = setup();
  const leader = s.officers.findIndex((_, i) => i > 0 && available(s, i));
  assert.equal(
    commissionMission(
      s,
      3,
      111,
      leader,
      { ...staff, name: "偏师" },
      autoMuster(s, 111, 45000),
      order,
    ),
    "",
  );
  days(s, 9);
  assert.equal(new Set(s.fronts.map((b) => b.target)).size, 2);
  roundtrip(s);
  const g = setup();
  intervene(g, 1, "暂停");
  days(g, 7);
  assert.equal(sortie(g, 1, objectives(g, 3)[0]), "");
  assert.equal(g.fronts[0].banner?.mission, undefined);
  roundtrip(g);
});
test("月报、期限与兵力不足的保护", () => {
  const s = setup({ ...order, interval: 30, days: 90 }, true);
  assert.deepEqual(autoMuster(s, 111, 1e9), []);
  assert.deepEqual(autoMuster(s, 111, 0), []);
  days(s, 30);
  assert.match(s.reports.join(" "), /曹彬奏报.*第 30 日/);
  assert.equal(s.reports.filter((r) => r.includes("曹彬奏报")).length, 1);
  days(s, 63);
  assert.equal((s.legions[0] ?? s.fronts[0]).banner?.mission?.status, "终止");
  roundtrip(s);
});
test("旧档不擅自出兵，新档校验军令期限与进度", () => {
  const s = setup(),
    g = decode(JSON.stringify({ ...s, version: 28 }));
  assert.equal(g.legions[0].banner.mission, undefined);
  days(g, 10);
  assert.equal(g.fronts.length, 0);
  const m = s.legions[0].banner.mission!;
  m.interval = 2;
  assert.equal(valid(s), false);
  m.interval = 10;
  m.won = 7;
  assert.equal(valid(s), false);
});
test("战败后暂停请示，不循环送兵", () => {
  const s = setup();
  days(s, 9);
  finish(s, "败退", s.fronts[0], () => 0.99);
  days(s, 5);
  assert.equal(s.fronts.length, 0);
  assert.equal(s.legions[0].banner.mission?.status, "暂停");
  roundtrip(s);
});
test("称帝后不受降也可连战至全境平定，无需逐城下令", () => {
  const s = setup({ ...order, days: 0 }, true);
  s.grain = 600000;
  // The emperor handles coalition raids while Cao Bin keeps his original order.
  s.money = 50000;
  for (let i = 0; i < 240 && s.wars[3]; i++) {
    while (s.event === "边关急报") assert.equal(choose(s, 1), "");
    days(s, 1);
  }
  assert.equal(s.wars[3], false);
  assert.equal(
    s.cities.some((c) => c.owner === 3),
    false,
  );
  assert.equal(s.legions[0].banner.mission?.status, "完成");
  assert.equal(s.legions[0].banner.mission?.won, 21);
  assert.match(s.legions[0].review, /攻灭/);
  roundtrip(s);
});
test("阵前改令从当下兵力起算，奏报列明新克州城", () => {
  const s = setup();
  days(s, 9);
  const start = force(s.fronts[0]);
  assert.ok(start < 100000);
  assert.equal(setMission(s, 1, order, 3), "");
  roundtrip(s);
  days(s, 10);
  assert.match(s.reports[0], /新克金陵/);
  const a = s.fronts[0] ?? s.legions[0];
  assert.ok(s.reports[0].includes((start - force(a)).toLocaleString("en-US")));
  roundtrip(s);
});
