import { newRivals } from "./doctrine.ts";
import { newSurvey } from "./overview.ts";
import { newArsenal } from "./arsenal.ts";
import { newLeague } from "./league.ts";
import { newSchisms } from "./schism-state.ts";
import { newForeign } from "./foreign-state.ts";
import { newAnnals } from "./annals.ts";
import { withGovernors } from "./legacy-roster.ts";
import { newAuthority } from "./authority.ts";
import { newRevenue } from "./revenue.ts";
import { newRecovery } from "./recovery.ts";
import { newFiscal } from "./accounts.ts";
import { newPolitics } from "./politics.ts";
import { newPatents } from "./patents.ts";
import { newCareers } from "./careers.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  zhouCampaign,
  valid,
  advance,
  totalArmy,
  fieldCounts,
  sum,
  start,
  CENTRAL,
  combatRating,
  tick,
  stagingSites,
  travel,
  musterPlan,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { establish, generals, standard } from "./theaters.ts";
import {
  newArms,
  distribute,
  apportion,
  drill,
  kits,
  deployed,
  effects,
  sky,
  pace,
  refit,
  routeDays,
  doctrine,
  meal,
} from "./arms.ts";
import { seats } from "./prefectures.ts";
const raw = (v: string) =>
  readFileSync(new URL("./fixtures/" + v + ".json", import.meta.url), "utf8");
