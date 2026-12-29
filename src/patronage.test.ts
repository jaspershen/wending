import { withFrontier } from "./legacy-roster.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  type Game,
  newCampaign,
  valid,
  advance,
  declareWar,
  check,
  totalArmy,
} from "./game.ts";
import { sendEnvoy, bond, proposal } from "./embassy.ts";
import { decode } from "./migration.ts";
import { relation } from "./world.ts";
import { treaties, patron, warning, tributeTurn } from "./patronage.ts";
import { courtSeat } from "./war.ts";

function reload(s: Game) {
  assert.ok(valid(s), "day " + s.day);
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
function pass(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    let day = s.day;
    advance(s, 1, () => 0.999);
    assert.equal(s.day, day + 1);
    assert.ok(valid(s), "day " + s.day);
  }
}
function scene(seed = 959) {
  const s = newCampaign(1, seed);
  s.nextRaid = 90000;
  s.extended = true;
  s.money = 50000;
  s.grain = 500000;
  pass(s, 30);
  return s;
}
const letter = { kind: "策反附庸", realm: 6, other: 4, gift: false } as const;
const recruit = { kind: "招为附庸", realm: 6, other: -1, gift: true } as const;
test("V0.52 升级不追溯列国关系，首次议约后重读不改变局势", () => {
  const old = JSON.parse(
    readFileSync(
      new URL("./fixtures/v53-vassals.json", import.meta.url),
      "utf8",
    ),
  );
  const s = decode(JSON.stringify(old));
  const { survey, rivals, arsenal, league, ...prior } = s;
  assert.deepEqual({ ...prior, version: 53 }, withFrontier(old));
  s.nextRaid = 90000;
  pass(s, 30);
  assert.equal(patron(s, 6)?.a, 4);
  assert.equal(treaties(s).length, 1);
  assert.equal(patron(s, 6)?.paid, 0);
  const copy = reload(s);
  pass(s, 30);
  pass(copy, 30);
  assert.deepEqual(s, copy);
});
test("进贡修城、实兵出援、伤亡入册，同月不重复结算", () => {
  // With Hetao on the map, this seed gives Jingnan a defensive battle on day 240.
  const s = scene(12),
    p = patron(s, 6)!;
  const seat = s.cities[courtSeat(s, 4)];
  seat.wall = 40;
  const men = () =>
    s.cities.reduce((n, c) => n + (c.owner === 4 ? c.guards : 0), 0);
  // Three ten-day levies are credited before this battle.
  const before =
      men() +
      s.cities
        .filter((c) => c.owner === 4)
        .reduce((n, c) => n + Math.max(0, Math.min(195, 9500 - c.guards)), 0),
    army = totalArmy(s);
  pass(s, 30);
  assert.equal(seat.wall, 41);
  assert.equal(p.paid, 120);
  assert.ok(p.aid > p.losses && p.losses > 0);
  assert.equal(before - men(), p.losses);
  assert.equal(totalArmy(s), army);
  assert.equal(s.embassy.received, 0);
  const copy = reload(s);
  tributeTurn(s);
  assert.deepEqual(s, copy);
});
test("主动攻藩会引发护藩战争，受和约约束或被动应战时不连锁宣战", () => {
  for (const mode of ["主动", "有约", "被动"]) {
    const s = scene();
    if (mode === "有约") s.truce[4] = s.day + 60;
    assert.match(warning(s, 6), mode === "有约" ? /和约/ : /宣战/);
    assert.equal(declareWar(s, 6, mode !== "被动"), "");
    assert.equal(s.wars[4], mode === "主动");
    assert.ok(s.wars[6]);
    reload(s);
    assert.ok(declareWar(s, 6));
  }
});
test("策反受归心影响，成功后解除旧约再招抚，失败只扣一次声望", () => {
  const s = scene(),
    p = patron(s, 6)!;
  assert.ok(proposal(s, recruit).error);
  const chance = proposal(s, letter).chance;
  p.trust = 96;
  assert.ok(proposal(s, letter).chance < chance);
  const copy = structuredClone(s),
    glory = copy.glory;
  assert.equal(
    sendEnvoy(copy, letter, () => 0.999),
    "",
  );
  pass(copy, 12);
  assert.equal(copy.glory, glory - 3);
  assert.ok(patron(copy, 6));
  assert.equal(
    sendEnvoy(s, letter, () => 0),
    "",
  );
  const enroute = reload(s);
  pass(enroute, 12);
  assert.equal(patron(enroute, 6), undefined);
  assert.equal(relation(enroute, 4, 6)?.kind, "停战");
  assert.equal(
    sendEnvoy(enroute, recruit, () => 0),
    "",
  );
  pass(enroute, 12);
  assert.equal(bond(enroute, 6)?.kind, "附庸");
  reload(enroute);
});
test("宗主归宋释放其附庸，宗主覆亡撤销旧约", () => {
  const s = scene(),
    copy = structuredClone(s);
  assert.equal(
    sendEnvoy(s, { ...recruit, realm: 4 }, () => 0),
    "",
  );
  pass(s, 15);
  assert.equal(bond(s, 4)?.kind, "附庸");
  assert.ok(!patron(s, 6));
  reload(s);
  for (const c of copy.cities) if (c.owner === 4) c.owner = 9;
  check(copy);
  assert.ok(!patron(copy, 6));
  reload(copy);
});
test("宗主失势，属国停止纳贡并脱藩", () => {
  const s = scene();
  const p = patron(s, 6)!;
  p.trust = 29;
  s.truce[4] = s.day + 80;
  assert.equal(declareWar(s, 6), "");
  pass(s, 30);
  assert.equal(p.paid, 0);
  assert.equal(relation(s, 4, 6)?.kind, "停战");
  assert.ok(s.world.news.some((n) => n.kind === "脱藩"));
  reload(s);
});
test("国势和睦年满纳土，原军原地留编，战事或我方条约阻止移交", () => {
  const s = scene();
  const p = patron(s, 6)!;
  s.world.relations = [p];
  // Keep other courts out of the test by arranging a quiet border.
  for (let month = 0; month < 11; month++) {
    pass(s, 30);
    s.world.relations = [p];
    reload(s);
  }
  assert.equal(s.day + 30, p.until);
  const towns = s.cities.filter((c) => c.owner === 6);
  const guards = towns.map(
    (c) => c.guards + Math.max(0, Math.min(195, 9500 - c.guards)),
  );
  const arm = totalArmy(s);
  const blocked = structuredClone(s);
  blocked.truce[6] = s.day + 40;
  const fighting = structuredClone(s);
  declareWar(fighting, 6);
  for (const g of [blocked, fighting]) {
    pass(g, 30);
    assert.ok(patron(g, 6)!.until > g.day);
    assert.ok(g.cities.some((c) => c.owner === 6));
    reload(g);
  }
  pass(s, 30);
  assert.ok(towns.length > 0 && towns.every((c) => c.owner === 4));
  assert.deepEqual(
    towns.map((c) => c.guards),
    guards,
  );
  assert.equal(totalArmy(s), arm);
  assert.ok(!patron(s, 6));
  assert.equal(
    s.world.news.filter((r) => r.kind === "纳土" && r.b === 6).length,
    1,
  );
  reload(s);
});
test("拒绝宗藩循环、重叠、伪造贡额和虚报援军损失", () => {
  for (const changes of [
    { trust: 101 },
    { paid: 500 },
    { losses: 1 },
    { last: 180 },
    { until: 800 },
    { trust: NaN },
  ]) {
    const s = scene();
    Object.assign(patron(s, 6)!, changes);
    assert.equal(valid(s), false);
  }
  for (const [a, b] of [
    [6, 1],
    [1, 6],
    [1, 4],
  ]) {
    const s = scene();
    s.world.relations.push({ ...patron(s, 6)!, a, b });
    assert.equal(valid(s), false);
  }
});

