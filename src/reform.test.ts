import { frontier } from "./frontier.ts";
import { heirs } from "./annals.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  available,
  cityTroops,
  check,
  choose,
  factions,
  finish,
  issueZone,
  zhouCampaign,
  reformPlan,
  reform,
  rolls,
  start,
  standDown,
  totalArmy,
  transfer,
  valid,
  type Game,
  type Reform,
} from "./game.ts";
import { decode } from "./migration.ts";
import { assigned, bases, depot, district } from "./regions.ts";
import { people, courtPeople, posting, sovereigns } from "./people.ts";

const join: Reform = { retire: [1, 2], target: 0, split: [] };
const totals = (s: Game) => rolls(s).map((r) => r.total);
function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
  const cells = s.zones.flatMap((z) => z.cities);
  assert.equal(cells.length, s.cities.length);
  assert.equal(new Set(cells).size, s.cities.length);
}
function days(s: Game) {
  for (let i = 0; i < 18 && s.moves.length; i++) {
    if (s.event) choose(s, 0);
    advance(s, 1);
  }
  assert.equal(s.moves.length, 0);
}
test("同时合并多区，保留接收区主副将，撤编将领可再任用，预览不改变存档", () => {
  const s = zhouCampaign();
  for (let n = 0; n < 3; n++) {
    const z = district(n, s);
    assert.equal(
      issueZone(s, { ...z, chief: 2 * n + 1, deputy: 2 * n + 2, giveTo: -1 }),
      "",
    );
  }
  const prior = structuredClone(s);
  const p = reformPlan(s, join);
  assert.equal(p.error, "");
  assert.deepEqual(s, prior);
  assert.deepEqual(p.released, [3, 4, 5, 6]);
  assert.equal(p.destinations.length, 1);
  assert.equal(p.destinations[0].incoming.length, 13);
  assert.equal(reform(s, join), "");
  assert.equal(bases(s).length, 11);
  assert.equal(district(1, s), district(0, s));
  assert.equal(district(2, s).chief, 1);
  assert.equal(district(2, s).deputy, 2);
  assert.deepEqual(cityTroops(s, 0), p.destinations[0].troops);
  assert.deepEqual(cityTroops(s, 1), [0, 0, 0]);
  for (const i of p.released) {
    assert.ok(available(s, i));
    assert.equal(assigned(s, i), undefined);
  }
  assert.deepEqual(totals(s), totals(prior));
  verify(s);
});
test("撤销京畿后可逐州交接，开封仍为新辖区大营，外驻禁军和亲军保留军种", () => {
  const s = zhouCampaign();
  assert.equal(transfer(s, -1, 1, 4444), "");
  assert.equal(transfer(s, -2, 2, 888), "");
  days(s);
  const order = { retire: [0], target: 1, split: [{ city: 87, to: 2 }] };
  const p = reformPlan(s, order);
  assert.equal(p.destinations.length, 2);
  assert.equal(reform(s, order), "");
  assert.equal(depot(s, 1), 0);
  assert.equal(depot(s, 87), 2);
  for (const d of p.destinations)
    assert.deepEqual(cityTroops(s, d.base), d.troops);
  assert.deepEqual(totals(s), [30000, 50000, 200000]);
  verify(s);
});
test("军区并撤不改变在途军令或作战军团，班师按新辖区归建", () => {
  const s = zhouCampaign();
  assert.equal(
    start(
      s,
      4,
      1,
      [
        { source: 2, count: 2000 },
        { source: 1, count: 1000 },
      ],
      3,
    ),
    "",
  );
  assert.equal(transfer(s, -1, 1, 700), "");
  const fronts = structuredClone(s.fronts),
    moves = structuredClone(s.moves);
  assert.equal(reform(s, join), "");
  assert.deepEqual(s.fronts, fronts);
  assert.deepEqual(s.moves, moves);
  verify(s);
  assert.equal(standDown(s, fronts[0].banner!.id), "");
  days(s);
  assert.equal(totalArmy(s), 280000);
  assert.deepEqual(cityTroops(s, 0), [30000, 50000, 41695]);
  verify(s);
});
test("撤销边区时不转移敌方实际驻军，收复失地后按新辖区归建", () => {
  const s = zhouCampaign();
  s.cities[53].owner = 1;
  s.cities[53].guards = 3100;
  check(s);
  const held = structuredClone(s.cities[53]);
  assert.equal(reform(s, join), "");
  assert.deepEqual(s.cities[53], held);
  assert.equal(district(53, s).id, 0);
  s.cities[53].owner = s.side;
  s.cities[53].guards = 0;
  check(s);
  assert.equal(depot(s, 53), 0);
  verify(s);
});
test("拒绝重复撤销、无主州、敌方接收、向本区划转和撤销最后一个军区", () => {
  const s = zhouCampaign(),
    before = structuredClone(s);
  for (const patch of [
    { retire: [] },
    { retire: [1, 1] },
    { retire: [13] },
    { target: 1 },
    { target: 13 },
    { split: [{ city: 0, to: 5 }] },
    { split: [{ city: 1, to: 1 }] },
    {
      split: [
        { city: 1, to: 3 },
        { city: 1, to: 4 },
      ],
    },
  ]) {
    assert.ok(reform(s, { ...join, ...patch }));
    assert.deepEqual(s, before);
  }
  assert.equal(
    reform(s, {
      ...join,
      retire: bases(s)
        .filter((i) => i !== 0)
        .map((i) => district(i, s).id),
    }),
    "",
  );
  assert.equal(bases(s).length, 1);
  assert.deepEqual(cityTroops(s, 0), [30000, 50000, 200000]);
  assert.ok(reform(s, { retire: [0], target: 1, split: [] }));
  verify(s);
});
test("所有势力有领袖与臣将小传，原有将领均可查阅，建宋和自立两条路线有对应君主", () => {
  const s = zhouCampaign(),
    before = structuredClone(s);
  const found = new Set<string>();
  for (const id of factions.flatMap((_, i) =>
    i < 11 || frontier(i) ? [i] : [],
  )) {
    const { ruler, names } = courtPeople(s, id);
    assert.ok(names.length >= 2);
    assert.equal(new Set(names).size, names.length);
    assert.ok(!names.includes(ruler));
    for (const n of [ruler, ...names]) {
      assert.ok(people[n][0]);
      assert.ok(people[n][1].length > 16);
      found.add(n);
    }
  }
  for (const { name } of heirs) {
    assert.ok(people[name][1].length > 16);
    found.add(name);
  }
  assert.deepEqual([...found].sort(), Object.keys(people).sort());
  assert.ok(s.officers.every((o) => people[o.name]));
  assert.deepEqual(s, before);
  for (const choice of [1, 2]) {
    const g = zhouCampaign();
    g.glory = g.trust = 100;
    g.event = "陈桥驿变";
    assert.equal(choose(g, choice), "");
    assert.equal(sovereigns[g.side], "赵匡胤");
    assert.ok(!courtPeople(g, g.side).names.includes("赵匡胤"));
    verify(g);
  }
});
test("人物志随军区任免、战场归属和被俘状态变化，保留旧档战况", () => {
  const s = zhouCampaign();
  assert.equal(
    issueZone(s, { ...district(1, s), chief: 1, deputy: 2, giveTo: -1 }),
    "",
  );
  assert.equal(posting(s, 1), "河洛军区主将");
  assert.equal(posting(s, 2), "河洛军区副将");
  assert.equal(reform(s, join), "");
  assert.equal(posting(s, 1), "麾下");
  assert.equal(start(s, 4, 1, 8000, 3), "");
  assert.equal(posting(s, 1), s.fronts[0].banner!.name);
  finish(s, "大捷", s.fronts[0]);
  assert.equal(posting(s, 23), "被俘待处置");
  const g = decode(
    readFileSync(new URL("./fixtures/v14-ruler.json", import.meta.url), "utf8"),
  );
  const prior = structuredClone(g.conflicts);
  assert.equal(reform(g, join), "");
  assert.deepEqual(g.conflicts, prior);
  verify(g);
});
