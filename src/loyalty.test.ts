import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  advance,
  assemble,
  choose,
  plan,
  revoltPlan,
  check,
  CENTRAL,
  PERSONAL,
  closeBattle,
  fieldCounts,
  reason,
  available,
  council,
  declareWar,
  disposeOfficer,
  finish,
  zhouCampaign,
  start,
  totalArmy,
  valid,
  type Game,
} from "./game.ts";
import { district } from "./regions.ts";
import { review, pendingMerit } from "./loyalty.ts";
import { rebelRealm, rivalFor, service, detained } from "./command.ts";
import { courtPeople } from "./people.ts";
import { defectorRealm } from "./captivity.ts";
import { decode, migrate } from "./migration.ts";
import { realms } from "./realms.ts";

function setup() {
  const s = zhouCampaign();
  s.nextRaid = 200;
  s.story = 3;
  return s;
}
const accept = () => 0;
function through(s: Game, day: number, roll = accept) {
  while (s.day < day) {
    const before = s.day;
    advance(s, day - before, roll);
    assert.ok(s.day > before);
  }
  assert.ok(valid(s));
  assert.deepEqual(migrate(s), s);
}

test("战功从实战记入，第三功才开始计时，封官与加爵各有门槛且不改变军职", () => {
  const s = setup();
  for (const i of [1, 2, 3]) s.officers[i].merit = 2;
  assert.equal(
    start(s, 4, 1, 8000, 3, false, 2, undefined, "会齐再战", {
      name: "北征",
      deputies: [2],
      generals: [3],
    }),
    "",
  );
  finish(s, "大捷", s.fronts[0]);
  for (const i of [1, 2, 3])
    assert.equal(review(s.officers[i], s.day).first, 30);
  const o = s.officers[3],
    initial = o.loyal,
    money = s.money,
    points = s.points;
  assert.equal(council(s, "封官", 3), "");
  assert.equal(o.loyal, initial + 15);
  assert.equal(pendingMerit(o), 0);
  assert.ok(council(s, "封官", 3));
  assert.equal(council(s, "加爵", 3), "");
  assert.equal(o.loyal, 100);
  assert.equal(s.money, money - 2000);
  assert.equal(s.points, points - 2);
  assert.equal(o.merit, 3);
  assert.deepEqual([o.honors.office, o.honors.title], [1, 1]);
  assert.ok(!available(s, 3));
  assert.deepEqual(migrate(s), s);
});
test("久候未封每旬降低忠诚，赏赐只安抚，晋升后解除风险", () => {
  const s = setup(),
    o = s.officers[1];
  o.merit = 3;
  o.loyal = 35;
  through(s, 39);
  assert.equal(o.loyal, 35);
  through(s, 40);
  assert.equal(o.loyal, 30);
  assert.equal(o.honors.warned, 40);
  assert.equal(council(s, "赏赐", 1), "");
  assert.equal(o.loyal, 42);
  assert.equal(pendingMerit(o), 3);
  through(s, 50);
  assert.equal(o.loyal, 37);
  assert.equal(council(s, "加爵", 1), "");
  through(s, 80);
  assert.equal(o.loyal, 57);
  assert.equal(o.honors.warned, -1);
  assert.equal(o.honors.waiting, -1);
});
test("失意将领获预警后才会主动投敌，改投交战国，能领兵并再次招降", () => {
  const s = setup(),
    o = s.officers[1];
  declareWar(s, 1);
  o.loyal = 20;
  through(s, 10);
  assert.ok(o.hired);
  through(s, 20, () => 0.99);
  assert.ok(o.hired);
  through(s, 30);
  assert.equal(service(s, 1), 1);
  assert.equal(s.conflicts[0].captives.length, 0);
  assert.equal(rivalFor(s, 1, 4), o.name);
  assert.equal(start(s, 4, 2, 9000, 3), "");
  finish(s, "大捷", s.fronts[0]);
  assert.ok(detained(s, 1));
  assert.equal(disposeOfficer(s, 0, 1, true, accept), "");
  assert.equal(defectorRealm(s, 1), undefined);
  assert.ok(available(s, 1));
  assert.deepEqual(migrate(s), s);
});
test("地方主将据大营自立，只带六成城防军，副将接任，平叛后只入俘册一次", () => {
  const s = setup(),
    c = s.cities[1],
    z = district(1, s);
  z.chief = 1;
  z.deputy = 2;
  s.hq = 1;
  c.royal = 200;
  c.imperial = 500;
  c.guests = [{ home: 2, count: 1000 }];
  const total = totalArmy(s),
    force = Math.floor(c.guards * 0.6);
  const o = s.officers[1];
  o.loyal = 25;
  through(s, 20);
  const enemy = rebelRealm(1);
  assert.equal(c.owner, enemy);
  assert.equal(c.guards, force);
  assert.equal(totalArmy(s) + force, total);
  assert.equal(s.cities[s.hq].owner, s.side);
  assert.equal(z.chief, 2);
  assert.ok(s.wars[enemy]);
  assert.equal(courtPeople(s, enemy).ruler, o.name);
  assert.equal(realms(s).find((r) => r.id === enemy)?.guards, force);
  assert.equal(start(s, 1, 3, 10000, 3), "");
  assert.equal(s.fronts[0].rival, o.name);
  assert.deepEqual(migrate(s), s);
  finish(s, "大捷", s.fronts[0]);
  const w = s.conflicts[0];
  assert.equal(w.result, "攻灭");
  assert.equal(w.court.length, 0);
  assert.deepEqual(w.generals, [{ id: 1, action: "待处置" }]);
  assert.equal(disposeOfficer(s, 0, 1, true, accept), "");
  assert.equal(service(s, 1), s.side);
  assert.deepEqual(migrate(s), s);
});
test("京师主将、兵力不足的主将不能据城，出征中的将领不脱队", () => {
  const s = setup();
  district(0, s).chief = 1;
  district(1, s).chief = 2;
  s.cities[1].guards = 1999;
  for (const i of [1, 2, 3]) s.officers[i].loyal = 10;
  assert.equal(start(s, 4, 3, 9000, 3), "");
  finish(s, "大捷", s.fronts[0]);
  through(s, 20);
  assert.ok(s.officers[3].hired);
  for (const id of [0, 1]) assert.equal(s.cities[id].owner, s.side);
  for (const id of [1, 2]) assert.equal(service(s, id), 1);
});
test("旧档战功可用来提拔，不追扣忠诚，拒绝伪造官爵和重复归属", () => {
  const raw = JSON.parse(
    readFileSync(
      new URL("./fixtures/v17-defection.json", import.meta.url),
      "utf8",
    ),
  );
  raw.officers[2].merit = 7;
  const s = migrate(raw);
  const o = s.officers[2];
  assert.equal(o.loyal, raw.officers[2].loyal);
  assert.equal(pendingMerit(o), 0);
  assert.ok(!raw.officers[2].honors);
  s.points = 4;
  s.money = 5000;
  assert.equal(council(s, "封官", 2), "");
  assert.deepEqual(decode(JSON.stringify(s)), s);
  for (const change of [
    { title: 6 },
    { office: -1 },
    { credited: 8 },
    { waiting: s.day + 1 },
    { departures: 1, employer: 1 },
  ]) {
    const bad = structuredClone(s);
    Object.assign(bad.officers[2].honors, change);
    assert.ok(!valid(bad));
  }
});
test("被俘者不可受封，满级将领和玩家不再因积功而离心", () => {
  const prisoner = decode(
    readFileSync(
      new URL("./fixtures/v16-captives.json", import.meta.url),
      "utf8",
    ),
  );
  prisoner.officers[1].merit = 20;
  prisoner.money = 10000;
  prisoner.points = 4;
  for (const kind of ["封官", "加爵", "赏赐"])
    assert.match(council(prisoner, kind, 1), /未被俘/);
  const s = setup(),
    o = s.officers[1];
  o.merit = 15;
  s.money = 20000;
  for (const kind of ["封官", "加爵"]) {
    for (let k = 0; k < (kind === "封官" ? 4 : 5); k++) {
      s.points = 4;
      assert.equal(council(s, kind, 1), "");
    }
    assert.ok(council(s, kind, 1));
  }
  o.merit = 30;
  s.officers[0].merit = 30;
  through(s, 60);
  assert.equal(o.loyal, 100);
  assert.equal(s.officers[0].loyal, 100);
  assert.equal(pendingMerit(o), 0);
});
test("曾收编的敌将主动投敌后，可在同一场战争中再次处置", () => {
  const s = setup();
  start(s, 4, 1, 8000, 3);
  finish(s, "大捷", s.fronts[0]);
  assert.equal(disposeOfficer(s, 0, 23, true, accept), "");
  s.officers[23].loyal = 12;
  through(s, 20);
  assert.equal(s.conflicts[0].generals[0].action, "转投");
  assert.equal(service(s, 23), 1);
  assert.equal(start(s, 3, 3, 8500, 3), "");
  finish(s, "大捷", s.fronts[0]);
  assert.equal(disposeOfficer(s, 0, 23, true, accept), "");
  assert.deepEqual(migrate(s), s);
});

