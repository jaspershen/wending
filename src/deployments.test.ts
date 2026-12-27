import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { deployments, progress } from "./deployments.ts";
import {
  zhouCampaign,
  sum,
  cityTroops,
  advance,
  assemble,
  transfer,
  reinforce,
  redirect,
  start,
  PERSONAL,
  CENTRAL,
  JOINT,
  fieldArmy,
  totalArmy,
  valid,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { realms } from "./realms.ts";

function check(s: Game) {
  const before = structuredClone(s);
  const rows = deployments(s);
  assert.deepEqual(s, before);
  const ours = rows.filter((d) => d.owner === s.side);
  assert.equal(sum(ours.map((d) => d.count)), totalArmy(s));
  assert.equal(
    sum(ours.filter((d) => d.kind !== "驻军").map((d) => d.count)),
    fieldArmy(s),
  );
  for (const d of rows) {
    assert.ok(s.cities[d.target]);
    if (d.counts) assert.equal(sum(d.counts), d.count);
    if (d.route) {
      assert.ok(s.cities[d.route.origin]);
      assert.ok(d.route.arrival > s.day);
      assert.ok(progress(s.day, d.route) >= 0 && progress(s.day, d.route) < 1);
    }
  }
  assert.ok(valid(s));
  assert.deepEqual(deployments(decode(JSON.stringify(s))), rows);
  return rows;
}
const levies = [
  { source: PERSONAL, count: 1000 },
  { source: CENTRAL, count: 2000 },
  { source: 1, count: 1500 },
  { source: 2, count: 3000 },
];
function attack(timing: "先到先战" | "会齐再战") {
  const s = zhouCampaign();
  assert.equal(start(s, 4, 1, levies, 3, false, 2, JOINT, timing), "");
  return s;
}
test("兵势按大营列三军，合计与全国名册一致，无兵州不重复计算", () => {
  const s = zhouCampaign();
  const all = check(s);
  assert.equal(all.filter((d) => d.owner === s.side).length, 13);
  assert.deepEqual(all.find((d) => d.target === 0)?.counts, cityTroops(s, 0));
  assert.equal(all.find((d) => d.target === 4)?.count, 2800);
  assert.equal(all.filter((d) => d.route).length, 0);
});
test("多营合兵，同地同日合一线，早到部队在目标待命", () => {
  const s = attack("会齐再战");
  const startRows = check(s).filter((d) => d.kind === "军团");
  assert.equal(startRows.length, 3);
  assert.deepEqual(
    startRows.find((d) => d.route?.origin === 0)?.counts,
    [1000, 2000, 0],
  );
  advance(s, 1);
  assert.equal(
    progress(s.day, check(s).find((d) => d.route?.origin === 2)!.route!),
    0.5,
  );
  advance(s, 1);
  const rows = check(s);
  assert.equal(rows.find((d) => d.status === "待会师")?.count, 3000);
  assert.equal(sum(rows.filter((d) => d.route).map((d) => d.count)), 4500);
});
test("先到先战按战场余兵与城内预备队计数，后军和增援单列，转移时旧路线消失", () => {
  const s = attack("先到先战");
  assert.equal(reinforce(s, 4, 3, 6, 4000), "");
  advance(s, 1);
  advance(s, 1);
  const f = s.fronts[0];
  const rows = check(s);
  assert.equal(rows.find((d) => d.status === "野战")?.count, sum(f.ours));
  assert.equal(
    sum(rows.filter((d) => d.status === "后军").map((d) => d.count)),
    4500,
  );
  assert.equal(rows.find((d) => d.status === "增援")?.count, 4000);
  const defenders = sum(f.enemy) + Math.ceil(f.foes * 0.45);
  assert.equal(
    rows.find((d) => d.target === 4 && d.owner === 1)?.count,
    defenders,
  );
  assert.equal(cityTroops(s, 4)[2], defenders);
  assert.equal(
    realms(s).find((r) => r.id === 1)?.guards,
    sum(rows.filter((d) => d.owner === 1).map((d) => d.count)),
  );
  assert.equal(redirect(s, 4, 1, false), "");
  assert.ok(!check(s).some((d) => d.target === 4 && d.route));
  assert.ok(check(s).some((d) => d.status === "撤军"));
  for (let i = 0; i < 8; i++) {
    advance(s, 1);
    const next = check(s);
    assert.ok(!next.some((d) => d.status === "休整" && d.route));
  }
});
test("前线集结、军区调防、待命均以各自军令为准", () => {
  const s = zhouCampaign();
  assert.equal(
    assemble(
      s,
      1,
      2,
      1,
      { name: "北征", deputies: [2], generals: [] },
      levies.slice(0, 3),
    ),
    "",
  );
  assert.equal(transfer(s, 1, 6, 1111), "");
  const rows = check(s);
  assert.equal(rows.find((d) => d.status === "调防")?.count, 1111);
  assert.equal(rows.filter((d) => d.status === "集结").length, 2);
  for (let i = 0; i < 6; i++) advance(s, 1);
  const after = check(s);
  assert.equal(after.find((d) => d.name === "北征")?.status, "待命");
  assert.ok(!after.some((d) => d.route));
});
test("来袭预报跟随交战、停战变化，不虚增守军，实际边关急报与未改变的预报一致", () => {
  const s = zhouCampaign();
  s.nextRaid = 5;
  const raid = check(s).find((d) => d.kind === "来袭")!;
  assert.equal(s.cities[raid.route!.origin].owner, raid.owner);
  assert.equal(s.cities[raid.target].owner, s.side);
  const other = structuredClone(s);
  other.truce[raid.owner] = 20;
  assert.notEqual(
    check(other).find((d) => d.kind === "来袭")?.owner,
    raid.owner,
  );
  advance(s, 5);
  assert.equal(s.raidOwner, raid.owner);
  assert.equal(s.ambush, raid.target);
  assert.equal(s.event, "边关急报");
  assert.ok(!check(s).some((d) => d.kind === "来袭"));
});
test("所有历史档在原有行军、调防和会师状态下均可绘制", () => {
  const dir = new URL("./fixtures/", import.meta.url);
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".json"))) {
    const s = decode(readFileSync(new URL(name, dir), "utf8"));
    check(s);
  }
});
