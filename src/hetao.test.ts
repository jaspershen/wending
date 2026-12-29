import { silverFixture } from "./legacy-roster.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  advance,
  valid,
  held,
  totalArmy,
  tick,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { hetao, splitId } from "./frontier.ts";
import { rebelRealm } from "./command.ts";
import { realms } from "./realms.ts";
import { terrain, doctrine } from "./arms.ts";
import { scheduleSplit } from "./schisms.ts";
import { challenge, enemyCamps } from "./encounter.ts";
const fixture = (name: string) =>
  readFileSync(
    new URL("./fixtures/" + name + ".json", import.meta.url),
    "utf8",
  );
function roundtrip(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
}

test("河套七地与宋、辽相接，内战与旧军府编号互不冲突", () => {
  const s = newCampaign(1, 959);
  const r = realms(s).find((r) => r.id === hetao)!;
  assert.deepEqual(new Set(r.neighbors), new Set([7, 2]));
  assert.equal(r.guards, 11000);
  assert.deepEqual(r.cities, [312, 313, 314, 315, 316, 317, 318]);
  assert.equal(terrain(313), 2);
  assert.equal(terrain(317), 3);
  assert.equal(
    doctrine(hetao)
      .row.slice(2, 4)
      .reduce((a, b) => a + b),
    58,
  );
  assert.deepEqual([44, 55, 56, 57].map(rebelRealm), [76, 87, 101, 102]);
  assert.deepEqual([8, 13, 14].map(splitId), [88, 98, 103]);
  assert.ok(scheduleSplit(s, hetao, true));
  for (let i = 0; i < 12; i++) advance(s, 1, () => 0.999);
  assert.deepEqual(
    s.schisms.wars[0].parties.map((p) => p.id),
    [100, 103],
  );
  roundtrip(s);
});
test("河套骑军从七地集结，丰州决战与俘虏可存取", () => {
  const s = decode(fixture("v63-hetao"));
  const h = enemyCamps(s)[0];
  assert.equal(h.origin, 312);
  assert.deepEqual([h.leader, h.deputy], ["王承美", "贺兰朔"]);
  assert.equal(h.columns.length, 7);
  for (let i = 0; i < 30 && s.legions[0].ready > s.day; i++) advance(s, 1);
  assert.equal(challenge(s, hetao, 1, 0), "");
  for (let i = 0; i < 10 && !s.battle; i++) advance(s, 1);
  assert.equal(s.battle?.clash?.origin, 312);
  roundtrip(s);
  for (let i = 0; i < 100 && !s.battle?.outcome; i++) tick(s);
  assert.equal(s.battle?.outcome, "大捷");
  assert.ok(s.conflicts[0].batches.length);
  roundtrip(s);
});
test("旧档保留原有军区名、将领、条约、军团和战场", () => {
  for (const name of ["v60-era", "v61-clash", "v62-exercise"]) {
    const raw = JSON.parse(fixture(name));
    raw.zones[0].name = "河套军区";
    const s = decode(JSON.stringify(raw));
    for (const k of [
      "cities",
      "zones",
      "officers",
      "rivals",
      "wars",
      "truce",
    ] as const)
      assert.deepEqual(s[k].slice(0, raw[k].length), raw[k], name + k);
    for (const k of [
      "legions",
      "conflicts",
      "world",
      "embassy",
      "battle",
    ] as const)
      assert.deepEqual(s[k], silverFixture(raw[k]), name + k);
    assert.deepEqual(s.foreign.courts.slice(0, 14), raw.foreign.courts);
    assert.equal(s.zones[34].name, "河套1军区");
    assert.equal(s.cities[312].owner, hetao);
    roundtrip(s);
  }
});
test("已统一旧档不再出现敌国或额外兵力", () => {
  const s = decode(
    readFileSync(new URL("./fixtures/v70-liao.json", import.meta.url), "utf8"),
  );
  const old = {
    ...s,
    version: 62,
    cities: s.cities.slice(0, 312).map((c) => ({
      ...c,
      owner: s.side,
      guards: c.owner === s.side ? c.guards : 0,
    })),
    zones: s.zones.slice(0, 34).map((z) => ({
      ...z,
      chief: z.chief < 56 ? z.chief : -1,
      deputy: -1,
    })),
    careers: { ...s.careers, files: [] },
    officers: s.officers.slice(0, 56),
    rivals: s.rivals.slice(0, 14),
    foreign: { ...s.foreign, courts: s.foreign.courts.slice(0, 14) },
    wars: s.wars.slice(0, 100),
    truce: s.truce.slice(0, 100),
    extended: true,
    ending: "天下一统",
  };
  const migrated = decode(JSON.stringify(old));
  assert.equal(held(migrated).length, 351);
  assert.equal(totalArmy(migrated), 280000);
  roundtrip(migrated);
});