function monarch(path = 1) {
  const s = setup();
  s.day = 180;
  s.glory = s.trust = 95;
  s.fear = 97;
  s.nextRaid = 999;
  s.event = "陈桥驿变";
  assert.equal(choose(s, path), "");
  s.glory = 55;
  assert.equal(s.fear, 0);
  return s;
}

test("建宋和自立后只因失去最后一城落败，募兵、败退、大捷均不积猜忌", () => {
  for (const route of [1, 2]) {
    const s = monarch(route);
    const target = s.cities.findIndex((_, i) => !reason(s, i));
    assert.equal(start(s, target, 1, 9000, 3), "");
    finish(s, "大捷", s.fronts[0]);
    assert.equal(s.glory, 63);
    assert.ok(s.reports.some((r) => r.includes("声望 +8")));
    assert.equal(s.fear, 0);
    assert.equal(
      plan(s, { kind: 3, tier: 2, scope: "全国", limit: 3 }).fear,
      0,
    );
    assert.ok(council(s, "上表"));
    const next = s.cities.findIndex((_, i) => !reason(s, i));
    assert.equal(start(s, next, 3, 9000, 3), "");
    finish(s, "败退", s.fronts[0], () => 0.99);
    assert.equal(s.glory, 59);
    assert.equal(s.fear, 0);
    assert.deepEqual(migrate(s), s);
    s.fear = 100;
    check(s);
    assert.equal(s.ending, "");
    for (const c of s.cities) c.owner = 1;
    check(s);
    assert.equal(s.ending, "山河破碎");
  }
  const z = setup();
  z.fear = 93;
  assert.equal(start(z, 4, 1, 9000, 3), "");
  finish(z, "大捷", z.fronts[0]);
  assert.equal(z.ending, "奉诏解甲");
});

