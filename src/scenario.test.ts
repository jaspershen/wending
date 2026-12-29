import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  cityTroops,
  totalArmy,
  sum,
  valid,
  start,
  CENTRAL,
} from "./game.ts";
import { decode } from "./migration.ts";
import { opening, qingyuan, liangzhou } from "./scenario960.ts";
import { district } from "./regions.ts";
import { garrisonText, report, forceText, mapDeployments } from "./recon.ts";
import { dispatch, processIntel } from "./intelligence.ts";
import { deployments } from "./deployments.ts";
import { courtSeat } from "./war.ts";

test("建隆元年分列泉漳与凉州，麟州入朔方，军民总额不随种子变化", () => {
  for (const seed of [1, 959, 10000]) {
    const s = newCampaign(1, seed);
    assert.equal(new Set(s.cities.map((c) => c.owner)).size, 18);
    for (const [id, item] of Object.entries(opening)) {
      const towns = s.cities.filter((c) => c.owner === Number(id));
      assert.equal(sum(towns.map((c) => c.pop)), item.population * 1000);
      assert.equal(sum(towns.map((c) => c.guards)), item.troops * 1000);
      assert.ok(towns.every((c) => c.guards > 0 && c.guards < c.pop));
    }
    assert.equal(s.cities[130].owner, s.side);
    assert.equal(district(130, s).name, "朔方军区");
    assert.equal(courtSeat(s, qingyuan), 167);
    assert.equal(courtSeat(s, liangzhou), 295);
    assert.equal(s.cities[166].owner, qingyuan);
    assert.equal(s.cities.filter((c) => c.owner === 3).length, 19);
    assert.equal(s.cities.filter((c) => c.owner === 5).length, 13);
    assert.equal(totalArmy(s), 280000);
    assert.ok(valid(s));
    assert.deepEqual(decode(JSON.stringify(s)), s);
  }
});
test("旧档仅扩充朝廷与名册，不重置占领、守军、人口或在途军令", () => {
  const raw = JSON.parse(
    readFileSync(new URL("./fixtures/v70-liao.json", import.meta.url), "utf8"),
  );
  raw.cities[167].guards = 137;
  raw.cities[295].pop = 10001;
  const s = decode(JSON.stringify(raw));
  for (const k of [
    "cities",
    "zones",
    "moves",
    "fronts",
    "legions",
    "world",
  ] as const)
    assert.deepEqual(s[k], raw[k]);
  assert.deepEqual(s.officers.slice(0, 82), raw.officers);
  assert.equal(
    s.cities.filter((c) => c.owner === liangzhou || c.owner === qingyuan)
      .length,
    0,
  );
  assert.deepEqual(decode(JSON.stringify(s)), s);
});
test("部署图我军逐州实报，行军不重复，边哨报区间，空城与重兵在腹地均待探", () => {
  const s = newCampaign(1, 959);
  assert.equal(start(s, 4, 2, 5000, 3, false, -1, CENTRAL), "");
  const rows = mapDeployments(s);
  const ours = rows.filter((d) => d.owner === s.side);
  assert.deepEqual(
    ours.find((d) => d.kind === "驻军" && d.target === 0)?.counts,
    cityTroops(s, 0),
  );
  assert.equal(sum(ours.map((d) => d.count)), totalArmy(s));
  assert.ok(ours.some((d) => d.route && d.count === 5000));
  const border = rows.find((d) => d.kind === "驻军" && d.target === 4)!;
  assert.equal(border.count, 0);
  assert.equal(border.commander, "");
  assert.match(forceText([border]), /–/);
  assert.equal(forceText([border]), garrisonText(s, 4));
  const hidden = () =>
    mapDeployments(s).find((d) => d.target === 319 && d.kind === "驻军")!;
  const a = hidden();
  assert.equal(forceText([a]), "待探");
  assert.ok(deployments(s).some((d) => d.target === 319 && d.count > 0));
  s.cities[319].guards = 0;
  assert.deepEqual(hidden(), a);
});
test("刺探成功限本州三十日，届满或易主立即失效，失手不泄露实数", () => {
  for (const roll of [0, 0.99]) {
    const s = newCampaign(1, 959);
    assert.equal(
      dispatch(s, { kind: "刺探军情", enemy: 2, target: "临潢府" }, () => roll),
      "",
    );
    s.day = s.intel.orders[0].due;
    processIntel(s);
    assert.equal(report(s, 319).exact, roll === 0);
    assert.equal(garrisonText(s, 320), "待探");
    if (roll) {
      assert.equal(garrisonText(s, 319), "待探");
      continue;
    }
    const g = decode(JSON.stringify(s));
    g.day += 29;
    assert.equal(
      mapDeployments(g).find((d) => d.target === 319 && d.kind === "驻军")
        ?.count,
      g.cities[319].guards,
    );
    g.cities[319].owner = 1;
    assert.equal(report(g, 319).exact, false);
    g.cities[319].owner = 2;
    g.day++;
    assert.equal(garrisonText(g, 319), "待探");
  }
});
