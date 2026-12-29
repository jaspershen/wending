import test from "node:test";
import assert from "node:assert/strict";
import {
  newCampaign,
  zhouCampaign,
  assemble,
  start,
  sum,
  tick,
  advance,
  capital,
  valid,
  PERSONAL,
  CENTRAL,
  JOINT,
  reorganize,
  pendingCount,
} from "./game.ts";
import {
  general,
  readiness,
  forceRatings,
  enemyRatings,
  invasionEstimate,
} from "./ratings.ts";
import { decode } from "./migration.ts";
import { age } from "./dynasty.ts";
const staff = { leader: 2, deputies: [], generals: [] };
test("剧本年龄影响攻守，皇帝亲征按在位者年龄，名册评分不写档", () => {
  const s = newCampaign(1, 959),
    first = general(s, 2),
    young = general(s, 3);
  const original = structuredClone(s);
  s.officers.forEach((_, i) => {
    const g = general(s, i);
    for (const n of [g.attack, g.defense, g.inspiration, g.loyal])
      assert.ok(Number.isInteger(n) && n >= 0 && n <= 100);
  });
  assert.deepEqual(s, original);
  s.day += 13 * 360;
  assert.ok(general(s, 2).defense > first.defense);
  assert.ok(general(s, 3).attack > young.attack);
  s.day += 30 * 360;
  assert.ok(
    general(s, 2).attack < first.attack &&
      general(s, 2).defense < first.defense,
  );
  s.house.birth = s.day - 21 * 360;
  assert.equal(general(s, 0).age, age(s));
  assert.equal(general(s, 0).age, 21);
});
test("相同兵力，军种和主副将影响成军士气与攻防，军心和忠诚下降削弱军团", () => {
  const s = newCampaign(1, 959);
  const [a, b, c] = [0, 1, 2].map((i) =>
    readiness(
      s,
      staff,
      [0, 1, 2].map((j) => (j === i ? 5000 : 0)),
    ),
  );
  assert.ok(a.power > b.power && b.power > c.power);
  assert.ok(a.current > b.current && b.current > c.current);
  const aided = readiness(
    s,
    { ...staff, deputies: [3], generals: [4] },
    [0, 5000, 0],
  );
  assert.ok(
    aided.power > b.power &&
      aided.cmd.defense > b.cmd.defense &&
      aided.spirit > b.spirit,
  );
  s.officers[2].loyal = 20;
  const low = readiness(s, staff, [0, 5000, 0]);
  assert.ok(low.current < b.current && low.power < b.power);
  s.trust -= 20;
  assert.ok(readiness(s, staff, [0, 5000, 0]).current < low.current);
});
test("编军预估与编成相同，整编保留士气并按新将领计算，经验有效，读档结果一致", () => {
  const s = newCampaign(1, 959);
  const roster = { leader: 2, deputies: [5, 4], generals: [3] };
  const forecast = readiness(s, roster, [2000, 3000, 0]);
  assert.equal(
    assemble(
      s,
      -1,
      capital(s),
      2,
      { ...roster, name: "铁骑军" },
      [
        { source: PERSONAL, count: 2000 },
        { source: CENTRAL, count: 3000 },
      ],
      true,
    ),
    "",
  );
  const a = s.legions[0];
  assert.deepEqual(forceRatings(s, a), forecast);
  a.morale = 48;
  const old = forceRatings(s, a);
  assert.ok(old.power < forecast.power);
  a.banner.roll!.xp = 4500;
  assert.ok(forceRatings(s, a).power > old.power);
  const next = { leader: 5, deputies: [2], generals: [3] };
  const preview = forceRatings(s, a, next);
  assert.equal(reorganize(s, a.banner.id, 5, next), "");
  assert.equal(a.morale, 48);
  assert.deepEqual(forceRatings(s, a), preview);
  assert.ok(valid(s));
  const g = decode(JSON.stringify(s));
  assert.deepEqual(forceRatings(g, g.legions[0]), preview);
  a.leader = -1;
  assert.equal(forceRatings(s, a).power, 0);
});
test("先到先战只计本阵，战损后兵力和战力随之下降", () => {
  const s = zhouCampaign(1, 959);
  assert.equal(
    start(
      s,
      4,
      1,
      [
        { source: 2, count: 4000 },
        { source: CENTRAL, count: 3000 },
      ],
      3,
      false,
      -1,
      JOINT,
      "先到先战",
    ),
    "",
  );
  const b = s.fronts[0];
  const first = forceRatings(s, b);
  assert.ok(pendingCount(b) > 0);
  assert.equal(first.size + pendingCount(b), 7000);
  assert.equal(first.current, first.spirit);
  tick(s, b);
  const left = forceRatings(s, b);
  assert.equal(left.size, sum(b.ours));
  assert.ok(left.power < first.power && left.current < first.current);
});
test("同场同兵同战术，主将战力提升多杀敌，防守提升少伤亡，敌将也受年龄影响", () => {
  const s = zhouCampaign(1, 959);
  assert.equal(start(s, 4, 1, [{ source: CENTRAL, count: 8000 }], 0), "");
  advance(s, 3);
  function one(style: number) {
    const t = structuredClone(s),
      b = t.battle!;
    t.officers[b.leader].style = style;
    const r = forceRatings(t, b);
    tick(t);
    return { r, alive: sum(b.ours), foes: sum(b.enemy) };
  }
  const fast = one(1),
    steady = one(2);
  assert.ok(fast.r.power > steady.r.power && fast.foes < steady.foes);
  assert.ok(
    steady.r.cmd.defense > fast.r.cmd.defense && steady.alive > fast.alive,
  );
  const b = s.battle!,
    enemy = enemyRatings(s, b);
  s.day += 50 * 360;
  assert.ok(enemyRatings(s, b).attack < enemy.attack);
});

test("来袭部队保留行军士气，减少兵员与士气削弱侦察战力估计", () => {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.grain = 100000;
  for (let i = 0; i < 33 && !s.event && !s.battle; i++)
    advance(s, 1, () => 0.95);
  const r = s.invasions[0],
    saved = decode(JSON.stringify(s));
  const estimate = invasionEstimate(s, r);
  assert.ok(estimate.power > 0);
  assert.equal(estimate.will, r.march!.will);
  assert.deepEqual(invasionEstimate(saved, saved.invasions[0]), estimate);
  r.march!.will -= 20;
  const n = invasionEstimate(s, r).power;
  assert.ok(n < estimate.power);
  for (const c of r.columns) c.count = Math.floor(c.count / 2);
  assert.ok(invasionEstimate(s, r).power < n);
});