test("策反形成的停战在月中精确到期，随后存档仍能读取", () => {
  const s = scene();
  // Isolate the diplomatic term from third-party attacks.
  s.world.relations = treaties(s);
  assert.equal(
    sendEnvoy(s, letter, () => 0),
    "",
  );
  pass(s, 12);
  const pact = relation(s, 4, 6);
  assert.ok(pact?.kind === "停战" && pact.until % 30);
  while (s.day < pact.until - 1) {
    s.world.relations = [pact];
    pass(s, 1);
  }
  assert.equal(relation(s, 4, 6), pact);
  pass(s, 1);
  assert.equal(relation(s, 4, 6), undefined);
  reload(s);
});

test("V0.52 月中到期的他国停战不影响升级，未到期条约仍有效", () => {
  const old = JSON.parse(
    readFileSync(
      new URL("./fixtures/v53-vassals.json", import.meta.url),
      "utf8",
    ),
  );
  old.world.relations = [
    { a: 1, b: 2, kind: "停战", since: 89, until: 179 },
    { a: 3, b: 5, kind: "停战", since: 95, until: 185 },
  ];
  const s = decode(JSON.stringify(old));
  assert.equal(relation(s, 1, 2), undefined);
  assert.equal(relation(s, 3, 5)?.kind, "停战");
  pass(s, 5);
  assert.equal(relation(s, 3, 5), undefined);
  reload(s);
});
