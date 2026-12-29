import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decree, governance } from "./civil.ts";
import { orderScore } from "./statecraft.ts";
import {
  founding,
  initCentury,
  valid,
  advance,
  declareWar,
  totalArmy,
  recruit,
  sum,
  selection,
  links,
} from "./game.ts";
import { decode } from "./migration.ts";
import { bases } from "./regions.ts";
import {
  setOrder,
  agent,
  networkDay,
  levelAt,
  patrol,
} from "./border-watch.ts";
import { recordBorders } from "./century.ts";
import { report, garrisonText, mapDeployments } from "./recon.ts";
import { dispatch, processIntel } from "./intelligence.ts";
import { retire } from "./retirement.ts";
import { forecast, collectTax } from "./finance.ts";
import {
  cycle,
  reviewGoals,
  grandGoal,
  geopolitical,
  census,
  construct,
  roadDelay,
  bonusAt,
  taxModifier,
} from "./realm-cycle.ts";
import {
  school,
  recallScholar,
  household,
  reform,
  decision,
} from "./realm-life.ts";
const game = () => founding(1, 959);
const fixture = (path: string) =>
  decode(
    readFileSync(
      new URL("./fixtures/" + path + ".json", import.meta.url),
      "utf8",
    ),
  );
test("旧档自愿启用新政，已有州城军队保留，新局与新版样档一致", () => {
  const s = fixture("v71-scenario");
  assert.equal(s.century, undefined);
  const before = structuredClone(s);
  assert.equal(initCentury(s), "");
  assert.ok(initCentury(s));
  const { century, ...rest } = s;
  assert.ok(century);
  assert.deepEqual(rest, before);
  assert.deepEqual(fixture("v72-century"), game());
  assert.deepEqual(decode(JSON.stringify(s)), s);
});
test("拒绝失配的军区、密探经费、历史与户籍，疆域回放保留初图及最近五十九次易主", () => {
  const s = game(),
    x = s.century!;
  for (let i = 0; i < 80; i++) {
    s.cities[319].owner = i % 2 ? 2 : 1;
    recordBorders(s);
    recordBorders(s);
  }
  assert.equal(x.history.length, 60);
  assert.equal(x.history[0].owners[319], 2);
  assert.ok(valid(s));
  x.agents.push(319);
  assert.equal(valid(s), false);
  x.agents = [];
  x.history[1].owners.pop();
  assert.equal(valid(s), false);
  x.history.splice(1, 1);
  x.drafts[0] = -1;
  assert.equal(valid(s), false);
  x.drafts[0] = 0;
  x.orders.push({
    hub: 9999,
    enemy: -1,
    priority: -1,
    level: 1,
    keep: 2000,
    cap: 5000,
    tactic: 1,
    aid: true,
    cross: false,
  });
  assert.equal(valid(s), false);
});
function alarm(tactic: number, days: number, keep = 2000) {
  const s = game();
  for (const hub of bases(s))
    assert.equal(
      setOrder(s, {
        hub,
        enemy: -1,
        priority: -1,
        level: 2,
        tactic,
        keep,
        cap: 5000,
        aid: true,
        cross: false,
      }),
      "",
    );
  for (let i = 0; i < days; i++) advance(s, 1, () => 0.999);
  assert.ok(valid(s));
  return s;
}
test("两路敌军同日来袭，各区提前截击，保留亲军禁军，留守线过高则不调兵", () => {
  const s = alarm(2, 33);
  assert.equal(s.rescues.length, 2);
  for (const r of s.rescues) {
    assert.equal(levelAt(s, r.target), 3);
    assert.ok(r.sortie);
    assert.equal(r.units![0].count, 5000);
    assert.ok(r.units![0].source >= 0);
  }
  patrol(s);
  assert.equal(s.rescues.length, 2);
  assert.equal(alarm(2, 33, 300000).rescues.length, 0);
  assert.equal(alarm(1, 33).rescues.length, 0);
});
test("同日两城告急均可驰援或固守，三日再报交玩家亲裁", () => {
  const g = alarm(1, 43);
  assert.equal(g.rescues.length, 2);
  assert.equal(g.event, "");
  const s = alarm(0, 43);
  assert.equal(s.invasions.length, 2);
  assert.ok(s.invasions.every((r) => r.siege?.review === s.day + 3));
  assert.equal(s.event, "");
  for (let i = 0; i < 3; i++) advance(s, 1, () => 0.999);
  assert.equal(s.event, "边关急报");
});
function spy() {
  const s = game();
  assert.ok(agent(s, 319));
  assert.equal(
    dispatch(s, { kind: "刺探军情", enemy: 2, target: "临潢府" }, () => 0),
    "",
  );
  s.day = s.intel.orders[0].due;
  processIntel(s);
  assert.ok(report(s, 319).exact);
  return s;
}
test("旧密报以当时兵力估算，敌军暗中增兵不改变部署图，半年后待探", () => {
  const s = spy();
  s.day++;
  const before = garrisonText(s, 319);
  assert.match(before, /–/);
  s.cities[319].guards += 38000;
  assert.equal(garrisonText(s, 319), before);
  const d = mapDeployments(s).find(
    (r) => r.target === 319 && r.kind === "驻军",
  )!;
  assert.equal(d.count, 0);
  assert.equal(d.estimate, before);
  s.day += 180;
  networkDay(s);
  assert.equal(garrisonText(s, 319), "待探");
});
test("常驻探子每五日复核，按月付银且缺银自动撤回", () => {
  const s = spy(),
    m = s.money;
  assert.equal(agent(s, 319), "");
  s.day += 4;
  networkDay(s);
  assert.ok(!report(s, 319).exact);
  s.day++;
  networkDay(s);
  assert.ok(report(s, 319).exact);
  assert.equal(s.money, m - 120);
  s.day += 25;
  processIntel(s);
  networkDay(s);
  assert.equal(s.money, m - 240);
  assert.ok(valid(s));
  s.money = 119;
  s.day += 30;
  networkDay(s);
  assert.equal(s.century!.agents.length, 0);
  assert.equal(s.money, 119);
});
test("征募和退伍的军民人数守恒，三年方略约束新募，到期解除", () => {
  const s = game(),
    x = s.century!,
    pop = () => sum(s.cities.map((c) => c.pop)),
    start = pop();
  x.directive = {
    enemy: 1,
    guard: 2,
    cap: 281000,
    floor: 1000,
    attack: false,
    until: s.day + 1080,
    last: s.day,
  };
  assert.equal(selection(s, 2).eligible, 1000);
  assert.ok(recruit(s, { tier: 2, area: 0, count: 1001 }));
  assert.equal(recruit(s, { tier: 2, area: 0, count: 1000 }), "");
  assert.equal(pop(), start - 1000);
  assert.equal(sum(x.drafts), 1000);
  assert.ok(census(s, 0).draft > 0);
  assert.equal(
    retire(s, { tier: 2, site: "c0", count: 1000, pause: false }),
    "",
  );
  assert.equal(totalArmy(s), 280000);
  assert.equal(pop(), start);
  s.day += 1080;
  cycle(s);
  assert.equal(x.directive, null);
  assert.ok(selection(s, 2).eligible > 1000);
});
test("过度征发压低税基，月结与税收预览一致", () => {
  const s = game(),
    c = s.cities[0],
    a = forecast(s, c);
  s.century!.drafts[0] = 30000;
  const b = forecast(s, c);
  assert.ok(a.due > b.due);
  assert.equal(census(s, 0).levy, 0);
  s.day += 30;
  collectTax(s);
  assert.equal(c.lastTax, b.due);
  assert.ok(s.taxGain >= 0);
});
test("列国依据相邻目标决定攻守，天下威胁上升后弱国制衡", () => {
  const s = game();
  assert.equal(s.century!.goals.length, 17);
  assert.equal(grandGoal(s, 2)?.target, s.side);
  assert.ok(geopolitical(s, 2, 7) > geopolitical(s, 2, 1));
  s.day += 180;
  s.league.threat = 80;
  reviewGoals(s);
  assert.equal(grandGoal(s, 1)?.way, 3);
});
test("驿道通行与边墙守备加成在竣工后生效，不允许内地滥建", () => {
  const s = game(),
    i = s.cities.findIndex(
      (c, i) =>
        c.owner === s.side &&
        links[i].some((j) => s.cities[j].owner !== s.side),
    );
  const n = roadDelay(s, 0, i);
  assert.equal(construct(s, 0, 0), "");
  assert.ok(construct(s, 0, 3));
  assert.equal(construct(s, i, 3), "");
  assert.ok(construct(s, i, 3));
  assert.equal(roadDelay(s, 0, i), n);
  s.day += 15;
  assert.equal(roadDelay(s, 0, i), n - 1);
  assert.equal(bonusAt(s, i, true), 0);
  s.day += 15;
  assert.equal(bonusAt(s, i, true), 12);
  assert.equal(bonusAt(s, i, false), 0);
});
test("新秀授课、任职及卸任实际改变守备与税基，未成年不能任官", () => {
  const s = game(),
    m = taxModifier(s, 0);
  assert.ok(school(s, 0, 0));
  assert.ok(school(s, 2, 0));
  for (const j of [0, 1]) {
    assert.equal(school(s, j), "");
    assert.ok(school(s, j));
    assert.equal(school(s, j, 0), "");
  }
  assert.ok(bonusAt(s, 0, true) > 0);
  assert.ok(taxModifier(s, 0) > m);
  assert.ok(valid(s));
  assert.equal(recallScholar(s, 1), "");
  assert.equal(taxModifier(s, 0), m);
});
test("联姻抬高家势，每家每季只能议一次，清丈降低家势与恩望", () => {
  const s = game(),
    h = s.century!.houses[0];
  assert.equal(household(s, 0, 0), "");
  assert.equal(h.power, 55);
  assert.ok(h.married);
  assert.ok(household(s, 0, 2));
  s.day += 90;
  assert.ok(household(s, 0, 0));
  assert.equal(household(s, 0, 2), "");
  assert.equal(h.power, 41);
  assert.ok(valid(s));
});
test("非月初启动的新法九十日准时结算，朝野支持不足则失败，可重试", () => {
  for (const fails of [false, true]) {
    const s = game(),
      x = s.century!;
    s.day += 2;
    assert.equal(reform(s, 0), "");
    assert.ok(reform(s, 1));
    if (fails) x.fatigue = 80;
    s.day += 89;
    cycle(s);
    assert.ok(x.project);
    s.day++;
    cycle(s);
    assert.equal(x.policy[0], fails ? 2 : 1);
    assert.equal(!reform(s, 0), fails);
  }
});
test("兼并告急可下诏干预，饥荒不救导致流亡，危机不直接判负", () => {
  const s = game(),
    x = s.century!;
  s.day += 360;
  x.land = 75;
  cycle(s);
  assert.equal(x.crisis?.kind, 0);
  assert.equal(decision(s, false), "");
  assert.ok(x.land < 60);
  x.crisis = { kind: 3, city: 0, due: s.day + 60 };
  const n = s.cities[0].refugees;
  s.day += 60;
  cycle(s);
  assert.ok(s.cities[0].refugees > n);
  assert.ok(!x.crisis && !s.ending);
});
test("长期推演保留代际名册、危机和可继续读写的档案", () => {
  const s = game();
  s.extended = true;
  s.money = 3e6;
  s.grain = 5e6;
  s.nextRaid = 90000;
  for (let i = 0; i < 1080; i++) advance(s, 1, () => 0.999);
  assert.equal(s.day, 1260);
  assert.ok(s.century!.people.length >= 11);
  assert.deepEqual(decode(JSON.stringify(s)), s);
});
test("未经宣战、跨境授权或留银不足时不擅自进兵，奉诏后只出一军", () => {
  const s = game(),
    x = s.century!;
  for (const hub of bases(s))
    setOrder(s, {
      hub,
      enemy: 1,
      priority: -1,
      level: 2,
      tactic: 2,
      keep: 1000,
      cap: 5000,
      aid: true,
      cross: true,
    });
  const d = (x.directive = {
    enemy: 1,
    guard: 2,
    cap: 280000,
    floor: 10000,
    attack: true as boolean,
    until: s.day + 1080,
    last: s.day,
  });
  for (let j = 0; j < 30; j++) advance(s, 1, () => 0.999);
  assert.equal(s.wars[1], false);
  assert.equal(s.fronts.length, 0);
  assert.equal(declareWar(s, 1), "");
  d.attack = false;
  patrol(s);
  assert.equal(s.fronts.length, 0);
  d.attack = true;
  d.floor = s.money + 1;
  patrol(s);
  assert.equal(s.fronts.length, 0);
  d.floor = 10000;
  patrol(s);
  patrol(s);
  assert.equal(s.fronts.length, 1);
  assert.equal(totalArmy(s), 280000);
  assert.ok(valid(s));
});
test("统一后盛世考课同时考察兼并、冗官与民力", () => {
  const s = game();
  for (const c of s.cities) {
    c.owner = s.side;
    c.love = 75;
  }
  assert.equal(orderScore(s).ok, true);
  for (const k of ["land", "palace", "fatigue"] as const) {
    s.century![k] = 70;
    assert.equal(orderScore(s).ok, false);
    s.century![k] = 69;
    assert.equal(orderScore(s).ok, true);
  }
});
test("开仓招徕按实际入境人数扣粮，人口由邻邦划入，停招或缺粮则不迁入", () => {
  const play = (policy: number, grain: number) => {
    const s = game();
    s.grain = grain;
    s.century!.migration = policy;
    for (const c of s.cities) {
      c.love = c.wealth = c.owner === s.side ? 95 : 30;
    }
    s.day += 30;
    cycle(s);
    const population = (own: boolean) =>
      sum(
        s.cities.filter((c) => (c.owner === s.side) === own).map((c) => c.pop),
      );
    return {
      grain: s.grain,
      arrivals: s.century!.arrivals,
      mine: population(true),
      theirs: population(false),
    };
  };
  const a = play(0, 100000),
    b = play(2, 100000);
  assert.equal(a.arrivals, 0);
  assert.equal(play(2, 0).arrivals, 0);
  assert.ok(b.arrivals > 0);
  assert.equal(b.mine - a.mine, b.arrivals);
  assert.equal(a.theirs - b.theirs, b.arrivals);
  assert.equal(a.grain - b.grain, b.arrivals);
});
test("文官在任编录，致仕后让出职位，次月新官按到任年代入册", () => {
  const s = game();
  assert.equal(
    decree(s, { auto: true, policy: "因地制宜", budget: 1200, term: 0 }, true),
    "",
  );
  for (let i = 0; i < 30; i++) advance(s, 1, () => 0.999);
  const x = s.century!,
    e = x.elders.find((e) =>
      s.civil.posts.some((p) => p.name === e.name && p.seat === "开封"),
    )!;
  assert.ok(e);
  e.born = s.day - 70 * 360;
  s.day += 30;
  cycle(s);
  assert.ok(e.retired);
  assert.ok(!s.civil.posts.some((p) => p.name === e.name));
  governance(s);
  const next = s.civil.posts.find((p) => p.seat === "开封")!;
  assert.notEqual(e.name, next.name);
  s.day += 30;
  cycle(s);
  const clerk = x.elders.find((r) => r.name === next.name)!;
  assert.ok(clerk && s.day - clerk.born <= 53 * 360);
});
