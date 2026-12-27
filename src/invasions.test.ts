import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  available,
  check,
  choose,
  closeBattle,
  declareWar,
  finish,
  zhouCampaign,
  relieve,
  date,
  settleWar,
  sum,
  tick,
  totalArmy,
  valid,
  CENTRAL,
  royalPost,
  post,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { strengthOf, enemyField } from "./invasions.ts";
import { rivalFor } from "./command.ts";
import { deployments } from "./deployments.ts";
import { whitePeace, ongoing } from "./war.ts";
function reload(s: Game) {
  assert.ok(valid(s));
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
function prepare(level = 2) {
  const s = zhouCampaign(level, 959);
  s.story = 3;
  s.grain = 80000;
  advance(s, 32);
  return s;
}
function wave(level = 2) {
  const s = prepare(level);
  advance(s, 1);
  assert.equal(s.day, 33);
  return reload(s);
}
const stationed = (s: Game, id: number) =>
  sum(s.cities.map((c) => (c.owner === id ? c.guards : 0)));
test("标准两路、困难联军三路，兵源实扣，军令与地图匹配，将领不可重复", () => {
  for (const d of [0, 1, 2]) {
    const s = prepare(d),
      before = structuredClone(s);
    advance(s, 1);
    assert.equal(s.invasions.length, d + 1);
    const ids = new Set(s.invasions.map((r) => r.owner));
    assert.equal(ids.size, d === 2 ? 2 : 1);
    assert.equal(new Set(s.invasions.map((r) => r.target)).size, d + 1);
    const staff = s.invasions
      .flatMap((a) => [a.leader, a.deputy])
      .filter(Boolean);
    assert.equal(new Set(staff).size, staff.length);
    assert.ok(
      s.invasions.every(
        (a) => a.leader && a.columns.length >= (d === 0 ? 1 : 2),
      ),
    );
    const map = deployments(s).filter((row) => row.kind === "来袭");
    for (const owner of ids) {
      assert.ok(s.wars[owner]);
      assert.equal(
        stationed(before, owner),
        stationed(s, owner) + enemyField(s, owner),
      );
      assert.ok(!staff.includes(rivalFor(s, owner, 4)));
    }
    for (const a of s.invasions) {
      const row = map.find((d) => d.target === a.target)!;
      assert.equal(row.count, strengthOf(a));
      assert.equal(row.route?.arrival, 43);
      assert.equal(row.route?.origin, a.origin);
    }
    reload(s);
  }
});
test("交战国优先联手，议和时只撤回该国军团，停战期不出兵", () => {
  const s = prepare(1);
  declareWar(s, 1);
  declareWar(s, 3);
  advance(s, 1);
  assert.deepEqual(new Set(s.invasions.map((r) => r.owner)), new Set([1, 3]));
  const all = stationed(s, 1) + enemyField(s, 1);
  assert.equal(settleWar(s, 1, { ...whitePeace(), cash: -1800 }), "");
  assert.equal(stationed(s, 1), all);
  assert.deepEqual(
    s.invasions.map((r) => r.owner),
    [3],
  );
  reload(s);
  advance(s, 10);
  assert.equal(s.raidOwner, 3);
  const g = prepare(2);
  g.truce[3] = 90;
  advance(g, 1);
  assert.ok(!g.invasions.some((a) => a.owner === 3));
  reload(g);
});
test("截断出发地迫使单路撤军，灭国时在外军团列入俘册", () => {
  const s = wave(),
    first = s.invasions[0];
  const all = stationed(s, first.owner) + enemyField(s, first.owner);
  const base = s.cities[first.origin],
    captured = base.guards;
  base.guards = 0;
  base.owner = s.side;
  check(s);
  assert.equal(s.invasions.length, 2);
  assert.ok(!s.invasions.includes(first));
  assert.equal(
    stationed(s, first.owner) + enemyField(s, first.owner),
    all - captured,
  );
  const n = enemyField(s, first.owner);
  assert.ok(n > 0);
  for (const c of s.cities)
    if (c.owner === first.owner) {
      c.owner = s.side;
      c.guards = 0;
    }
  check(s);
  const w = s.conflicts.find((w) => w.enemy === first.owner)!;
  assert.equal(w.prisoners, n);
  assert.equal(w.result, "攻灭");
  assert.equal(s.invasions.length, 1);
  reload(s);
});
test("同日分别布防，锁定兵将，三战之间不推进日期，存读档不重扣兵", () => {
  const s = wave();
  s.difficulty = 0;
  // 洛阳、夏州、徐州三路援军各需七日抵达。
  s.cities[1].imperial = 15000;
  s.regular -= 15000;
  s.cities[69].royal = 16000;
  s.cities[8].royal = 14000;
  s.personal -= 30000;
  const troops = totalArmy(s);
  advance(s, 10);
  assert.equal(s.event, "边关急报");
  reload(s);
  const ids = s.invasions.map((a) => a.target);
  const staff = { deputies: [2], generals: [3] };
  assert.equal(
    relieve(s, 1, staff, 2, [{ source: post(1), count: 15000 }]),
    "",
  );
  assert.equal(totalArmy(s), troops);
  assert.equal(s.regular, 35000);
  assert.equal(s.battle, null);
  assert.equal(s.rescues.length, 1);
  for (const i of [1, 2, 3]) assert.ok(!available(s, i));
  assert.ok(
    relieve(s, 1, { deputies: [], generals: [] }, 0, [
      { source: CENTRAL, count: 1000 },
    ]),
  );
  assert.ok(
    relieve(s, 4, { deputies: [], generals: [] }, 0, [
      { source: CENTRAL, count: 36000 },
    ]),
  );
  assert.equal(
    relieve(s, 0, { deputies: [], generals: [] }, 0, [
      { source: royalPost(69), count: 16000 },
    ]),
    "",
  );
  const g = reload(s);
  assert.equal(
    relieve(g, 4, { deputies: [], generals: [] }, 0, [
      { source: royalPost(8), count: 14000 },
    ]),
    "",
  );
  assert.equal(g.rescues.length, 3);
  assert.equal(g.battle, null);
  advance(g, 7);
  assert.equal(g.invasions.length, 0);
  for (const id of ids) {
    const b = g.battle!;
    assert.equal(g.day, 50);
    assert.equal(b.target, id);
    assert.equal(b.difficulty, 2);
    assert.equal(b.foes, strengthOf(b.assault!));
    tick(g);
    reload(g);
    while (!b.outcome) tick(g);
    reload(g);
    closeBattle(g);
  }
  assert.ok(g.day > 50);
  assert.equal(g.defenses.length, 0);
  assert.ok(!g.battle);
  reload(g);
});
test("守城胜利时敌方俘虏、伤亡与退还各营的人数相符，弃城时进攻军团接管", () => {
  const s = wave(1);
  advance(s, 10);
  const [first, second] = s.invasions;
  const w = ongoing(s, first.owner)!;
  const army = stationed(s, first.owner) + enemyField(s, first.owner);
  assert.equal(choose(s, 0), "");
  assert.equal(choose(s, 2), "");
  assert.equal(s.cities[second.target].guards, strengthOf(second));
  advance(s, 6);
  assert.equal(s.battle!.target, first.target);
  tick(s);
  if (!s.battle!.outcome) finish(s, "大捷");
  assert.equal(stationed(s, first.owner) + w.theirs + w.prisoners, army);
  reload(s);
});
test("存档拒绝重复将领、重复目标、伪造兵数和错配在途军令", () => {
  const s = wave();
  for (const mutate of [
    (g: Game) => (g.invasions[1].leader = g.invasions[0].leader),
    (g: Game) => (g.invasions[1].target = g.invasions[0].target),
    (g: Game) => (g.invasions[0].columns[0].count = -1),
    (g: Game) => g.invasions[0].arrival++,
  ]) {
    const g = structuredClone(s);
    mutate(g);
    assert.ok(!valid(g));
    assert.throws(() => decode(JSON.stringify(g)));
  }
});
test("从959年推进至963年，时间不会触发失败，称帝后猜忌清零，失去领土仍会落败", () => {
  let s = zhouCampaign(1);
  s.money = 300000;
  s.grain = 2000000;
  for (let i = 0; i < 400 && s.day < 1350; i++) {
    if (s.event)
      assert.equal(
        choose(s, ["陈桥驿变", "边关急报"].includes(s.event) ? 1 : 0),
        "",
      );
    else advance(s, 10);
    assert.equal(s.ending, "");
    if (i % 20 === 0) s = reload(s);
  }
  assert.match(date(s.day), /^963年/);
  assert.equal(s.side, 7);
  s.fear = 100;
  check(s);
  assert.equal(s.ending, "");
  assert.equal(s.fear, 0);
  reload(s);
  const z = zhouCampaign();
  z.fear = 100;
  check(z);
  assert.equal(z.ending, "奉诏解甲");
  const t = zhouCampaign();
  for (const c of t.cities) c.owner = 1;
  check(t);
  assert.equal(t.ending, "山河破碎");
});
