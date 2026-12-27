import test from "node:test";
import assert from "node:assert/strict";
import {
  zhouCampaign,
  advance,
  valid,
  finish,
  totalArmy,
  supplement,
  battleCounts,
  reduceLegion,
  reorganize,
  PERSONAL,
  CENTRAL,
  JOINT,
  available,
  tick,
  relieve,
  declareWar,
  start,
  relocate,
  isFront,
  imperialCommand,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
const staff = { deputies: [2, 3], generals: [4] };
const rows = [
  { source: 2, count: 4000 },
  { source: CENTRAL, count: 5000 },
  { source: PERSONAL, count: 2000 },
];
function raid(s = zhouCampaign()) {
  s.event = "边关急报";
  s.ambush = 53;
  s.raidOwner = 1;
  if (!s.wars[1]) declareWar(s, 1);
  return s;
}
function march() {
  const s = zhouCampaign();
  assert.equal(
    start(
      s,
      4,
      1,
      [
        { source: PERSONAL, count: 3000 },
        { source: CENTRAL, count: 6000 },
      ],
      3,
      false,
      2,
      JOINT,
      "会齐再战",
      { name: "河东行营", ...staff },
    ),
    "",
  );
  return s;
}
function camp() {
  const s = march();
  for (let i = 0; i < 15 && s.fronts.length; i++) advance(s, 1);
  assert.equal(s.legions.length, 1);
  return s;
}
function save(s: Game) {
  assert.ok(valid(s));
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
test("多营驰援，亲领前军，后军按路程差参战，途中可读档", () => {
  const s = raid();
  assert.equal(relieve(s, 0, staff, 0, rows), "");
  assert.equal(s.event, "");
  assert.equal(totalArmy(s), 280000);
  assert.deepEqual(battleCounts(s, s.battle!), [0, 0, 4000]);
  for (const id of [0, 2, 3, 4]) assert.ok(!available(s, id));
  for (let i = 0; i < 3; i++) tick(s);
  const copy = save(s),
    b = copy.battle!;
  assert.ok(isFront(b));
  assert.equal(b.pending.length, 2);
  tick(copy);
  assert.equal(b.pending.length, 0);
  assert.deepEqual(battleCounts(copy, b).slice(0, 2), [2000, 5000]);
  assert.equal(b.start, 11000);
  const n = totalArmy(copy);
  finish(copy, "大捷");
  assert.equal(totalArmy(copy), n);
  assert.ok(available(copy, 0));
  save(copy);
});
test("救援军令非法时，不扣兵也不关闭急报", () => {
  const s = raid(),
    before = structuredClone(s);
  assert.ok(relieve(s, 0, staff, 0, [...rows, rows[0]]));
  assert.ok(relieve(s, 2, staff, 0, rows));
  assert.ok(relieve(s, 1, { deputies: [0], generals: [] }, 0, rows));
  assert.ok(relieve(s, 0, staff, 0, [], 999));
  assert.deepEqual(s, before);
  assert.equal(relieve(s, 0, staff, 0, rows), "");
  const b = s.battle!;
  assert.ok(isFront(b));
  b.reliefDeputies = [3, 2];
  assert.ok(!valid(s));
});
test("守土将领可率军驰援，败退时未到各营折返", () => {
  const s = raid(),
    z = s.zones.find((z) => z.cities.includes(s.ambush))!;
  z.chief = 1;
  z.deputy = 2;
  assert.equal(relieve(s, 1, { deputies: [2], generals: [] }, 1, rows), "");
  save(s);
  finish(s, "败退", s.battle!, () => 0);
  assert.equal(
    s.moves
      .filter((m) => m.kind === "回营")
      .flatMap((m) => m.units)
      .reduce((n, u) => n + u.count, 0),
    7000,
  );
  save(s);
});
test("驻军整编保留番号和战绩，调出、补入守恒，未会齐不能整团驰援", () => {
  const s = camp(),
    a = s.legions[0],
    n = totalArmy(s),
    id = a.banner.id;
  const wins = a.banner.victories;
  assert.equal(reorganize(s, id, 2, { deputies: [1, 4], generals: [3] }), "");
  assert.equal(a.leader, 2);
  assert.deepEqual(a.support, [4, 3]);
  assert.ok(
    reduceLegion(
      s,
      id,
      a.units.map((u) => u.count),
    ),
  );
  assert.equal(reduceLegion(s, id, [300, 200]), "");
  assert.equal(supplement(s, id, rows), "");
  assert.equal(totalArmy(s), n);
  assert.equal(a.banner.victories, wins);
  raid(s);
  assert.ok(relieve(s, 0, staff, 0, [], id));
  save(s);
});
test("整团驰援改由皇帝领兵，胜后驻守并保留将领与战绩", () => {
  const s = raid(camp()),
    k = s.legions[0].banner,
    n = totalArmy(s);
  assert.equal(relieve(s, 0, staff, 0, [], k.id), "");
  assert.equal(s.legions.length, 0);
  assert.equal(imperialCommand(s), k.name);
  save(s);
  finish(s, "大捷");
  const a = s.legions[0];
  assert.equal(a.city, 53);
  assert.equal(a.leader, 0);
  assert.deepEqual(a.banner.deputies, [2, 3]);
  assert.equal(a.banner.id, k.id);
  assert.equal(a.banner.victories, k.victories + 1);
  assert.equal(totalArmy(s), n);
  save(s);
});
test("前线整编不重复征用主将，调回与在途补兵不计入伤亡", () => {
  const s = march(),
    a = s.fronts[0],
    id = a.banner!.id;
  assert.ok(reduceLegion(s, id, [100, 200]));
  advance(s, a.arrival - s.day);
  assert.equal(reduceLegion(s, id, [100, 200]), "");
  assert.equal(a.start, 8700);
  assert.equal(
    a.ours.reduce((n, v) => n + v, 0),
    8700,
  );
  assert.equal(supplement(s, id, rows), "");
  assert.equal(totalArmy(s), 280000);
  assert.equal(reorganize(s, id, 0, staff), "");
  assert.ok(a.direct);
  assert.ok(!available(s, 0));
  assert.ok(relocate(s, 2));
  save(s);
  raid(s);
  assert.ok(relieve(s, 0, { deputies: [], generals: [] }, 0, rows));
  assert.equal(s.event, "边关急报");
});
