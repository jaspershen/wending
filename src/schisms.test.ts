import { withFrontier } from "./legacy-roster.ts";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  newCampaign,
  valid,
  advance,
  totalArmy,
  stagingSites,
  available,
  riseAgainstCourt,
  check,
  capital,
  type Game,
} from "./game.ts";
import { slotCount, conflict, origins, warPower } from "./schism-state.ts";
import { intervene, provinces, schismDay, scheduleSplit } from "./schisms.ts";
import { decode } from "./migration.ts";
import { bond } from "./embassy.ts";
import { influence } from "./foreign.ts";
import { foreignStaff, domestic, service, splitBase } from "./command.ts";
import { courtSeat } from "./war.ts";
import { lordZone, authority } from "./authority.ts";
import { palaceSuccession } from "./dynasty.ts";
import { relation } from "./world.ts";
import { realms } from "./realms.ts";

function game() {
  const s = newCampaign(1, 959);
  s.nextRaid = 90000;
  return s;
}
function reload(s: Game) {
  assert.ok(valid(s), "invalid state on " + s.day);
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
function days(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const day = s.day;
    advance(s, 1, () => 0.999);
    assert.equal(s.day, day + 1);
  }
}
const troops = (s: Game) => s.cities.reduce((sum, c) => sum + c.guards, 0);
const split = (s: Game) => {
  assert.equal(intervene(s, { kind: 0, id: 3 }), "");
  days(s, 10);
  return s.schisms.wars[0].parties[1].id;
};
test("V0.50 旧档追加独立国别，原军令、条约、朝局和兵额逐项保留", () => {
  const raw = readFileSync(
    new URL("./fixtures/v51-foreign.json", import.meta.url),
    "utf8",
  );
  const {
    wars,
    truce,
    version,
    survey,
    rivals,
    arsenal,
    league,
    schisms,
    ...rest
  } = reload(decode(raw));
  assert.equal(version, 72);
  assert.deepEqual(
    {
      ...rest,
      version: 51,
      wars,
      truce,
    },
    withFrontier(JSON.parse(raw)),
  );
  assert.ok(
    !wars.slice(-slotCount).some(Boolean) &&
      !truce.slice(-slotCount).some(Boolean),
  );
  assert.deepEqual(schisms.wars, []);
});
test("南唐三分，京师不动，人口和守军守恒，将领唯一，战局与平叛分开", () => {
  const s = game(),
    seat = courtSeat(s, 3),
    control = structuredClone(s),
    original = provinces(s, 3),
    a = authority(s);
  const id = split(s);
  const w = conflict(s, id)!;
  assert.equal(w.parties.length, 3);
  assert.equal(s.cities[seat].owner, 3);
  // All foreign towns normally receive their ten-day levy before the split.
  days(control, 10);
  assert.deepEqual(
    s.cities.map((c) => [c.guards, c.pop]),
    control.cities.map((c) => [c.guards, c.pop]),
  );
  assert.deepEqual(
    w.parties.flatMap((p) => provinces(s, p.id)).sort(),
    original.sort(),
  );
  assert.equal(authority(s), a);
  assert.ok(!domestic(id) && !s.wars[id]);
  assert.equal(realms(s).find((r) => r.id === id)?.name, "唐宗室");
  const officers = w.parties.flatMap((p) =>
    foreignStaff(s, p.id).map((f) => {
      assert.equal(service(s, f.id), p.id);
      return f.id;
    }),
  );
  assert.equal(new Set(officers).size, 2);
  assert.equal(officers.length, 2);
  reload(s);
});
test("兵变十日后自动分裂，读档不重复起兵", () => {
  const s = game();
  assert.equal(influence(s, 1, 2), "");
  days(s, 30);
  const t = reload(s);
  assert.equal(t.schisms.warnings[0].due, t.day + 10);
  days(t, 9);
  assert.equal(t.schisms.wars.length, 0);
  days(t, 1);
  assert.equal(t.schisms.wars[0].origin, 1);
  assert.equal(scheduleSplit(t, 1), false);
  reload(t);
});
test("资助和扶立计入财政，不得两面下注，和谈后各方互签停战、附庸纳贡", () => {
  const s = game(),
    id = split(s);
  const money = s.money,
    grain = s.grain;
  assert.equal(intervene(s, { kind: 1, id }), "");
  assert.equal(money - s.money, 500);
  assert.equal(grain - s.grain, 800);
  assert.ok(warPower(s, id) > 1);
  const snap = structuredClone(s);
  assert.ok(intervene(s, { kind: 1, id: 3 }));
  assert.ok(intervene(s, { kind: 2, id }));
  assert.deepEqual(s, snap);
  days(s, 30);
  assert.equal(intervene(s, { kind: 2, id }), "");
  const t = reload(s);
  assert.equal(intervene(t, { kind: 3, id }), "");
  assert.equal(bond(t, id)?.kind, "附庸");
  assert.equal(t.truce[id], t.day + 360);
  assert.equal(conflict(t, id), undefined);
  for (const a of [3, id, id + 1])
    for (const b of [3, id, id + 1])
      if (a !== b) assert.equal(relation(t, a, b)?.kind, "停战");
  assert.equal(t.fiscal.current!.amounts["外交军情"], 3350);
  days(t, 20);
  assert.ok(t.embassy.received > 0);
  reload(t);
});
test("干涉调用真实军团、将领、兵源，战时禁止强行和谈，外交旧约仍有效", () => {
  const s = game(),
    id = split(s),
    a = authority(s);
  const o = {
    kind: 4,
    id,
    enemy: 3,
    site: stagingSites(s, 3)[0],
    leader: s.officers.findIndex((_, i) => i > 0 && available(s, i)),
    troops: 10000,
  };
  const total = totalArmy(s);
  s.truce[3] = s.day + 30;
  const copy = structuredClone(s);
  assert.ok(intervene(s, o));
  assert.deepEqual(s, copy);
  s.truce[3] = 0;
  assert.equal(intervene(s, o), "");
  assert.equal(s.legions[0].leader, o.leader);
  assert.equal(
    s.legions[0].units.reduce((n, u) => n + u.count, 0),
    10000,
  );
  assert.equal(s.legions[0].banner.mission?.goal, "夺都");
  assert.ok(s.wars[3] && !s.wars[id]);
  assert.equal(totalArmy(s), total);
  assert.equal(authority(s), a);
  assert.ok(intervene(s, { kind: 3, id }));
  reload(s);
});
test("各国内战并行八百日，逐日存档有效，和谈或吞并后各有结局", () => {
  const s = game();
  s.money = 200000;
  s.grain = 200000;
  const eligible = origins.filter(
    (id) => s.cities.filter((c) => c.owner === id).length >= 3,
  );
  for (const id of eligible) assert.equal(intervene(s, { kind: 0, id }), "");
  days(s, 10);
  assert.equal(s.schisms.wars.length, eligible.length);
  for (let i = 0; i < 800; i++) {
    days(s, 1);
    assert.ok(valid(s), "day " + s.day);
  }
  assert.ok(s.schisms.wars.every((w) => w.ended >= 0 && w.result));
  assert.ok(s.schisms.wars.some((w) => w.parties.some((p) => p.loss > 0)));
  reload(s);
});
test("外援从邻国实扣，截援九十日保留原驻军", () => {
  const s = game(),
    chief = lordZone(s, s.authority.marches[0])!.chief;
  assert.ok(riseAgainstCourt(s, chief));
  check(s);
  days(s, 1);
  const r = s.schisms.domestic[0],
    city = provinces(s, r.id)[0];
  assert.equal(r.patron, 1);
  const other = reload(s);
  assert.equal(intervene(other, { kind: 5, id: r.id }), "");
  for (const g of [s, other]) {
    g.day = 210;
    const n = troops(g);
    schismDay(g);
    assert.equal(troops(g), n);
    reload(g);
  }
  assert.ok(s.cities[city].guards > other.cities[city].guards);
});
test("宫变后成年失位皇子与低忠将领起兵，开封陷落仍可继续", () => {
  const s = game();
  s.day += 16 * 360;
  s.officers[lordZone(s, s.authority.marches[0])!.chief].loyal = 35;
  palaceSuccession(s);
  const t = reload(s);
  days(t, 1);
  assert.equal(t.schisms.domestic[0].prince, "赵德昭");
  assert.equal(t.ending, "");
  t.cities[0].owner = 1;
  check(t);
  assert.equal(t.ending, "");
  assert.ok(capital(t) > 0 && t.hq !== 0);
  reload(t);
});
test("损坏国别、重复势力、负数钱粮及虚假战局拒绝读入", () => {
  const s = game();
  split(s);
  for (const bad of [
    { id: splitBase },
    { id: 3 },
    { grain: -1 },
    { arms: 102 },
    { initial: 0 },
  ]) {
    const g = structuredClone(s);
    Object.assign(g.schisms.wars[0].parties[1], bad);
    assert.throws(() => decode(JSON.stringify(g)));
  }
  s.world.relations = [];
  assert.throws(() => decode(JSON.stringify(s)));
});
