import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  advance,
  available,
  council,
  declareWar,
  disposeOfficer,
  finish,
  newCampaign,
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
  const s = newCampaign();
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
