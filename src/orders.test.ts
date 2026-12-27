import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decode } from "./migration.ts";
import {
  zhouCampaign,
  advance,
  check,
  choose,
  declareWar,
  start,
  finish,
  fieldArmy,
  totalArmy,
  leaders,
  objectives,
  combatRating,
  retain,
  retask,
  redirect,
  postLegion,
  legionRoutes,
  standDown,
  appointLeader,
  replenishLegion,
  PERSONAL,
  CENTRAL,
  JOINT,
  type Game,
} from "./game.ts";

function orders() {
  return decode(
    readFileSync(
      new URL("./fixtures/v19-orders.json", import.meta.url),
      "utf8",
    ),
  );
}
function roundTrip(s: Game) {
  const saved = decode(JSON.stringify(s));
  assert.deepEqual(saved, s);
  return saved;
}

test("三军战力按实际参战人数加权", () => {
  assert.equal(combatRating([50, 0, 0]), 500);
  assert.equal(combatRating([0, 50, 0]), 300);
  assert.equal(combatRating([0, 0, 50]), 100);
  assert.equal(combatRating([1000, 2000, 2000]), 260);
});

test("议和请旨可以读档，保留军团后可跨国改派", () => {
  const s = orders(),
    a = s.legions[0],
    n = totalArmy(s);
  assert.match(a.review, /议和/);
  const { banner, units } = structuredClone(a);
  assert.equal(retain(s, banner.id), "");
  const loaded = roundTrip(s);
  assert.equal(loaded.legions[0].review, "");
  assert.equal(loaded.moves.length, 0);
  assert.ok(retask(loaded, banner.id, objectives(loaded, 1)[0]));
  assert.deepEqual(loaded, s);
  const dest = objectives(loaded, 3)[0];
  assert.equal(retask(loaded, banner.id, dest), "");
  const f = roundTrip(loaded).fronts[0];
  assert.equal(loaded.legions.length, 0);
  assert.deepEqual(f.banner, { ...banner, enemy: 3 });
  assert.deepEqual(f.units, units);
  assert.deepEqual(leaders(f), leaders(a));
  assert.equal(f.morale, a.morale);
  assert.equal(totalArmy(loaded), n);
  assert.equal(f.origin, a.city);
  assert.equal(standDown(loaded, banner.id), "");
  assert.equal(loaded.fronts.length, 0);
  assert.equal(totalArmy(loaded), n);
  assert.ok(loaded.moves.every((m) => m.kind === "回营"));
  roundTrip(loaded);
});

test("先到先战中改派，后军随行且总兵力不变", () => {
  const s = zhouCampaign(),
    n = totalArmy(s);
  assert.equal(
    start(
      s,
      4,
      1,
      [
        { source: 2, count: 1500 },
        { source: CENTRAL, count: 2500 },
      ],
      3,
      false,
      2,
      JOINT,
      "先到先战",
    ),
    "",
  );
  declareWar(s, 3);
  const dest = objectives(s, 3)[0],
    b = s.fronts[0];
  assert.ok(b.pending.length);
  const routes = legionRoutes(s, b, dest);
  assert.equal(retask(s, 1, dest), "");
  const f = roundTrip(s).fronts[0];
  assert.equal(s.fronts.length, 1);
  assert.equal(f.target, dest);
  assert.deepEqual(f.routes, routes);
  assert.equal(f.start, 4000);
  assert.equal(totalArmy(s), n);
  assert.equal(s.moves.length, 0);
});

test("撤军休整保留番号，转援合并须单独确认", () => {
  const s = zhouCampaign();
  s.story = 3;
  assert.equal(start(s, 4, 1, 3000, 3), "");
  declareWar(s, 3);
  const dest = objectives(s, 3)[0];
  assert.equal(start(s, dest, 2, 3000, 3), "");
  const before = structuredClone(s);
  assert.match(redirect(s, 4, dest, true), /确认/);
  assert.deepEqual(before, s);
  assert.equal(redirect(s, 4, 1, false), "");
  const a = s.legions[0];
  assert.equal(a.retreat, true);
  assert.equal(a.banner.id, 1);
  roundTrip(s);
  const end = a.ready;
  advance(s, end);
  assert.equal(a.ready, end + 3);
  assert.equal(a.retreat, false);
  assert.equal(a.leader, 1);
  roundTrip(s);
});

test("驻地失守后转移并请旨", () => {
  const s = orders(),
    a = s.legions[0];
  retain(s, 1);
  s.cities[a.city].owner = 1;
  check(s);
  assert.match(a.review, /失守/);
  assert.equal(s.cities[a.city].owner, s.side);
  assert.equal(s.legions.length, 1);
  roundTrip(s);
});

test("移驻或补兵途中可按各部位置改派", () => {
  for (const posting of [false, true]) {
    const s = orders(),
      a = s.legions[0],
      n = totalArmy(s);
    assert.equal(
      posting ? postLegion(s, 1, 1) : replenishLegion(s, 1, PERSONAL, 1800),
      "",
    );
    roundTrip(s);
    if (!posting) assert.equal(a.routes[0].arrival, s.day);
    const id = objectives(s, 3)[0],
      routes = legionRoutes(s, a, id);
    assert.equal(retask(s, 1, id), "");
    assert.equal(totalArmy(s), n);
    assert.deepEqual(roundTrip(s).fronts[0].routes, routes);
  }
});

test("兵力耗尽且主将被俘后可重新任将补兵", () => {
  const s = zhouCampaign();
  s.story = 3;
  assert.equal(start(s, 4, 1, 3000, 3), "");
  s.fronts[0].ours = [0, 0, 0];
  finish(s, "败退", s.fronts[0], () => 0);
  const a = s.legions[0];
  assert.equal(a.leader, -1);
  assert.ok(a.review);
  assert.equal(fieldArmy(s), 0);
  roundTrip(s);
  assert.equal(appointLeader(s, 1, 2), "");
  assert.equal(retain(s, 1), "");
  advance(s, 3);
  assert.equal(replenishLegion(s, 1, PERSONAL, 1600), "");
  assert.equal(fieldArmy(s), 1600);
  assert.equal(roundTrip(s).legions[0].banner.battles, 1);
});

test("易帜时低忠将领离去，军团保留并按序接任或等待补缺", () => {
  for (const deputy of [-1, 2]) {
    const s = zhouCampaign();
    assert.equal(start(s, 4, 1, 3000, 3, false, deputy), "");
    s.officers[1].loyal = 40;
    s.officers[2].loyal = 90;
    s.event = "陈桥驿变";
    assert.equal(choose(s, 2), "");
    const a = roundTrip(s).legions[0];
    assert.match(a.review, /陈桥易帜/);
    assert.equal(a.leader, deputy);
    assert.equal(a.deputy, -1);
    assert.equal(fieldArmy(s), 3000);
    assert.equal(s.officers[1].hired, false);
  }
});
