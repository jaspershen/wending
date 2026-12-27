import { slotCount } from "./schism-state.ts";
import { beginYear } from "./accounts.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newCampaign, declareWar, valid, advance } from "./game.ts";
import { decode } from "./migration.ts";
import {
  monarch,
  realmName,
  foreignDay,
  influence,
  leaders,
  quote,
} from "./foreign.ts";
import {
  court,
  minor,
  modifiers,
  policy,
  validForeign,
} from "./foreign-state.ts";
import { historyDay } from "./events.ts";
import { realms } from "./realms.ts";
import { courtPeople } from "./people.ts";
import { proposal } from "./embassy.ts";
import { leverage } from "./war.ts";
import { worldTurn } from "./world.ts";

const fresh = () => newCampaign(1, 959);
function roundTrip(s: ReturnType<typeof fresh>) {
  assert.ok(valid(s));
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(s, copy);
  return copy;
}
test("V0.49 迁档只添列国朝廷，不追扣钱粮或补算政变", () => {
  const old = JSON.parse(
    readFileSync(
      new URL("./fixtures/v50-annals.json", import.meta.url),
      "utf8",
    ),
  );
  const {
    survey,
    rivals,
    arsenal,
    league,
    schisms,
    foreign,
    version,
    ...rest
  } = roundTrip(decode(JSON.stringify(old)));
  assert.deepEqual(
    {
      ...rest,
      wars: rest.wars.slice(0, -slotCount),
      truce: rest.truce.slice(0, -slotCount),
      version: 50,
    },
    old,
  );
  assert.equal(version, 59);
  assert.equal(foreign.courts.length, 8);
  assert.equal(foreign.news.length, 0);
});
test("非月初暗助北汉武将，读档后三十日准时兵变。新朝承接战事、盟约和兵马", () => {
  let s = fresh();
  advance(s, 3);
  assert.equal(influence(s, 1, 2), "");
  assert.equal(declareWar(s, 1), "");
  s.world.relations.push({
    kind: "结盟",
    a: 1,
    b: 2,
    since: s.day,
    until: s.day + 180,
  });
  assert.equal(court(s, 1)!.due, 213);
  s.day = 212;
  foreignDay(s);
  assert.equal(monarch(s, 1), "刘钧");
  s = roundTrip(s);
  const before = structuredClone(s);
  s.day++;
  foreignDay(s);
  assert.equal(realmName(s, 1), "新晋");
  assert.equal(courtPeople(s, 1).ruler, monarch(s, 1));
  assert.equal(realms(s).find((x) => x.id === 1)?.name, "新晋");
  assert.notEqual(monarch(s, 1), "刘钧");
  for (const k of [
    "wars",
    "world",
    "conflicts",
    "cities",
    "officers",
    "invasions",
    "truce",
  ] as const)
    assert.deepEqual(s[k], before[k]);
  assert.match(s.annals.records[1].text, /北汉国主刘钧.*新晋/);
  assert.match(s.annals.records[0].text, /诸镇拒奉/);
  assert.equal(court(roundTrip(s), 1)?.dynasty, 1);
  s.day = 2700;
  historyDay(s);
  assert.ok(!s.annals.thrones.some((x) => x.id === 1));
});
test("干预有账可查，危机中可破例保主，冷却或余额不足均不扣费", () => {
  const s = fresh(),
    start = s.money,
    c = court(s, 1)!;
  assert.equal(leaders(s, c)[2], "杨业");
  assert.equal(influence(s, 1, 2), "");
  assert.equal(c.crisis, "武将");
  assert.equal(influence(s, 1, 3), "");
  assert.equal(c.crisis, "");
  assert.equal(s.money, start - 2100);
  assert.equal(s.fiscal.current!.amounts["外交军情"], 2100);
  assert.equal(s.points, 98);
  const before = structuredClone(s);
  for (const i of [-1, 0, 3, 4]) assert.ok(influence(s, 1, i));
  assert.deepEqual(s, before);
  s.day += 30;
  foreignDay(s);
  assert.equal(monarch(s, 1), "刘钧");
  roundTrip(s);
  s.money = 20;
  assert.ok(influence(s, 3, 1));
  assert.equal(s.money, 20);
  s.intel.effects.push({
    kind: "刺探军情",
    enemy: 3,
    target: "",
    until: s.day + 2,
  });
  assert.equal(quote(s, court(s, 3)!, 1).cost, 500);
});
test("文臣废立后幼主亲政，宗室夺位保留原国号，强主也能平乱", () => {
  for (const [id, action, expected] of [
    [9, 0, "文臣"],
    [6, 1, "宗室"],
    [10, 2, "武将"],
  ] as const) {
    const s = fresh(),
      c = court(s, id)!;
    const name = monarch(s, id);
    c.power =
      action === 0 ? [25, 50, 25] : action === 1 ? [50, 25, 25] : [31, 27, 42];
    assert.equal(influence(s, id, action), "");
    assert.equal(c.crisis, expected);
    if (id === 10) c.mandate = 100;
    s.day += 30;
    foreignDay(s);
    assert.equal(c.generation, id === 10 ? 0 : 1);
    assert.equal(c.dynasty, 0);
    assert.equal(monarch(s, id) === name, id === 10);
    if (id === 9) {
      assert.ok(minor(s, c));
      assert.equal(policy(s, c), "幼主辅政");
      for (let i = 0; i < 12; i++) {
        s.day += 30;
        beginYear(s);
        foreignDay(s);
      }
      assert.ok(!minor(s, c));
      assert.ok(s.foreign.news.some((r) => r.text.includes("亲政")));
    }
    roundTrip(s);
  }
});
test("被俘或亡国时停止干预与废立，不越权夺走已投宋将领", () => {
  const s = fresh(),
    c = court(s, 1)!;
  assert.equal(influence(s, 1, 2), "");
  declareWar(s, 1);
  s.conflicts[0].court.push({ city: 1, escape: -1, day: s.day });
  s.day += 30;
  foreignDay(s);
  assert.equal(c.generation, 0);
  assert.ok(influence(s, 1, 3));
  s.conflicts[0].court = [];
  for (const t of s.cities) if (t.owner === 1) t.owner = 2;
  s.day += 30;
  foreignDay(s);
  assert.equal(c.generation, 0);
  assert.ok(influence(s, 1, 3));
  const other = court(s, 3)!;
  const general = leaders(s, other)[2];
  s.officers.find((o) => o.name === general)!.hired = true;
  assert.notEqual(leaders(s, other)[2], general);
});
test("朝廷倾向改变使节胜算、敌军出兵优先级与和谈筹码", () => {
  const s = fresh(),
    c = court(s, 4)!;
  const offer = { realm: 4, other: -1, kind: "缔结同盟" as const, gift: false };
  c.power = [25, 25, 50];
  const hawk = proposal(s, offer).chance;
  assert.ok(modifiers(s, 4).aggression > 0);
  c.power = [25, 50, 25];
  assert.ok(proposal(s, offer).chance > hawk);
  assert.ok(modifiers(s, 4).aggression < 0);
  declareWar(s, 4);
  const w = s.conflicts[0];
  const peace = leverage(s, w).allowance;
  c.power = [25, 25, 50];
  assert.ok(leverage(s, w).allowance < peace);
});
test("十年列国推演可复现，朝局按月只算一次，存在夺位与改国号", () => {
  const run = () => {
    const s = fresh();
    for (let i = 0; i < 120; i++) {
      s.day += 30;
      const seed = s.world.seed;
      foreignDay(s);
      assert.equal(s.world.seed, seed);
      const before = structuredClone(s.foreign);
      foreignDay(s);
      assert.deepEqual(s.foreign, before);
      worldTurn(s);
      historyDay(s);
      assert.ok(validForeign(s));
    }
    return s.foreign;
  };
  const z = run();
  assert.deepEqual(run(), z);
  assert.ok(z.courts.some((c) => c.dynasty > 0));
  assert.ok(z.courts.some((c) => c.generation > c.dynasty));
  assert.ok(z.courts.every((c) => c.generation <= 5));
});
test("拒读权势、国别、危机、时序或人物世系损坏的存档", () => {
  for (const bad of [
    { power: [20, 60, 40] },
    { id: 3 },
    { crisis: "权宦" },
    { due: 200 },
    { cooldown: 999 },
    { dynasty: 1 },
    { since: -1 },
    { minority: 300 },
  ]) {
    const s = fresh();
    Object.assign(s.foreign.courts[0], bad);
    assert.throws(() => decode(JSON.stringify(s)));
  }
});
