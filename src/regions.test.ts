import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  organize,
  fresh,
  cityTroops,
  valid,
  check,
  advance,
  rolls,
  fieldArmy,
  totalArmy,
  payroll,
  guardSlots,
  available,
  leaders,
  transfer,
  post,
  start,
  assemble,
  staffError,
  standDown,
  sortie,
  fieldCounts,
  finish,
  council,
  choose,
  battleCounts,
  closeBattle,
  returnHome,
  objectives,
  reinforce,
  JOINT,
  CENTRAL,
  PERSONAL,
  type Game,
} from "./game.ts";
import { depot, district, bases, regions } from "./regions.ts";
import { decode, migrate } from "./migration.ts";
const northern = { name: "北征军", deputies: [2, 3], generals: [4, 5] };
const rows = [
  { source: PERSONAL, count: 1000 },
  { source: CENTRAL, count: 9000 },
  { source: 2, count: 4000 },
];
function campaign() {
  const s = organize(fresh());
  s.nextRaid = 999;
  s.story = 3;
  return s;
}
function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
  assert.equal(
    totalArmy(s),
    rolls(s).reduce((n, r) => n + r.total, 0),
  );
  assert.equal(
    fieldArmy(s),
    rolls(s).reduce((n, r) => n + r.away, 0),
  );
}
function days(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const d = s.day;
    advance(s, 1);
    assert.equal(s.day, d + 1);
    verify(s);
  }
}
test("后周 13 军区统辖 118 州，不重复驻军，跨区调防仍保留军种和原属", () => {
  const s = campaign();
  assert.equal(bases(s).length, 13);
  assert.equal(
    bases(s).reduce((n, i) => n + district(i).cities.length, 0),
    118,
  );
  assert.equal(new Set(regions.flatMap((r) => r.cities)).size, s.cities.length);
  assert.deepEqual(cityTroops(s, 0), [2200, 30000, 23000]);
  assert.equal(depot(s, 53), 2);
  assert.equal(district(2).name, "昭义军区");
  assert.deepEqual(cityTroops(s, 53), [0, 0, 0]);
  assert.equal(totalArmy(s), 270600);
  assert.deepEqual(organize(structuredClone(s)), s);
  assert.equal(transfer(s, CENTRAL, 2, 5000), "");
  assert.equal(transfer(s, 1, 2, 2500), "");
  days(s, 4);
  assert.deepEqual(cityTroops(s, 2), [0, 5000, 13700]);
  assert.deepEqual(s.cities[2].guests, [{ home: 1, count: 2500 }]);
  assert.equal(
    assemble(s, 1, 2, 1, northern, [
      { source: post(2), count: 5000 },
      { source: 2, count: 13700 },
    ]),
    "",
  );
  days(s, 1);
  assert.equal(standDown(s, 1), "");
  days(s, 1);
  assert.deepEqual(cityTroops(s, 2), [0, 5000, 13700]);
  assert.equal(returnHome(s, "all"), "");
  days(s, 4);
  assert.deepEqual(cityTroops(s, 2), [0, 0, 11200]);
  assert.equal(totalArmy(s), 270600);
});
test("组军锁定将领和兵力，拒绝重复任命、重名、超额派兵和越过停战期", () => {
  const s = campaign(),
    before = structuredClone(s);
  assert.ok(staffError(s, 1, { ...northern, deputies: [2, 3, 4, 5] }));
  assert.ok(assemble(s, 1, 2, 1, { ...northern, generals: [3] }, rows));
  assert.ok(assemble(s, 1, 2, 1, northern, [{ source: 2, count: 99999 }]));
  assert.deepEqual(s, before);
  assert.equal(assemble(s, 1, 2, 1, northern, rows), "");
  verify(s);
  assert.equal(s.wars[1], true);
  assert.equal(guardSlots(s).total, 30000);
  assert.equal(payroll(s), payroll(before));
  for (const i of [1, 2, 3, 4, 5]) assert.ok(!available(s, i));
  assert.ok(staffError(s, 6, { name: "北征军", deputies: [], generals: [] }));
  assert.ok(sortie(s, 1, 4));
  assert.equal(council(s, "和谈", 1), "");
  assert.equal(s.legions.length, 1);
  assert.ok(!available(s, 1));
  verify(s);
  assert.equal(standDown(s, 1), "");
  days(s, 5);
  assert.equal(s.moves.length, 0);
  assert.ok(available(s, 1));
  assert.ok(assemble(s, 1, 2, 1, northern, rows));
  assert.equal(totalArmy(s), 270600);
});
test("同国双军团分进，攻克辽州后原班进攻太原，战损与待命存档连续，议和后奉旨分路归建", () => {
  const s = campaign();
  assert.equal(assemble(s, 1, 2, 1, northern, rows), "");
  assert.equal(start(s, 126, 6, 9000, 3, false, 7, CENTRAL), "");
  assert.equal(fieldArmy(s), 23000);
  days(s, 3);
  assert.ok(sortie(s, 1, 126));
  assert.equal(sortie(s, 1, 4), "");
  verify(s);
  const b = s.fronts.find((f) => f.target === 4)!;
  b.ours = [3000, 7000, 3000];
  finish(s, "大捷", b);
  verify(s);
  assert.equal(totalArmy(s), 269600);
  const a = s.legions.find((a) => a.banner.id === 1)!;
  assert.deepEqual(leaders(a), [1, 2, 3, 4, 5]);
  assert.equal(a.city, 4);
  assert.equal(a.banner.victories, 1);
  const survivors = fieldCounts(a);
  assert.equal(sortie(s, 1, 3), "");
  const second = s.fronts.find((f) => f.target === 3)!;
  assert.equal(second.origin, 4);
  assert.equal(second.morale, a.morale);
  assert.deepEqual(battleCounts(s, second), survivors);
  assert.equal(second.start, 13000);
  assert.equal(council(s, "和谈", 1), "");
  assert.equal(s.fronts.length, 0);
  assert.equal(s.legions.length, 2);
  verify(s);
  for (const a of [...s.legions]) assert.equal(standDown(s, a.banner.id), "");
  days(s, 12);
  assert.equal(s.moves.length, 0);
  assert.equal(totalArmy(s), 269600);
  assert.equal(s.personal, 1200 + survivors[0]);
  assert.equal(s.regular, 21000 + survivors[1]);
  assert.equal(s.cities[2].guards, 7200 + survivors[2]);
  for (const i of [1, 2, 3, 4, 5, 6, 7]) assert.ok(available(s, i));
});
test("议和只撤本国战线，前线增援保留兵源，灭国后保留原军团", () => {
  const s = campaign(),
    tang = objectives(s, 3)[0];
  assert.equal(start(s, 4, 1, 10000, 3, false, -1, CENTRAL), "");
  assert.equal(start(s, tang, 2, 6000, 3, false, -1, CENTRAL), "");
  assert.equal(reinforce(s, 4, 3, 2, 2000), "");
  days(s, 3);
  assert.equal(council(s, "和谈", 3), "");
  assert.equal(s.fronts.length, 1);
  const b = s.fronts[0];
  assert.equal(b.target, 4);
  assert.ok(leaders(b).includes(3));
  for (const [i, c] of s.cities.entries())
    if (c.owner === 1 && i !== 4) c.owner = 2;
  finish(s, "大捷", b);
  verify(s);
  assert.ok(!s.wars[1]);
  assert.equal(s.legions.length, 2);
  assert.ok(s.legions.every((a) => a.review));
  days(s, 14);
  assert.equal(s.moves.length, 0);
  assert.equal(totalArmy(s), 270600);
});
test("从属州遇袭，调用军区大营，战损只结算一次，弃城不丢全区守军", () => {
  const s = campaign();
  s.ambush = 53;
  s.raidOwner = 1;
  s.event = "边关急报";
  s.wars[1] = true;
  assert.equal(choose(s, 3), "");
  verify(s);
  assert.equal(s.battle!.defenseBase, 2);
  assert.deepEqual(battleCounts(s, s.battle!), [0, 0, 11200]);
  s.battle!.ours = [1200, 2600, 1200];
  finish(s, "大捷");
  assert.equal(s.cities[2].guards, 5000);
  assert.equal(s.cities[53].guards, 0);
  closeBattle(s);
  verify(s);
  s.ambush = 2;
  s.event = "边关急报";
  assert.equal(choose(s, 2), "");
  verify(s);
  assert.equal(s.cities[2].owner, 1);
  assert.equal(s.cities[depot(s, 53)].guards, 5000);
  assert.equal(totalArmy(s), 264400);
});
test("亲自指挥败退后休整，军团可再战，归营令不会重复返还", () => {
  const s = campaign();
  assert.equal(start(s, 4, 1, 9000, 0, false, 2, CENTRAL), "");
  days(s, 3);
  assert.ok(s.battle);
  finish(s, "败退");
  verify(s);
  assert.equal(s.legions[0].ready, s.day + 3);
  closeBattle(s);
  verify(s);
  assert.equal(sortie(s, 1, 4), "");
  assert.equal(returnHome(s, "all", true), "");
  verify(s);
  assert.ok(returnHome(s, "all", true));
  days(s, 6);
  assert.equal(totalArmy(s), 270600);
});
test("V10 三军无损归并，军团存档校验军官、兵源、战区与重复编号", () => {
  const old = decode(
    readFileSync(
      new URL("./fixtures/v10-return.json", import.meta.url),
      "utf8",
    ),
  );
  const troops = rolls(old);
  organize(old);
  verify(old);
  assert.deepEqual(rolls(old), troops);
  const s = campaign();
  assemble(s, 1, 2, 1, northern, rows);
  start(s, 4, 6, 2000, 3);
  for (const corrupt of [
    (g: Game) => g.legions[0].support.push(6),
    (g: Game) => (g.legions[0].units[0].count = -1),
    (g: Game) => (g.legions[0].city = 4),
    (g: Game) => (g.legions[0].banner.id = 2),
    (g: Game) => g.legions[0].banner.deputies.push(8),
  ]) {
    const copy = structuredClone(s);
    corrupt(copy);
    assert.throws(() => migrate(copy));
  }
  verify(s);
  check(s);
});
test("实战连克辽州、太原，集结及每次战斗中途可续档，军团与军区无重复计兵", () => {
  let s = campaign();
  assert.equal(
    assemble(s, 1, 2, 1, northern, [
      { source: 2, count: 6000 },
      { source: CENTRAL, count: 16000 },
    ]),
    "",
  );
  days(s, 1);
  s = decode(JSON.stringify(s));
  days(s, 2);
  let left = 22000;
  for (const target of [4, 3]) {
    assert.equal(sortie(s, 1, target), "");
    assert.equal(s.fronts[0].start, left);
    for (let n = 0; n < 60 && s.fronts.length; n++) {
      days(s, 1);
      s = decode(JSON.stringify(s));
    }
    assert.equal(s.cities[target].owner, s.side);
    assert.equal(s.legions[0].city, target);
    assert.deepEqual(leaders(s.legions[0]), [1, 2, 3, 4, 5]);
    assert.equal(totalArmy(s) - fieldArmy(s), 248600);
    assert.ok(fieldArmy(s) < left);
    left = fieldArmy(s);
  }
  assert.equal(s.legions[0].banner.victories, 2);
  assert.equal(standDown(s, 1), "");
  days(s, 8);
  assert.equal(fieldArmy(s), 0);
  assert.equal(totalArmy(s), 248600 + left);
});
