import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  declareWar,
  finish,
  start,
  CENTRAL,
  valid,
  totalArmy,
  reason,
  links,
  held,
} from "./game.ts";
import { courtSeat, ongoing, leverage, seatTitle } from "./war.ts";
import { geo } from "./atlas-data.ts";
import { northStart, liaoSites, steppe } from "./liao.ts";
import { decode } from "./migration.ts";
import { district } from "./regions.ts";
import { terrain } from "./arms.ts";
const sample = () =>
  JSON.parse(
    readFileSync(
      new URL("./fixtures/v69-statecraft.json", import.meta.url),
      "utf8",
    ),
  );
test("建隆初年三京与关南，辽新增七个防区，道路接入各营", () => {
  const s = newCampaign(1, 959);
  assert.equal(s.cities.filter((c) => c.owner === 2).length, 48);
  assert.equal(
    s.cities.filter((c) => c.owner === 2).reduce((n, c) => n + c.guards, 0),
    116800,
  );
  assert.equal(held(s).length, 119);
  assert.equal(totalArmy(s), 280000);
  for (const town of ["莫州", "瀛州", "雄州·冀", "霸州"])
    assert.equal(s.cities.find((c) => c.id === town)?.owner, s.side);
  assert.equal(courtSeat(s, 2), 319);
  assert.equal(seatTitle(s, 319), "上京");
  assert.equal(s.cities[319].id, "临潢府");
  assert.equal(s.cities[343].id, "辽阳府");
  assert.equal(s.cities[5].id, "幽州");
  assert.equal(terrain(333), 3);
  assert.ok(links[134].includes(333));
  assert.equal(s.zones.filter((z) => z.hub >= northStart).length, 7);
  assert.ok(
    liaoSites.every((v, i) => district(northStart + i, s).hub >= northStart),
  );
  assert.equal(s.cities.filter((_, i) => steppe(i)).length, 3);
  assert.ok(reason(s, 319));
  assert.deepEqual(decode(JSON.stringify(s)), s);
});
test("破燕地野战军、取南京幽州，辽帝仍在上京，未记入破京或受降", () => {
  const s = newCampaign(1, 959);
  assert.equal(declareWar(s, 2), "");
  for (const leader of [2, 3]) {
    assert.equal(start(s, 5, leader, 10000, 3, false, -1, CENTRAL), "");
    const f = s.fronts[0];
    assert.equal(!!f.clash, leader === 2);
    finish(s, "大捷", f, () => 0.999);
    assert.ok(!f.tookCapital);
  }
  const w = ongoing(s, 2)!;
  assert.equal(w.initial, 48);
  assert.deepEqual(w.court, []);
  assert.deepEqual(w.gained, [5]);
  assert.equal(s.cities[5].owner, s.side);
  assert.equal(courtSeat(s, 2), 319);
  assert.equal(leverage(s, w).surrender, false);
  assert.ok(valid(s));
  assert.equal(courtSeat(decode(JSON.stringify(s)), 2), 319);
});
test("北方图块包含各自图钉，不覆盖旧城，边界无重复键", () => {
  const keys = geo.borders.map((b) => b.a + "-" + b.b);
  assert.equal(new Set(keys).size, keys.length);
  geo.districts.slice(northStart).forEach((d, i) => {
    const ring = d
      .slice(1, -1)
      .split(" ")
      .map((x) => x.split(",").map(Number));
    const hit = geo.cities.flatMap(([x, y], j) => {
      let inside = false;
      ring.forEach(([a, b], k) => {
        const [c, e] = ring[(k + 1) % ring.length];
        if (b > y !== e > y && x < a + ((y - b) * (c - a)) / (e - b))
          inside = !inside;
      });
      return inside ? [j] : [];
    });
    assert.deepEqual(hit, [northStart + i]);
  });
});
test("V0.90 邀盟档增补北疆，保留旧军区、联军和国策，重载不追加", () => {
  const old = sample();
  old.zones[0].name = "临潢军区";
  const s = decode(JSON.stringify(old));
  assert.deepEqual(s.cities.slice(0, northStart), old.cities);
  assert.deepEqual(s.zones.slice(0, old.zones.length), old.zones);
  assert.equal(s.zones[35].name, "临潢1军区");
  assert.deepEqual(s.congress, old.congress);
  assert.deepEqual(s.policies, old.policies);
  assert.equal(courtSeat(s, 2), 319);
  assert.deepEqual(decode(JSON.stringify(s)), s);
});
test("辽已亡的旧档随原都归属，统一档不复国增兵", () => {
  for (const owner of [1, 7]) {
    const s = decode(
      readFileSync(
        new URL("./fixtures/v70-liao.json", import.meta.url),
        "utf8",
      ),
    );
    const legacy = {
      ...s,
      version: 69,
      zones: s.zones.slice(0, 35),
      cities: s.cities.slice(0, northStart),
    };
    for (const c of legacy.cities)
      if (owner === 7 || c.owner === 2) {
        if (c.owner !== s.side) c.guards = 0;
        c.owner = owner;
      }
    if (owner === 7) {
      legacy.extended = true;
      legacy.ending = "天下一统";
    }
    const g = decode(JSON.stringify(legacy));
    assert.equal(courtSeat(g, 2), -1);
    assert.ok(
      g.cities
        .slice(northStart)
        .every((c) => c.owner === owner && c.guards === 0),
    );
    assert.equal(totalArmy(g), 280000);
    assert.equal(g.ending, legacy.ending);
    assert.deepEqual(decode(JSON.stringify(g)), g);
  }
});
