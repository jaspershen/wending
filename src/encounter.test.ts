import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  type Game,
  advance,
  assemble,
  CENTRAL,
  PERSONAL,
  newCampaign,
  valid,
  redirect,
  settleWar,
  fieldCounts,
  sum,
  tick,
  start,
  capital,
  objectives,
  finish,
  closeBattle,
} from "./game.ts";
import {
  challenge,
  enemyCamps,
  forecast,
  momentum,
  setDuelOrder,
  assaultAfterDuel,
} from "./encounter.ts";
import { enemyField, strengthOf } from "./invasions.ts";
import { whitePeace } from "./war.ts";
import { decode, SaveError } from "./migration.ts";
import { rivalFor } from "./command.ts";

const army = (s: Game, id = 1) =>
  enemyField(s, id) +
  s.cities.reduce((n, c) => n + (c.owner === id ? c.guards : 0), 0);
const roundtrip = (s: Game) => {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
};
const staff = { name: "河东军", deputies: [5], generals: [3] };
const rows = [
  { source: CENTRAL, count: 18000 },
  { source: PERSONAL, count: 6000 },
];
function ready(level = 1) {
  const s = newCampaign(level, 959),
    n = army(s);
  assert.equal(assemble(s, 1, 2, 2, staff, rows), "");
  assert.equal(army(s), n);
  for (let i = 0; i < 6 && s.legions[0].ready > s.day; i++) advance(s, 1);
  roundtrip(s);
  return s;
}
function battle() {
  const s = ready();
  assert.equal(challenge(s, 1, 1, 0), "");
  for (let i = 0; i < 20 && !s.battle; i++) advance(s, 1);
  assert.ok(s.battle?.clash);
  return s;
}
test("列阵从本国州兵抽调，难度影响动员比例，主副将与兵力不在两路重复使用", () => {
  const s = ready(),
    h = enemyCamps(s)[0],
    n = army(s);
  assert.ok(h.leader && h.deputy && h.columns.length > 1);
  assert.equal(enemyField(s, 1), strengthOf(h));
  assert.ok(strengthOf(enemyCamps(ready(2))[0]) > strengthOf(h));
  assert.equal(enemyCamps(ready(0)).length, 0);
  assert.equal(challenge(s, 1, 1, 3), "");
  assert.equal(enemyCamps(s).length, 0);
  assert.deepEqual(s.fronts[0].clash, h);
  assert.equal(army(s), n);
  assert.equal(s.fronts[0].wall, 0);
  const id = objectives(s, 1)[0];
  assert.equal(forecast(s, 1, id), undefined);
  assert.ok(![h.leader, h.deputy].includes(rivalFor(s, 1, id)));
  assert.equal(start(s, id, 4, 10000, 3, false, -1, CENTRAL), "");
  assert.equal(s.fronts.length, 2);
  assert.equal(s.fronts[1].clash, undefined);
  assert.ok(![h.leader, h.deputy].includes(s.fronts[1].rival));
  roundtrip(s);
});
test("和平组军不会自动开战，邻国撤营归还各州原有兵力", () => {
  const s = newCampaign(1, 959),
    before = s.cities.map((c) => c.guards);
  assert.equal(assemble(s, -1, capital(s), 2, staff, rows, true), "");
  const h = enemyCamps(s)[0];
  assert.ok(h);
  assert.equal(s.wars[h.owner], false);
  for (const col of h.columns)
    assert.equal(s.cities[col.city].guards + col.count, before[col.city]);
  for (let i = 0; i < 30; i++) advance(s, 1);
  assert.equal(enemyCamps(s).length, 0);
  assert.equal(s.wars[h.owner], false);
  roundtrip(s);
});
test("直接发兵遭遇敌军主力，临阵定策只在首刻前开放", () => {
  const s = newCampaign(1, 959);
  assert.equal(
    start(s, 4, 2, rows, 0, false, 5, CENTRAL, "会齐再战", staff),
    "",
  );
  const b = s.fronts[0];
  assert.ok(b.clash);
  assert.equal(setDuelOrder(s, 4, "以逸待劳"), "");
  assert.equal(momentum(b).take, 0.76);
  assert.equal(setDuelOrder(s, 4, "抢占先机"), "");
  assert.equal(momentum(b).deal, 1.24);
  roundtrip(s);
  for (let i = 0; i < 20 && !s.battle; i++) advance(s, 1);
  tick(s);
  assert.ok(setDuelOrder(s, 4, "以逸待劳"));
  roundtrip(s);
});
test("先决战后攻城，战损和战俘守恒，决战不占城、不重复结算缴获", () => {
  const s = battle(),
    b = s.battle!,
    n = army(s),
    city = s.cities[b.target],
    wall = city.wall;
  for (let i = 0; i < 120 && !b.outcome; i++) tick(s);
  const w = s.conflicts[0];
  assert.equal(b.outcome, "大捷");
  assert.equal(city.owner, 1);
  assert.equal(city.wall, wall);
  assert.equal(w.wins, 1);
  assert.equal(w.loot, 0);
  assert.equal(w.gained.length, 0);
  assert.equal(army(s) + w.theirs + w.prisoners, n);
  assert.ok(w.generals.some((g) => s.officers[g.id].id === b.rival));
  assert.ok(s.rivals[0].ready >= s.day + 30);
  assert.equal(sum(fieldCounts(s.legions[0])), sum(b.ours));
  roundtrip(s);
  assert.equal(assaultAfterDuel(s), "");
  assert.equal(s.fronts[0].target, b.target);
  assert.equal(s.fronts[0].clash, undefined);
  assert.ok(s.fronts[0].wall);
  assert.equal(s.fronts[0].start, sum(b.ours));
  roundtrip(s);
  for (let i = 0; i < 20 && !s.battle; i++) advance(s, 1);
  for (let i = 0; i < 120 && !s.battle?.outcome; i++) tick(s);
  assert.equal(s.cities[b.target].owner, s.side);
  roundtrip(s);
});
test("战败后敌方仅以实际余部保留原番号，双方均可存档", () => {
  const s = battle(),
    b = s.battle!,
    n = army(s);
  tick(s);
  finish(s, "败退", b, () => 0.99);
  const h = enemyCamps(s)[0];
  assert.ok(h);
  assert.equal(h.leader, b.rival);
  assert.equal(strengthOf(h), sum(b.enemy));
  assert.ok(strengthOf(h) < b.foes);
  assert.equal(n - army(s), s.conflicts[0].theirs);
  roundtrip(s);
  closeBattle(s);
  roundtrip(s);
});
test("撤军保留双方军团，敌军可带原部反攻，议和撤回原兵", () => {
  const s = ready(),
    n = army(s),
    h = enemyCamps(s)[0];
  assert.equal(challenge(s, 1, 1, 3), "");
  assert.equal(redirect(s, h.origin, 2, false), "");
  assert.equal(army(s), n);
  roundtrip(s);
  for (let i = 0; i < 10; i++) advance(s, 1);
  assert.equal(enemyCamps(s).length, 0);
  assert.equal(s.invasions[0].leader, h.leader);
  assert.equal(strengthOf(s.invasions[0]), strengthOf(h));
  roundtrip(s);
  const g = ready(),
    total = army(g);
  assert.equal(challenge(g, 1, 1, 3), "");
  assert.equal(settleWar(g, 1, { ...whitePeace(), cash: -1800 }), "");
  assert.equal(army(g), total);
  assert.equal(enemyField(g, 1), 0);
  roundtrip(g);
});
test("旧档升级保留原有战况，拒绝伪造兵源、重复主力及非法方略", () => {
  const old = decode(
    readFileSync(new URL("./fixtures/v60-era.json", import.meta.url), "utf8"),
  );
  roundtrip(old);
  assert.equal(enemyCamps(old).length, 0);
  const s = ready(),
    h = enemyCamps(s)[0];
  const bad = structuredClone(s);
  bad.rivals[0].host!.columns.push(h.columns[0]);
  assert.throws(() => decode(JSON.stringify(bad)), SaveError);
  assert.equal(challenge(s, 1, 1, 3), "");
  s.rivals[0].host = h;
  assert.equal(valid(s), false);
  delete s.rivals[0].host;
  assert.throws(
    () =>
      decode(
        JSON.stringify({
          ...s,
          fronts: [{ ...s.fronts[0], duelOrder: "强攻城池" }],
        }),
      ),
    SaveError,
  );
});
