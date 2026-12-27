import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  check,
  choose,
  decideRuler,
  declareWar,
  finish,
  zhouCampaign,
  refuse,
  settleWar,
  sortie,
  start,
  tick,
  totalArmy,
  valid,
  type Game,
} from "./game.ts";
import {
  capturedRuler,
  courtPressure,
  courtSeat,
  exits,
  leverage,
  needsRuling,
  ongoing,
  proposal,
  seatTitle,
} from "./war.ts";
import { decode, migrate } from "./migration.ts";
function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
}
function march(s: Game) {
  for (let i = 0; i < 80 && s.fronts.length; i++) {
    if (s.event) assert.equal(choose(s, 0), "");
    advance(s, 1);
  }
  assert.equal(s.fronts.length, 0);
  verify(s);
}
function taiyuan(count: number) {
  const s = zhouCampaign();
  assert.equal(start(s, 4, 1, count, 3), "");
  march(s);
  assert.equal(refuse(s, 1), "");
  assert.equal(sortie(s, 1, 3), "");
  march(s);
  assert.equal(s.cities[3].owner, s.side);
  return s;
}
test("连克辽州、太原，北汉尚余八州即因国主被俘而投降，受降后可单独安置故主", () => {
  const s = taiyuan(14000),
    w = s.conflicts[0];
  assert.equal(w.envoy, "投降");
  assert.ok(w.notice);
  assert.equal(w.court.length, 1);
  assert.equal(courtSeat(s, 1), -1);
  assert.ok(capturedRuler(w));
  assert.equal(leverage(s, w).cities, 8);
  assert.ok(courtPressure(s, w).capitulate);
  assert.ok(decideRuler(s, 0, "安置京师"));
  const troops = totalArmy(s),
    prisoners = w.prisoners,
    remaining = courtPressure(s, w).reserves;
  if (s.event) assert.equal(choose(s, 0), "");
  declareWar(s, 3);
  assert.equal(settleWar(s, 1, null), "");
  assert.ok(s.wars[3]);
  assert.ok(!s.wars[1]);
  assert.ok(!s.cities.some((c) => c.owner === 1));
  assert.equal(totalArmy(s), troops);
  assert.equal(w.prisoners, prisoners + remaining);
  assert.equal(w.result, "受降");
  assert.ok(needsRuling(w));
  assert.equal(decideRuler(s, 0, "准予归隐"), "");
  assert.ok(decideRuler(s, 0, "安置京师"));
  assert.equal(w.ruling, "准予归隐");
  verify(s);
});
test("国主突围迁宪州，追击行都后仍可俘君和迫降", () => {
  const s = taiyuan(11000),
    w = s.conflicts[0],
    refuge = courtSeat(s, 1);
  assert.equal(s.cities[refuge].name, "宪州");
  assert.equal(seatTitle(s, refuge), "行都");
  assert.ok(!capturedRuler(w));
  assert.ok(!leverage(s, w).surrender);
  assert.ok(settleWar(s, 1, null));
  assert.equal(start(s, refuge, 2, 15000, 3), "");
  march(s);
  assert.ok(capturedRuler(w));
  assert.equal(w.envoy, "投降");
  assert.deepEqual(
    w.court.map((f) => f.city),
    [3, refuge],
  );
  verify(s);
});
test("京师一役即可请降，无须攻到半数。议和送还国主，下一战追踪新都", () => {
  const s = zhouCampaign();
  s.cities[4].owner = 0;
  check(s);
  assert.equal(start(s, 3, 1, 23000, 3), "");
  march(s);
  const w = s.conflicts[0];
  assert.equal(w.wins, 1);
  assert.deepEqual(w.gained, [3]);
  assert.equal(w.envoy, "投降");
  const t = proposal(s, w);
  assert.equal(settleWar(s, 1, t), "");
  assert.equal(w.result, "议和");
  assert.ok(!needsRuling(w));
  assert.ok(decideRuler(s, 0, "准予归隐"));
  assert.ok(courtSeat(s, 1) >= 0);
  s.day = s.truce[1];
  declareWar(s, 1);
  assert.ok(!capturedRuler(ongoing(s, 1)!));
  verify(s);
});
test("国主虽被俘，各地兵力雄厚仍能抵抗，消耗守军后再受降", () => {
  const s = zhouCampaign();
  s.cities[4].owner = 0;
  check(s);
  for (const c of s.cities)
    if (c.owner === 1 && c.name !== "太原") c.guards = 5000;
  assert.equal(start(s, 3, 1, 8000, 3), "");
  finish(s, "大捷", s.fronts[0]);
  const w = s.conflicts[0];
  assert.ok(capturedRuler(w));
  assert.equal(w.envoy, "求和");
  assert.ok(!leverage(s, w).surrender);
  assert.ok(settleWar(s, 1, null));
  assert.equal(refuse(s, 1), "");
  for (const id of [125, 132]) {
    assert.equal(start(s, id, id === 125 ? 2 : 3, 13000, 3), "");
    finish(s, "大捷", s.fronts[0]);
  }
  assert.ok(leverage(s, w).surrender);
  assert.equal(w.envoy, "投降");
  assert.equal(w.court.length, 1);
  verify(s);
});
test("封锁退路可俘君，不能重复俘获", () => {
  const s = zhouCampaign();
  for (const i of exits(s, 3)) s.cities[i].owner = 0;
  check(s);
  assert.equal(exits(s, 3).length, 0);
  assert.equal(start(s, 3, 1, 1500, 3), "");
  const b = s.fronts[0];
  finish(s, "大捷", b);
  finish(s, "大捷", b);
  assert.ok(capturedRuler(s.conflicts[0]));
  assert.equal(s.conflicts[0].court.length, 1);
  verify(s);
});
test("夺取普通州府、别国旧都、攻击失败都不误判俘君", () => {
  const s = zhouCampaign();
  s.cities[4].cap = true;
  assert.equal(courtSeat(s, 1), 3);
  assert.equal(start(s, 4, 1, 20000, 3), "");
  finish(s, "大捷", s.fronts[0]);
  assert.equal(start(s, 3, 2, 2000, 3), "");
  tick(s, s.fronts[0]);
  finish(s, "败退", s.fronts[0]);
  assert.deepEqual(s.conflicts[0].court, []);
  assert.equal(courtSeat(s, 1), 3);
  verify(s);
});
test("V13 旧战史和俘虏不补造擒君记录，损坏的去向和重复处置拒绝读入", () => {
  const raw = JSON.parse(
    readFileSync(
      new URL("./fixtures/v13-treaty.json", import.meta.url),
      "utf8",
    ),
  );
  const g = migrate(raw);
  assert.deepEqual(
    g.conflicts,
    raw.conflicts.map((w: object) => ({
      ...w,
      court: [],
      ruling: "",
      captives: [],
    })),
  );
  verify(g);
  const s = taiyuan(14000);
  s.conflicts[0].ruling = "安置京师";
  assert.throws(() => migrate(s));
  s.conflicts[0].ruling = "";
  s.conflicts[0].court[0].escape = 0;
  assert.throws(() => migrate(s));
});

test("先到先战时，尚在路上的后军不能封锁宫门", () => {
  const s = zhouCampaign();
  s.cities[4].owner = 0;
  check(s);
  assert.equal(
    start(
      s,
      3,
      1,
      [
        { source: 2, count: 2000 },
        { source: -1, count: 20000 },
      ],
      3,
      false,
      -1,
      -3,
      "先到先战",
    ),
    "",
  );
  const f = s.fronts[0];
  assert.equal(f.pending.length, 1);
  assert.equal(f.start, 2000);
  finish(s, "大捷", f);
  assert.equal(s.conflicts[0].court[0].force, 2000);
  assert.ok(!capturedRuler(s.conflicts[0]));
  verify(s);
});
