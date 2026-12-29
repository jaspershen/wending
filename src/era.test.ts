import { silverFixture } from "./legacy-roster.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adjudicate, dual, proposals, reign } from "./era.ts";
import { biographyText } from "./annals.ts";
import {
  advance,
  newCampaign,
  valid,
  type Game,
  closeBattle,
  sortie,
  isFront,
  finish,
  start,
  CENTRAL,
  PERSONAL,
  declareWar,
} from "./game.ts";
import { decode } from "./migration.ts";
import {
  capturedRuler,
  courtPressure,
  leverage,
  sealForce,
  courtSeat,
} from "./war.ts";
import { appointCabinet } from "./deliberation.ts";
import { abdicate, designate, teach } from "./dynasty.ts";
import {
  foreignStaff,
  service,
  rebelRealm,
  domestic,
  sovereigns,
} from "./command.ts";
import { geo } from "./atlas-data.ts";
import { frontierId, realmsOfFrontier, sites, oldTowns } from "./frontier.ts";
import { leaders } from "./foreign.ts";
import { court } from "./foreign-state.ts";
import { staffFor } from "./doctrine.ts";
import { district } from "./regions.ts";
import { realms } from "./realms.ts";
function go(s: Game, n: number) {
  for (let i = 0; i < n && !s.battle && !s.event && !s.ending; i++)
    advance(s, 1, () => 0.999);
}
function reload(s: Game) {
  assert.ok(valid(s));
  const t = decode(JSON.stringify(s));
  assert.deepEqual(t, s);
  return t;
}
test("建隆开局，群臣三议与御定均可颁诏，历史按颁诏日换号，读档和导出不改旧年号", () => {
  const s = newCampaign(1, 959);
  assert.equal(dual(s), "960年1月1日 · 建隆元年");
  assert.equal(appointCabinet(s), "");
  go(s, 30);
  assert.equal(s.calendar.petition?.reason, "立国满月");
  const g = reload(s),
    p = proposals(g);
  assert.equal(new Set(p.map((x) => x.name)).size, 3);
  for (const choice of p) {
    const t = structuredClone(g);
    assert.equal(adjudicate(t, choice.name), "");
    assert.equal(t.calendar.edicts[0].by, choice.by);
    assert.equal(reign(t), choice.name + "元年");
    assert.equal(t.calendar.petition, null);
    assert.ok(adjudicate(t, "永昌"));
    reload(t);
  }
  assert.equal(adjudicate(g, null), "");
  assert.equal(reign(g), "建隆元年");
  assert.equal(g.calendar.petition, null);
  go(g, 1);
  assert.equal(adjudicate(g, " 景泰 "), "");
  go(g, 1);
  assert.equal(adjudicate(g, "承平"), "");
  assert.equal(reign(g, 210), "建隆元年");
  assert.equal(reign(g, 211), "景泰元年");
  assert.equal(reign(g, 212), "承平元年");
  assert.ok(biographyText(g).includes("景泰元年"));
  assert.ok(!proposals(g).some((p) => p.name === "承平"));
  reload(g);
});
test("年内启用新号后，岁首进二年并上表，传位后新君可另定年号", () => {
  const s = newCampaign(1, 959);
  s.nextRaid = 90000;
  s.extended = true;
  s.money = s.grain = 1000000;
  go(s, 179);
  assert.equal(adjudicate(s, "天和"), "");
  go(s, 180);
  assert.equal(dual(s), "960年12月30日 · 天和元年");
  go(s, 1);
  assert.equal(dual(s), "961年1月1日 · 天和二年");
  assert.equal(s.calendar.petition?.reason, "岁首布新");
  assert.equal(adjudicate(s, null), "");
  assert.equal(designate(s, "赵德昭"), "");
  assert.equal(teach(s, "赵德昭", 1), "");
  go(s, 30);
  assert.equal(abdicate(s, "赵德昭"), "");
  go(s, 1);
  assert.equal(s.calendar.petition?.reason, "新君即位");
  assert.equal(adjudicate(s, "绍兴"), "");
  assert.equal(reign(s), "绍兴元年");
  reload(s);
});
test("空名、重复年号、非汉字、非法日期不可写入", () => {
  const s = newCampaign(),
    before = structuredClone(s);
  for (const name of ["", "建隆", "显德", "天下大吉福", "元年", "<x>", "ABC"])
    assert.ok(adjudicate(s, name));
  assert.deepEqual(s, before);
  assert.equal(adjudicate(s, "隆昌"), "");
  go(s, 1);
  assert.ok(adjudicate(s, "隆昌"));
  s.calendar.edicts[0].day = s.day + 1;
  assert.throws(() => decode(JSON.stringify(s)));
});
function take(s: Game, city: number, leader: number, n: number) {
  assert.equal(
    start(s, city, leader, n, 0, false, -1, leader ? CENTRAL : PERSONAL),
    "",
  );
  go(s, 24);
  assert.equal(s.battle?.target, city);
  if (s.battle?.clash && isFront(s.battle)) {
    const key = s.battle.banner!.id;
    finish(s, "大捷");
    closeBattle(s);
    assert.notEqual(s.cities[city].owner, s.side);
    assert.equal(sortie(s, key, city, 0), "");
    go(s, 24);
    assert.equal(s.battle?.target, city);
  }
  finish(s, "大捷");
  closeBattle(s);
  assert.equal(s.cities[city].owner, s.side);
}
test("夺太原俘君后仍须夺取州城，改难度不改变已结算的降表条件", () => {
  const s = newCampaign(1, 959);
  take(s, 4, 2, 12000);
  take(s, 3, 3, 37000);
  const w = s.conflicts[0];
  assert.ok(capturedRuler(w));
  assert.equal(courtPressure(s, w).needed, 3);
  assert.equal(leverage(s, w).cities, 7);
  assert.equal(leverage(s, w).surrender, false);
  assert.notEqual(w.envoy, "投降");
  s.difficulty = 0;
  assert.equal(leverage(s, w).surrender, false);
  const g = reload(s);
  take(g, 125, 0, 10000);
  assert.equal(g.conflicts[0].envoy, "投降");
  reload(g);
});
test("困难下封锁退路所需兵力更大，兵力不足则转往行都，休闲保留原门槛", () => {
  const s = newCampaign(2, 959);
  take(s, 4, 2, 12000);
  const n = s.cities[3].guards;
  assert.equal(sealForce(s, 3, n, 0), n);
  assert.ok(sealForce(s, 3, n, 2) > sealForce(s, 3, n, 1));
  take(s, 3, 3, 8000);
  assert.ok(courtSeat(s, 1) >= 0);
  assert.ok(s.conflicts[0].court[0].escape >= 0);
  assert.notEqual(s.conflicts[0].envoy, "投降");
  reload(s);
});
test("旧档扩图保留全体旧将、军令与条约，九方有军区、朝廷、主力、君主和可领兵将领", () => {
  const raw = JSON.parse(
    readFileSync(
      new URL("./fixtures/v59-rivals.json", import.meta.url),
      "utf8",
    ),
  );
  const s = decode(JSON.stringify(raw));
  assert.deepEqual(s.invasions, raw.invasions);
  assert.deepEqual(s.cities.slice(0, 284), raw.cities);
  assert.deepEqual(s.officers.slice(0, 44), raw.officers);
  assert.deepEqual(s.world, silverFixture(raw.world));
  assert.deepEqual(s.wars.slice(0, 70), raw.wars);
  assert.deepEqual(s.zones.slice(0, 28), raw.zones);
  assert.equal(reign(s), "建隆元年");
  reload(s);
  const g = newCampaign();
  assert.equal(realms(g).length, 18);
  for (const [k, r] of realmsOfFrontier.entries()) {
    const id = frontierId(k);
    assert.equal(sovereigns[id], r.ruler);
    assert.ok(!domestic(id) && court(g, id) && staffFor(g, id));
    assert.ok(leaders(g, court(g, id)!).every(Boolean));
    const seat = courtSeat(g, id);
    assert.equal(g.cities[seat].name, r.seat);
    assert.equal(district(seat, g).hub, seat);
    assert.equal(foreignStaff(g, id).length, 2);
    for (const name of r.staff) {
      const i = g.officers.findIndex((o) => o.id === name);
      assert.equal(service(g, i), id);
      assert.ok(domestic(rebelRealm(i)));
      assert.equal(sovereigns[rebelRealm(i)], name);
    }
    assert.equal(declareWar(g, id), "");
    reload(g);
  }
  assert.equal(geo.districts.length, oldTowns + sites.length);
  for (const d of geo.districts.slice(oldTowns))
    assert.ok(d.length > 10 && !/NaN|undefined/.test(d));
});