test("不满先预警，可及时赏赐。副将独自起兵，三成地方军随行，攻回叛城可俘将", () => {
  const s = monarch();
  s.glory = 98;
  const z = district(1, s);
  z.chief = 1;
  z.deputy = 2;
  s.officers[1].loyal = s.officers[2].loyal = 26;
  const troops = totalArmy(s),
    force = Math.floor(s.cities[1].guards * 0.3);
  through(s, 190);
  assert.equal(s.officers[2].honors.warned, 190);
  assert.equal(revoltPlan(s, 2)?.force, force);
  assert.equal(council(s, "赏赐", 1), "");
  through(s, 200);
  assert.equal(s.ending, "");
  assert.equal(z.chief, 1);
  assert.equal(z.deputy, -1);
  assert.equal(s.cities[1].owner, rebelRealm(2));
  assert.equal(totalArmy(s) + force, troops);
  assert.equal(start(s, 1, 3, 11000, 3), "");
  finish(s, "大捷", s.fronts[0]);
  assert.equal(s.cities[1].owner, s.side);
  assert.ok(detained(s, 2));
  assert.equal(s.glory, 100);
  assert.ok(s.reports.some((m) => m.includes("声望 +2")));
  assert.ok(s.reports.some((m) => m.includes("叛乱已平")));
  assert.deepEqual(migrate(s), s);
});

test("军团驻定后主将可据城反叛，多批同源兵按比例划分，保留番号、副将和亲禁军", () => {
  const s = monarch();
  assert.equal(
    assemble(s, 1, 2, 1, { name: "振武军", deputies: [2], generals: [3] }, [
      { source: 1, count: 3800 },
      { source: 0, count: 2200 },
      { source: CENTRAL, count: 4000 },
      { source: PERSONAL, count: 2000 },
    ]),
    "",
  );
  const a = s.legions[0];
  s.officers[1].loyal = 20;
  assert.equal(revoltPlan(s, 1), undefined);
  through(s, 190);
  const u = a.units[0];
  u.count -= 1500;
  a.units.push({ ...u, count: 1500 });
  const total = totalArmy(s);
  assert.equal(revoltPlan(s, 1)?.force, 3600);
  through(s, 200);
  assert.equal(totalArmy(s) + 3600, total);
  assert.equal(s.cities[2].guards, 3600);
  assert.equal(s.cities[2].owner, rebelRealm(1));
  assert.equal(a.leader, 2);
  assert.equal(a.banner.name, "振武军");
  assert.ok(a.review);
  assert.deepEqual(fieldCounts(a), [2000, 4000, 2400]);
  assert.equal(s.ending, "");
  assert.ok(valid(s));
});

test("旧版众叛亲离可原日接续，保留已结算的战果与待处理的同日援军，不复活失国档", () => {
  const old = monarch();
  old.day = 921;
  old.fear = 100;
  old.ending = "众叛亲离";
  old.version = 26;
  const recovered = migrate(old);
  assert.equal(recovered.ending, "");
  assert.equal(recovered.day, 921);
  assert.equal(recovered.fear, 0);
  assert.equal(old.ending, "众叛亲离");
  assert.deepEqual(recovered.cities, old.cities);
  assert.deepEqual(migrate(recovered), recovered);
  const s = monarch();
  s.nextRaid = 193;
  through(s, 193);
  assert.equal(choose(s, 0), "");
  assert.equal(choose(s, 2), "");
  if (s.rescues.length) through(s, s.rescues[0].arrival);
  assert.equal(s.fear, 0);
  const legacy = structuredClone(s);
  legacy.defenses = [legacy.battle! as Game["defenses"][number]];
  legacy.battle = null;
  legacy.ending = "众叛亲离";
  legacy.fear = 100;
  legacy.version = 26;
  const g = migrate(legacy);
  assert.deepEqual(g.battle, s.battle);
  assert.equal(g.defenses.length, 0);
  assert.equal(g.ending, "");
  assert.equal(totalArmy(g), totalArmy(s));
  finish(g, "大捷");
  closeBattle(g);
  assert.ok(valid(g));
  for (const c of old.cities) c.owner = 1;
  old.ending = "山河破碎";
  assert.equal(migrate(old).ending, "山河破碎");
});
