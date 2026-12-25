import assert from "node:assert/strict";
import test from "node:test";
import {
  fresh,
  advance,
  valid,
  start,
  tick,
  sum,
  choose,
  finish,
  closeBattle,
  govern,
  buyGrain,
  council,
  army,
  reason,
  check,
  held,
  power,
} from "./game.ts";
test("初始化与内政消耗、粮草和新旬", () => {
  const s = fresh();
  assert.equal(s.cities.length, 284);
  assert.equal(s.officers.length, 42);
  assert.ok(valid(s));
  const before = s.cities[0].pop;
  for (const k of [0, 1, 3, 4]) assert.equal(govern(s, 0, k), "");
  assert.equal(before + 400, s.cities[0].pop);
  assert.equal(govern(s, 0, 1), "");
  assert.equal(s.points, 95);
  advance(s, 30);
  assert.equal(s.day, 10);
  assert.equal(s.event, "河朔流民");
  assert.equal(s.points, 100);
  choose(s, 0);
  s.grain = 0;
  const prev = army(s);
  advance(s, 1);
  assert.ok(army(s) < prev);
});
test("外交限制与失去连接", () => {
  let s = fresh();
  assert.equal(reason(s, 4), "");
  council(s, "和谈", 1);
  assert.equal(reason(s, 4), "停战期内");
  s.cities[8].owner = 3;
  assert.equal(reason(s, 11), "需先占领相邻城池");
});
test("委任与相同指令的亲指逐刻一致，刷新可恢复，结算只计一次", () => {
  let s = fresh();
  start(s, 4, 0, 8000, 2);
  advance(s, 10);
  const m = structuredClone(s);
  m.battle!.mode = 0;
  let field = false;
  for (let n = 0; n < 115 && !s.battle!.outcome; n++) {
    const b = m.battle!;
    b.order = b.phase && b.wall > 0 ? [4, 5, 4] : [3, 1, 3];
    tick(s);
    tick(m);
    assert.deepEqual(s.battle!.ours, b.ours);
    assert.deepEqual(s.battle!.enemy, b.enemy);
    field ||= !!b.phase;
    s = JSON.parse(JSON.stringify(s));
    assert.ok(valid(s));
  }
  assert.ok(field);
  assert.equal(s.battle!.outcome, "大捷");
  assert.equal(s.cities[4].owner, 0);
  assert.equal(army(s), 24200 + sum(s.battle!.ours));
  finish(s, "大捷");
  assert.equal(s.wins, 1);
  closeBattle(s);
  assert.equal(s.battle, null);
});
test("以少击多败退、猜忌和失城结局", () => {
  let s = fresh();
  start(s, 5, 0, 1300, 2);
  advance(s, 10);
  for (let i = 0; i < 111; i++) tick(s);
  assert.equal(s.battle!.outcome, "败退");
  assert.equal(s.cities[5].owner, 2);
  s.fear = 100;
  check(s);
  assert.equal(s.ending, "奉诏解甲");
  s = fresh();
  s.cities.forEach((c) => (c.owner = 1));
  check(s);
  assert.equal(s.ending, "山河破碎");
});
test("开局至陈桥三条道路，三线均可扩张获胜", () => {
  const s = fresh();
  const seen = [];
  for (let i = 0; i < 30 && s.day < 180; i++) {
    if (s.grain < 14000) assert.equal(buyGrain(s, 1500), "");
    advance(s, 30);
    if (!s.event) continue;
    seen.push(s.event);
    if (s.event === "陈桥驿变") break;
    choose(s, s.event === "边关急报" ? 1 : 0);
  }
  assert.equal(s.day, 180);
  assert.equal(s.event, "陈桥驿变");
  assert.equal(seen.filter((x) => x === "边关急报").length, 3);
  assert.ok(power(s) >= 68);
  for (let k = 0; k < 3; k++) {
    const g = structuredClone(s);
    choose(g, k);
    assert.equal(g.side, [0, 7, 8][k]);
    assert.equal(held(g).length, k === 2 ? 3 : 118);
    assert.equal(g.ending, "");
    for (let j = 0; j < 80 && !g.ending; j++) {
      if (g.event) {
        assert.equal(choose(g, 1), "");
        continue;
      }
      // Budget for border raids and daily pay instead of recruiting until broke.
      while (g.points && g.money > 3000) {
        let error;
        if (g.fear >= 63) error = council(g, "上表");
        else if (g.grain < 9000) error = buyGrain(g, 1200);
        else if (g.drill < 72) error = govern(g, 0, 4);
        else if (g.cities[0].pop > 5000 && army(g) < 18000)
          error = govern(g, 0, 3);
        else break;
        if (error) break;
      }
      if (army(g) < 11300 || g.grain < 3500) {
        advance(g, 10);
        continue;
      }
      const city = g.cities
        .map((c, i) => i)
        .filter((i) => !reason(g, i))
        .sort((a, b) => g.cities[a].guards - g.cities[b].guards)[0];
      assert.ok(city !== undefined);
      assert.equal(start(g, city, 0, army(g), 2), "");
      while (!g.battle && !g.ending) {
        if (g.event) assert.equal(choose(g, 1), "");
        advance(g, 30);
      }
      if (g.ending) break;
      for (let n = 0; n < 111 && !g.battle!.outcome; n++) tick(g);
      closeBattle(g);
      assert.ok(valid(g));
    }
    assert.equal(g.ending, ["周室中兴", "黄袍定鼎", "一方霸主"][k]);
  }
});
test("拒绝不完整存档", () => {
  assert.ok(!valid(null));
  assert.ok(!valid({ ...fresh(), cities: [] }));
  assert.ok(!valid({ ...fresh(), battle: {} }));
});

test("新州府均可治理，可经实际通路逐一攻取并完整读档", () => {
  const s = fresh();
  for (let i = 0; i < s.cities.length; i++) {
    if (s.cities[i].owner === 0) {
      s.points = 4;
      s.money = 2000;
      assert.equal(govern(s, i, 1), "");
      assert.equal(buyGrain(s, 600), "");
    }
  }
  while (held(s).length < s.cities.length) {
    const i = s.cities.findIndex((_, j) => !reason(s, j));
    assert.notEqual(i, -1);
    s.fear = 0;
    assert.equal(start(s, i, 0, 8000, 0), "");
    s.day = s.fronts[0].arrival - 1;
    s.nextRaid = s.day + 100;
    s.story = 3;
    s.path = "模拟";
    s.extended = true;
    advance(s, 1);
    assert.equal(s.battle?.target, i);
    finish(s, "大捷");
    assert.equal(s.cities[i].owner, 0);
    s.battle = null;
  }
  assert.equal(s.wins, 166);
  assert.ok(valid(JSON.parse(JSON.stringify(s))));
});
