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
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  type Game,
  zhouCampaign,
  advance,
  valid,
  available,
  council,
  finish,
  closeBattle,
  start,
  JOINT,
  tick,
  recoverOfficer,
} from "./game.ts";
import { captor, defectionChance } from "./captivity.ts";
import { service } from "./command.ts";
import { decode } from "./migration.ts";
import {
  edict,
  link,
  file,
  careerDay,
  cohesion,
  fieldBonus,
  formationStaff,
  biography,
  newCareers,
  tiesToCourt,
  validCareers,
} from "./careers.ts";
const raw = (name: string) =>
  readFileSync(
    new URL("./fixtures/" + name + ".json", import.meta.url),
    "utf8",
  );
function setup() {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.nextRaid = 500;
  s.grain = 500000;
  return s;
}
function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
}
function through(s: Game, day: number, roll = 0.98) {
  while (s.day < day) {
    const old = s.day;
    advance(s, 1, () => roll);
    assert.equal(s.day, old + 1);
    assert.ok(valid(s));
  }
}
test("V40 会战无损迁移，已到协军一并记功，预备军不领功", () => {
  const json = raw("v40-arms"),
    s = decode(json);
  assert.deepEqual(s, {
    ...withGovernors(JSON.parse(json)),
    version: 61,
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
  });
  assert.deepEqual(formationStaff(s, s.fronts[0]).sort(), [1, 5]);
  s.story = 3;
  while (s.fronts.length && s.day < 40) through(s, s.day + 1);
  assert.equal(file(s, 5).wins + file(s, 5).losses, 1);
  assert.equal(file(s, 1).wins + file(s, 1).losses, 1);
  assert.equal(file(s, 2).xp, 0);
  verify(s);
});
test("师徒合战后结义，重复发令不扣费，读档保留同阵加成", () => {
  const s = decode(raw("v41-careers"));
  assert.equal(fieldBonus(s, s.fronts[0]).joint, 4);
  through(s, 19);
  for (const i of [3, 5]) assert.equal(file(s, i).wins, 1);
  assert.equal(link(s, 3, 5)?.score, 32);
  assert.ok(file(s, 3).history.some((x) => x.text.includes("随师出征")));
  const { money, points } = s;
  assert.equal(edict(s, "结义", 3, 5), "");
  assert.ok(edict(s, "结义", 5, 3));
  assert.equal(s.money, money - 500);
  assert.equal(s.points, points - 1);
  assert.equal(cohesion(s, [5, 3]), 9);
  verify(s);
});
test("师徒不可循环，换主修后按旬授课，统率与专长同步成长", () => {
  const s = setup(),
    before = s.officers[3].skill;
  assert.ok(edict(s, "拜师", 3, 3));
  assert.equal(edict(s, "拜师", 3, 5), "");
  assert.ok(edict(s, "拜师", 5, 3));
  assert.equal(edict(s, "研习", 3, -1, 1), "");
  through(s, 9);
  assert.equal(file(s, 3).xp, 0);
  const g = decode(JSON.stringify(s));
  through(g, 70);
  const p = file(g, 3);
  assert.equal(p.practice[1], p.xp);
  assert.equal(biography(g, 3).level, 1);
  assert.equal(g.officers[3].skill, before + 1);
  assert.equal(edict(g, "出师", 3, 5), "");
  assert.equal(link(g, 3, 5)?.next, 0);
  verify(g);
});
test("军区任职暂停授课，改修治政后按月理政与共事", () => {
  const s = setup();
  assert.equal(edict(s, "拜师", 3, 5), "");
  assert.equal(edict(s, "研习", 3, -1, 5), "");
  s.zones[0].chief = 3;
  s.zones[0].deputy = 5;
  through(s, 30);
  assert.equal(file(s, 3).practice[5], 6);
  assert.equal(link(s, 3, 5)?.score, 8);
  verify(s);
});
function defeat(taken: boolean) {
  const s = setup();
  assert.equal(start(s, 4, 1, 8000, 0, false, 3, JOINT), "");
  advance(s, 4);
  const b = s.battle!;
  tick(s, b);
  b.ours = [500, 500, 500];
  finish(s, "败退", b, () => (taken ? 0 : 0.99));
  closeBattle(s);
  verify(s);
  return s;
}
test("败退后主将负伤，调解与赐宴共用冷却，伤愈不可重复延医", () => {
  const s = defeat(false);
  assert.ok(file(s, 1).injury > s.day);
  assert.ok(cohesion(s, [1, 3]) < 0);
  assert.equal(edict(s, "调解", 1, 3), "");
  assert.ok(edict(s, "赐宴", 3, 1));
  assert.equal(edict(s, "延医", 1), "");
  assert.ok(edict(s, "延医", 1));
  assert.equal(file(s, 1).injury, 0);
  assert.ok(cohesion(s, [1, 3]) > 0);
  verify(s);
});
test("俘将不能受旨，归朝或投敌后保留原战绩与宿怨", () => {
  const s = defeat(true);
  assert.ok(captor(s, 1));
  assert.ok(edict(s, "延医", 1));
  const g = decode(JSON.stringify(s));
  assert.equal(recoverOfficer(g, 0, 0, "赎回"), "");
  assert.equal(file(g, 1).losses, 1);
  verify(g);
  const w = s.conflicts[0],
    c = w.captives[0];
  s.officers[1].loyal = 50;
  const score = tiesToCourt(s, 1);
  assert.ok(score < 0);
  const odds = defectionChance(s, w.enemy, c);
  link(s, 1, 3)!.score = 40;
  assert.ok(defectionChance(s, w.enemy, c) < odds);
  link(s, 1, 3)!.score = -13;
  through(s, c.offerDay, 0);
  assert.equal(service(s, 1), w.enemy);
  assert.equal(file(s, 1).losses, 1);
  assert.equal(link(s, 1, 3)?.score, -13);
  verify(s);
});
test("好胜者功高未赏，同僚先升会损及交情与忠诚", () => {
  const s = setup();
  s.officers[1].merit = 1;
  s.officers[3].merit = 4;
  assert.equal(edict(s, "赐宴", 3, 1), "");
  const before = s.officers[3].loyal;
  assert.equal(council(s, "封官", 1), "");
  assert.equal(link(s, 1, 3)?.score, 5);
  assert.equal(s.officers[3].loyal, before - 2);
  verify(s);
});
test("致仕解除师徒但保留交情，辞世后不可再起复", () => {
  const s = setup(),
    i = 17;
  s.officers[i].hired = true;
  assert.equal(edict(s, "拜师", 4, i), "");
  assert.equal(edict(s, "致仕", i), "");
  assert.ok(!available(s, i));
  assert.equal(link(s, i, 4)?.teacher, "");
  assert.equal(link(s, 4, i)?.score, 6);
  assert.equal(edict(s, "复出", i), "");
  assert.ok(available(s, i));
  assert.equal(edict(s, "致仕", i), "");
  verify(s);
  s.day = 24 * 360;
  careerDay(s);
  assert.equal(file(s, i).status, "辞世");
  assert.ok(edict(s, "复出", i));
  assert.ok(validCareers(s));
  assert.ok(available(s, 1));
});
test("拒收损坏的历练、冒名师徒与反向重复交情", () => {
  for (const corrupt of [
    (s: Game) => (file(s, 3).xp = -1),
    (s: Game) => (link(s, 3, 5)!.teacher = "石守信"),
    (s: Game) => {
      const t = link(s, 3, 5)!;
      s.careers.ties.push({ ...t, a: t.b, b: t.a });
    },
  ]) {
    const s = decode(raw("v41-careers"));
    corrupt(s);
    assert.ok(!valid(s));
    assert.throws(() => decode(JSON.stringify(s)));
  }
});
