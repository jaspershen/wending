import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  type Game,
  advance,
  assemble,
  newCampaign,
  CENTRAL,
  PERSONAL,
  valid,
  tick,
  closeBattle,
  totalArmy,
  sum,
  refuse,
} from "./game.ts";
import { challenge } from "./encounter.ts";
import { decode, SaveError } from "./migration.ts";
import { exercise, exercisePlan } from "./exercise.ts";
import { file, seminar, tuition } from "./careers.ts";
import { attackBonus, experience, profile, rank } from "./service-roll.ts";
import { forceRatings, general } from "./ratings.ts";
import { remaining } from "./war.ts";
import { batches, registerCaptives, screen } from "./prisoners.ts";
function days(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    advance(s, 1, () => 0.99);
    assert.ok(valid(s));
  }
}
function reload(s: Game) {
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
function army() {
  const s = newCampaign(1, 959);
  assert.equal(
    assemble(s, 1, 2, 2, { name: "河东军", deputies: [5], generals: [3] }, [
      { source: CENTRAL, count: 18000 },
      { source: PERSONAL, count: 6000 },
    ]),
    "",
  );
  days(s, s.legions[0].ready - s.day);
  return s;
}
function victory() {
  const s = army();
  assert.equal(challenge(s, 1, 1, 0), "");
  for (let i = 0; i < 10 && !s.battle; i++) days(s, 1);
  for (let i = 0; i < 60 && !s.battle!.outcome; i++) tick(s);
  assert.equal(s.battle!.outcome, "大捷");
  return reload(s);
}
test("军团操练和主将进修可并行，扣一次军需，十日结业，存档续训", () => {
  let s = army();
  const a = s.legions[0],
    old = general(s, 2),
    p = exercisePlan(s, a),
    { points, money, grain } = s;
  assert.equal(exercise(s, 1), "");
  assert.equal(seminar(s, 2, 1), "");
  assert.ok(exercise(s, 1));
  assert.ok(seminar(s, 2, 4));
  assert.deepEqual(
    [s.points, s.money, s.grain],
    [points - 2, money - p.money - tuition, grain - p.grain],
  );
  days(s, 5);
  s = reload(s);
  days(s, 4);
  assert.equal(profile(s, s.legions[0]).xp, 0);
  assert.equal(file(s, 2).xp, 0);
  days(s, 1);
  const b = s.legions[0],
    g = general(s, 2);
  assert.equal(file(s, 2).practice[1], 20);
  assert.equal(file(s, 2).xp, 20);
  assert.ok(g.attack > old.attack && g.defense > old.defense);
  assert.equal(profile(s, b).xp, 400);
  assert.equal(forceRatings(s, b).veteran, 4);
  assert.equal(profile(s, b).exercise, undefined);
  assert.equal(file(s, 2).course, undefined);
  assert.equal(profile(s, b).veterans, 0);
  reload(s);
});
test("出征期间暂停，军团与主将归营分别续训，兵力不会凭空增长", () => {
  const s = army();
  assert.equal(exercise(s, 1), "");
  assert.equal(seminar(s, 2, 4), "");
  days(s, 2);
  assert.equal(challenge(s, 1, 1, 0), "");
  days(s, 2);
  assert.equal(
    (s.fronts[0] ?? (s.battle as (typeof s.fronts)[number])).banner!.roll!
      .exercise!.left,
    8,
  );
  assert.equal(file(s, 2).course!.left, 8);
  for (let i = 0; i < 8 && !s.battle; i++) days(s, 1);
  while (!s.battle!.outcome) tick(s);
  const count = totalArmy(s);
  closeBattle(s);
  days(s, 8);
  assert.equal(totalArmy(s), count);
  assert.equal(file(s, 2).course, undefined);
  assert.ok(file(s, 2).practice[4] >= 20);
  assert.equal(profile(s, s.legions[0]).exercise, undefined);
  assert.ok(profile(s, s.legions[0]).xp > 1000);
  reload(s);
});
test("低于首级也获得杀伤和战力提升，操练不能越过 45 点", () => {
  const s = army(),
    a = s.legions[0],
    r = profile(s, a);
  r.xp = 4350;
  assert.equal(exercise(s, 1), "");
  days(s, 10);
  assert.equal(r.xp, 4500);
  assert.ok(exercise(s, 1));
  function damage(xp: number) {
    const g = army();
    g.legions[0].banner.roll!.xp = xp;
    assert.equal(challenge(g, 1, 1, 0), "");
    for (let i = 0; i < 8 && !g.battle; i++) days(g, 1);
    const b = g.battle!,
      p = forceRatings(g, b).power;
    assert.equal(experience(g, b), attackBonus(xp));
    tick(g);
    return [p, b.foes - sum(b.enemy)];
  }
  const raw = damage(0),
    trained = damage(400);
  assert.equal(rank(400), rank(0));
  assert.ok(trained[0] > raw[0] && trained[1] > raw[1]);
});
test("决战令全体领军将领获得历练，士兵经验与战报吻合，重复结算无效", () => {
  const s = victory(),
    b = s.battle!,
    r = profile(s, s.legions[0]);
  assert.ok(r.xp > 0 && r.xp < 1000);
  assert.equal(r.xp, r.history[0].gain);
  for (const i of [2, 3, 5]) assert.ok(file(s, i).xp > 0);
  assert.ok(b.notes.some((n) => n.includes("军团经验") && n.includes("历练")));
  const before = structuredClone(s);
  tick(s);
  assert.deepEqual(s, before);
});
test("战时分批改编主力、遣散守军，按人数加权，不能重复收编", () => {
  const s = victory();
  closeBattle(s);
  refuse(s, 1);
  const a = s.legions[0],
    old = profile(s, a).xp,
    n = totalArmy(s),
    w = s.conflicts[0],
    before = remaining(w);
  const size = forceRatings(s, a).size;
  assert.deepEqual(batches(w), [{ source: "主力", xp: 2500, count: before }]);
  registerCaptives(s, w, 350, "守军");
  assert.equal(batches(w).length, 2);
  assert.ok(screen(s, 0, "主力", 2500, 1000, { kind: "军团", id: 99 }));
  assert.equal(totalArmy(s), n);
  assert.equal(screen(s, 0, "主力", 2500, 1000, { kind: "军团", id: 1 }), "");
  assert.equal(
    profile(s, a).xp,
    Math.floor((size * old + 2500 * 1000) / (size + 1000)),
  );
  assert.equal(totalArmy(s), n + 1000);
  assert.equal(w.enlisted, 1000);
  assert.equal(screen(s, 0, "守军", 500, 350, { kind: "遣散" }), "");
  assert.equal(w.freed, 350);
  assert.equal(remaining(w), before - 1000);
  assert.equal(batches(w).length, 1);
  assert.ok(screen(s, 0, "守军", 500, 1, { kind: "遣散" }));
  assert.equal(
    screen(s, 0, "主力", 2500, before - 1000, { kind: "军区", id: 0 }),
    "",
  );
  assert.equal(totalArmy(s), n + before);
  assert.equal(remaining(w), 0);
  reload(s);
});
test("旧档按未处置人数保留降卒，旧军团不重置，坏进度与虚报战俘被拒绝", () => {
  const s = decode(
    readFileSync(
      new URL("./fixtures/v13-treaty.json", import.meta.url),
      "utf8",
    ),
  );
  const w = s.conflicts.find((w) => remaining(w) > 0)!;
  assert.deepEqual(batches(w), [
    { source: "旧档未详", count: remaining(w), xp: 0 },
  ]);
  const left = remaining(w);
  assert.equal(
    screen(s, s.conflicts.indexOf(w), "旧档未详", 0, 1, { kind: "遣散" }),
    "",
  );
  assert.equal(remaining(w), left - 1);
  reload(s);
  const g = victory();
  g.conflicts[0].batches![0].count++;
  assert.throws(() => decode(JSON.stringify(g)), SaveError);
  const h = army();
  exercise(h, 1);
  seminar(h, 2, 0);
  const course = file(h, 2).course!;
  course.left = -1;
  assert.equal(valid(h), false);
  course.left = 10;
  h.legions[0].banner.roll!.exercise!.size = -1;
  assert.equal(valid(h), false);
});
test("钱粮不足或课程无效不扣费", () => {
  const s = army();
  s.grain = 0;
  const old = structuredClone(s);
  assert.ok(exercise(s, 1));
  assert.ok(seminar(s, 2, 9));
  assert.deepEqual(s, old);
  s.money = 0;
  assert.ok(seminar(s, 2, 0));
  assert.equal(file(s, 2).course, undefined);
});
test("操练中途收编老兵，按原参训人数核发经验，军团总战力包含城防军", () => {
  const s = army(),
    a = s.legions[0],
    w = s.conflicts[0];
  const old = forceRatings(s, a);
  assert.equal(exercise(s, 1), "");
  days(s, 4);
  registerCaptives(s, w, 8000, "主力", 0);
  assert.equal(screen(s, 0, "主力", 2500, 8000, { kind: "军团", id: 1 }), "");
  assert.equal(profile(s, a).xp, 625);
  assert.ok(forceRatings(s, a).power > old.power);
  days(s, 6);
  assert.equal(profile(s, a).xp, 925);
  assert.equal(profile(s, a).veterans, 2500);
  reload(s);
});
test("将领受伤休养，伤愈后进修。各专长和总历练不超上限", () => {
  const s = army();
  assert.equal(seminar(s, 2, 4), "");
  const p = file(s, 2);
  p.injury = s.day + 3;
  p.practice[4] = 95;
  p.xp = 495;
  days(s, 2);
  assert.equal(p.course!.left, 10);
  days(s, 1);
  assert.equal(p.course!.left, 9);
  days(s, 9);
  assert.equal(p.xp, 500);
  assert.equal(p.practice[4], 100);
  assert.ok(seminar(s, 2, 4));
  reload(s);
});