const restored = (s: Game) => decode(JSON.stringify(s));
test("V39 在途合围军沿用原日程和军粮。旧战斗不重算兵种", () => {
  const old = raw("v39-theater"),
    s = decode(old);
  assert.deepEqual(s, {
    ...withGovernors(JSON.parse(old)),
    version: 59,
    schisms: newSchisms(),
    league: newLeague(),
    arsenal: newArsenal(),
    survey: newSurvey(),
    rivals: newRivals(),
    foreign: newForeign(),
    annals: newAnnals(),
    authority: newAuthority(),
    startDay: 0,
    revenue: newRevenue(),
    rescues: [],
    recovery: newRecovery(),
    fiscal: newFiscal(),
    politics: newPolitics(),
    patents: newPatents(),
    careers: newCareers(),
    arms: newArms(),
  });
  assert.equal(deployed(s, s.fronts[0]), undefined);
  const first = s.legions.find((a) => a.wing)!.ready;
  assert.equal(
    drill(
      s,
      kits.slice(1, 4).map((k) => k.row),
    ),
    "",
  );
  advance(s, first - s.day);
  assert.equal(s.fronts[0].allied, 10000);
  assert.deepEqual(restored(s), s);
});
test("七兵种按每一军的整数人数配平。改编不改兵额和品级，重复或非法改令不扣政令", () => {
  const s = zhouCampaign(),
    t = newArms();
  assert.deepEqual(
    [0, 1, 2].map((i) => combatRating([0, 1, 2].map((j) => +(i === j)))),
    [500, 300, 100],
  );
  for (const n of [0, 1, 3, 79, 8001, 150076]) {
    const counts = [n, 31, 2003];
    assert.equal(sum(distribute(counts, t)), sum(counts));
  }
  assert.equal(sum(apportion(100, [0, 20, 50, 5, 5, 77, 8])), 100);
  const before = structuredClone(s);
  t[1][3]++;
  assert.ok(drill(s, t));
  assert.deepEqual(s, before);
  t[1] = [...kits[4].row];
  assert.equal(drill(s, t), "");
  assert.ok(drill(s, t));
  t[1][2] = 70;
  assert.equal(s.arms[1][2], 0);
  assert.equal(s.points, before.points - 1);
  assert.equal(totalArmy(s), totalArmy(before));
  assert.deepEqual(restored(s), s);
});
test("各州地形固定，四季按游戏月历，天气每五日可重现。风雪阻行，舟师利于渡江", () => {
  assert.deepEqual(
    [0, 90, 180, 270].map((day) => sky(0, day).season),
    ["夏", "秋", "冬", "春"],
  );
  assert.deepEqual(
    [0, 4, 10, 14].map((id) => sky(id, 0).land),
    ["平原", "山地", "江河", "关隘"],
  );
  seats.forEach((_, id) => assert.deepEqual(sky(id, 0), sky(id, 4)));
  const dates = Array.from({ length: 72 }, (_, i) => i * 5);
  const snow = dates.find((d) => sky(4, d).weather === "大雪")!;
  const rain = dates.find((d) => sky(10, d).weather === "暴雨")!;
  assert.ok(Number.isFinite(snow) && Number.isFinite(rain));
  assert.ok(pace(6, 4, snow, kits[0].row) > pace(6, 4, 0, kits[0].row));
  assert.ok(pace(6, 10, rain, kits[4].row) < pace(6, 10, rain, kits[1].row));
  assert.ok(
    effects(10, rain, kits[6].row, 3).tactics[4] <
      effects(10, 0, kits[6].row, 3).tactics[4],
  );
});
test("平原、山地、江河和关隘适用不同搭配。敌国优势、守备与攻城独立结算", () => {
  const e = (id: number, k: number, enemy = 1) =>
    effects(id, 0, kits[k].row, enemy);
  assert.ok(e(0, 1).attack > e(0, 3).attack);
  assert.ok(e(4, 1).attack < e(4, 3).attack);
  assert.ok(e(10, 4).attack > e(10, 2).attack);
  assert.ok(e(14, 5).breach > e(14, 2).breach);
  assert.ok(e(0, 0, 2).pressure > e(0, 0, 5).pressure);
  assert.ok(e(10, 0, 5).pressure > e(10, 0, 2).pressure);
  assert.ok(effects(4, 0, kits[6].row, 1, true).attack > e(4, 6).attack);
  for (let i = 0; i < 11; i++) assert.equal(sum(doctrine(i).row), 100);
});
test("配兵影响实际抵达日、野战杀伤、破门与马料。出征后改编不改在途部队", () => {
  function play(k: number, gate = false) {
    const s = zhouCampaign(1);
    s.arms[1] = [...kits[k].row];
    const rows = [{ source: CENTRAL, count: 8000 }];
    const predicted = musterPlan(s, 4, rows);
    assert.equal(start(s, 4, 1, rows, 0), "");
    const b = s.fronts[0];
    assert.equal(b.arrival, predicted.routes[0].arrival);
    if (k !== 4)
      assert.equal(drill(s, [s.arms[0], kits[4].row, s.arms[2]]), "");
    assert.deepEqual(b.arms!.table[1], kits[k].row);
    advance(s, b.arrival);
    const battle = s.battle!;
    if (gate) {
      battle.phase = 1;
      battle.order = [5, 5, 5];
      battle.wall = 5000;
    }
    const wall = battle.wall;
    tick(s);
    return {
      enemy: sum(battle.enemy),
      breach: wall - battle.wall,
      ration: meal(battle, 8000),
      day: s.day,
    };
  }
  assert.ok(play(3).enemy < play(1).enemy);
  assert.ok(play(5, true).breach > play(2, true).breach);
  assert.ok(play(1).ration > play(0).ration);
  assert.ok(play(2).day < play(1).day);
});
test("战区不同军团按各自配兵会师，后方改编不改变已参战人数，禁止重编协同军", () => {
  const s = decode(raw("v40-arms")),
    b = s.fronts[0];
  const troops = deployed(s, b)!;
  assert.equal(sum(troops), 21000);
  assert.equal(troops[5], 5250);
  assert.equal(troops[6], 3900);
  const wing = s.legions.find((a) => a.wing)!;
  assert.ok(refit(s, wing.banner.id, 3));
  assert.equal(drill(s, newArms()), "");
  assert.deepEqual(deployed(s, b), troops);
  assert.deepEqual(restored(s), s);
  for (let i = 0; i < 6; i++) {
    advance(s, 1, () => 0.9);
    assert.ok(valid(s));
    if (s.fronts[0]?.allied)
      assert.equal(
        sum(deployed(s, s.fronts[0])!),
        sum(s.fronts[0].ours) + s.fronts[0].allied!,
      );
  }
});
test("专属配兵随军团保留，预备军归营后可撤销专属编制", () => {
  const s = zhouCampaign(1, 959),
    enemy = 3,
    sites = stagingSites(s, enemy);
  assert.equal(
    establish(s, {
      ...standard,
      enemy,
      goal: "守备边境",
      name: "南境",
      roster: (["主力", "预备"] as const).map((role, i) => ({
        key: 0,
        kit: i + 1,
        site: sites[i],
        leader: generals(s)[i],
        count: 5000,
        role,
      })),
    }),
    "",
  );
  const a = s.legions[1];
  assert.ok(refit(s, a.banner.id, 4));
  while (s.day < a.ready) advance(s, 1);
  assert.equal(refit(s, a.banner.id, 4), "");
  assert.equal(a.banner.kit, 4);
  assert.equal(
    routeDays(s, a, 10),
    pace(travel(a.city, 10), 10, s.day, kits[4].row),
  );
  assert.equal(refit(s, a.banner.id), "");
  assert.equal(a.banner.kit, undefined);
  assert.equal(sum(fieldCounts(a)), 5000);
  assert.ok(valid(s));
});
test("拒绝伪造兵种、损坏的军令和编制超额存档", () => {
  for (const corrupt of [
    (s: Game) => s.arms[1][0]++,
    (s: Game) => s.arms[2].pop(),
    (s: Game) => (s.fronts[0].arms!.table[1][0] = -10),
    (s: Game) => (s.fronts[0].arms!.forage = 0),
    (s: Game) => (s.legions[0].banner.kit = 88),
    (s: Game) => s.legions.find((a) => a.wing)!.wing!.table![0].push(100),
  ]) {
    const s = decode(raw("v40-arms"));
    corrupt(s);
    assert.throws(() => restored(s));
  }
});
