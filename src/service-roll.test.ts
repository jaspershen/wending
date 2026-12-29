import { withFrontier } from "./legacy-roster.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  assemble,
  capital,
  advance,
  valid,
  declareWar,
  standDown,
  reorganize,
  supplement,
  CENTRAL,
  postLegion,
  sortie,
  finish,
  closeBattle,
  tick,
  redirect,
  delegate,
  returnHome,
  retask,
  sum,
  type Game,
  type Legion,
  type Front,
  totalArmy,
} from "./game.ts";
import {
  profile,
  regiment,
  rank,
  experience,
  needs,
  record,
  recruits,
} from "./service-roll.ts";
import { equip } from "./arsenal.ts";
import { decode } from "./migration.ts";
function reload(s: Game) {
  assert.ok(valid(s), "invalid on " + s.day);
  const t = decode(JSON.stringify(s));
  assert.deepEqual(t, s);
  return t;
}
function step(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const d = s.day;
    advance(s, 1, () => 0.999);
    assert.equal(s.day, d + 1);
    assert.ok(valid(s));
  }
}
const make = () => {
  const s = newCampaign(1, 959);
  s.nextRaid = 90000;
  s.extended = true;
  s.money = 100000;
  s.grain = 500000;
  return s;
};
function raise(s: Game, leader = 2) {
  assert.equal(
    assemble(
      s,
      -1,
      capital(s),
      leader,
      { name: "常备军" + leader, generals: [], deputies: [] },
      [{ source: CENTRAL, count: 8000 }],
      true,
    ),
    "",
  );
  return s.legions.at(-1)!;
}
const settings = { target: 10000, mode: 2, title: "镇北雄师" };
function active(cityOnly = false) {
  const s = make();
  if (cityOnly) s.rivals[0].ready = s.day + 30;
  const a = raise(s);
  step(s, 1);
  s.arsenal.stock = [1000, 500, 4, 500];
  assert.equal(regiment(s, a.banner.id, "补齐"), "");
  assert.equal(declareWar(s, 1), "");
  assert.equal(sortie(s, a.banner.id, 4, 0), "");
  return s;
}
function meet(s: Game) {
  const f = s.fronts[0];
  step(s, f.arrival - s.day);
  assert.ok(s.battle);
  return s.battle as Front;
}
test("和平集结不宣战，换帅移驻保留赐号、编制和历任主将，兵额不凭空增加", () => {
  const s = make(),
    wars = [...s.wars],
    n = totalArmy(s);
  const a = raise(s),
    id = a.banner.id;
  assert.deepEqual(s.wars, wars);
  assert.equal(totalArmy(s), n);
  assert.ok(regiment(s, id, settings));
  step(s, 1);
  assert.equal(regiment(s, id, settings), "");
  assert.equal(totalArmy(s), n);
  assert.equal(reorganize(s, id, 3, { deputies: [], generals: [] }), "");
  assert.equal(postLegion(s, id, 1), "");
  step(s, a.ready - s.day);
  const r = reload(s).legions[0].banner.roll!;
  assert.deepEqual(r.chiefs, [s.officers[2].name, s.officers[3].name]);
  assert.equal(r.target, 10000);
  assert.equal(r.title, settings.title);
  assert.equal(r.xp, 0);
});
test("驻地优先常补先行，按比例补缺，不重复扣库，缴回后停发", () => {
  const s = make(),
    a = raise(s),
    b = raise(s, 3);
  step(s, 1);
  assert.equal(
    regiment(s, a.banner.id, { ...settings, title: "", mode: 1 }),
    "",
  );
  assert.equal(regiment(s, b.banner.id, settings), "");
  s.arsenal.rates = [50, 0, 0, 0];
  const need = Math.ceil(needs(s, b)[0] / 2);
  s.arsenal.stock = [need + 100, 500, 0, 0];
  step(s, 2);
  assert.equal(a.banner.roll!.gear[0], 100);
  assert.deepEqual(b.banner.roll!.gear, [need, 0, 0, 0]);
  assert.deepEqual(s.arsenal.stock, [0, 500, 0, 0]);
  assert.equal(regiment(s, b.banner.id, "缴回"), "");
  step(s, 1);
  assert.equal(b.banner.roll!.mode, 3);
  assert.equal(b.banner.roll!.gear[0], 0);
  assert.equal(a.banner.roll!.gear[0], need);
  assert.equal(s.arsenal.stock[0], 100);
  reload(s);
});
test("军团胜利后保留余装、缴获与攻城履历，补入新兵拉低经验，解编余装返库", () => {
  const s = active(true),
    b = meet(s);
  tick(s);
  b.phase = 1;
  b.enemy = [0, 0, 0];
  finish(s, "大捷", b, () => 0.999);
  reload(s);
  closeBattle(s);
  const a = s.legions[0],
    r = a.banner.roll!;
  assert.equal(r.taken, 1);
  assert.equal(r.history.length, 1);
  assert.ok(r.history[0].loot);
  assert.ok(r.xp > 0 && r.gear[0] >= 950);
  const x = r.xp,
    v = r.veterans,
    old = sum(b.ours);
  assert.equal(
    supplement(s, a.banner.id, [{ source: CENTRAL, count: 4000 }]),
    "",
  );
  assert.equal(r.xp, Math.floor((x * old) / (old + 4000)));
  assert.ok(r.veterans < v);
  const total = s.arsenal.stock.map((n, i) => n + r.gear[i]);
  reload(s);
  assert.equal(standDown(s, a.banner.id), "");
  assert.deepEqual(s.arsenal.stock, total);
  assert.ok(standDown(s, a.banner.id));
  assert.deepEqual(s.arsenal.stock, total);
  reload(s);
});
test("接战撤军损耗一次且不刷经验，休整后的改派与全国归营不遗失军械", () => {
  const s = active(),
    b = meet(s);
  tick(s);
  assert.equal(delegate(s), "");
  assert.equal(redirect(s, b.target, capital(s), false), "");
  const r = s.legions[0].banner.roll!;
  assert.deepEqual(r.gear, [850, 425, 3, 425]);
  assert.equal(r.xp, 0);
  assert.equal(r.history[0].result, "撤军");
  reload(s);
  step(s, s.legions[0].ready - s.day);
  step(s, s.legions[0].ready - s.day);
  assert.equal(sortie(s, 1, 4, 3), "");
  assert.equal(declareWar(s, 2), "");
  assert.equal(retask(s, 1, 5), "");
  assert.deepEqual(s.fronts[0].banner!.roll!.gear, [850, 425, 3, 425]);
  assert.equal(returnHome(s, "all", true), "");
  assert.deepEqual(s.arsenal.stock, [850, 425, 3, 425]);
  reload(s);
});
test("实战经验六档影响杀伤，经验变化与补兵使用实际人数", () => {
  assert.deepEqual(
    [0, 1000, 2500, 4500, 7000, 10000].map(rank),
    [0, 1, 2, 3, 4, 5],
  );
  function damage(xp: number) {
    const s = active(),
      b = meet(s),
      r = b.banner!.roll!;
    r.xp = xp;
    assert.equal(experience(s, b), xp / 100);
    const before = sum(b.enemy);
    tick(s);
    return before - sum(b.enemy);
  }
  assert.ok(damage(10000) > damage(0));
});
test("随军与预领按缺口合并，未战解散不损耗，技术与库存可读回", () => {
  const s = active(),
    b = s.fronts[0];
  s.arsenal.stock = [4000, 4000, 50, 4000];
  const stock = [...s.arsenal.stock],
    held = [...b.banner!.roll!.gear];
  assert.equal(equip(s, 4), "");
  assert.deepEqual(
    b.arms!.load!.issued,
    needs(s, b).map((n, i) => n - held[i]),
  );
  reload(s);
  assert.equal(standDown(s, 1), "");
  assert.deepEqual(
    s.arsenal.stock,
    stock.map((n, i) => n + held[i]),
  );
  reload(s);
});
test("V0.58 在途与已预领战斗保持原状态，旧胜场估算有上限，老档迁移不重复发装", () => {
  const s = active();
  s.arsenal.stock = [200, 200, 1, 100];
  const f = s.fronts[0],
    k = f.banner!;
  delete k.roll;
  k.battles = 30;
  k.victories = 25;
  assert.equal(equip(s, 4), "");
  const old = { ...s, version: 56 },
    t = decode(JSON.stringify(old));
  assert.deepEqual({ ...t, version: 56 }, old);
  assert.equal(profile(t, t.fronts[0]).xp, 4500);
  const b = meet(t);
  tick(t);
  finish(t, "败退", b, () => 0.999);
  const r = t.legions[0].banner.roll!;
  assert.deepEqual(r.gear, [170, 170, 0, 85]);
  assert.equal(r.born, -1);
  assert.equal(r.xp, 4700);
  reload(t);
  const raw = JSON.parse(
    readFileSync(
      new URL("./fixtures/v56-arsenal.json", import.meta.url),
      "utf8",
    ),
  );
  const { survey, rivals, ...prior } = reload(decode(JSON.stringify(raw)));
  assert.deepEqual({ ...prior, version: 56 }, withFrontier(raw));
});
test("异常军令和损坏的军团档案不能进入存档", () => {
  const s = make(),
    a = raise(s);
  step(s, 1);
  const copy = structuredClone(s);
  for (const order of [
    { ...settings, mode: 8 },
    { ...settings, target: 0 },
    { ...settings, title: "x".repeat(13) },
  ])
    assert.ok(regiment(s, 1, order));
  assert.deepEqual(s, copy);
  for (const mutate of [
    (a: Legion) => (a.banner.roll!.xp = 10001),
    (a: Legion) => (a.banner.roll!.gear[0] = -1),
    (a: Legion) => (a.banner.roll!.born = s.day + 1),
    (a: Legion) => a.banner.roll!.history.push(null as any),
  ]) {
    const t = structuredClone(s);
    mutate(t.legions[0]);
    assert.equal(valid(t), false);
    assert.throws(() => decode(JSON.stringify(t)));
  }
  const r = record(s, a);
  r.xp = 10000;
  recruits(s, a, 8000);
  assert.equal(r.xp, 5000);
});
test("从常备到决战再连取三州，逐日行军、亲自督战、中途读档，晋级和缴获随番号延续", () => {
  let s = make();
  assert.equal(
    assemble(
      s,
      -1,
      capital(s),
      2,
      { name: "燕云军", deputies: [], generals: [] },
      [{ source: CENTRAL, count: 27000 }],
      true,
    ),
    "",
  );
  step(s, 1);
  assert.equal(regiment(s, 1, { ...settings, target: 30000 }), "");
  assert.equal(declareWar(s, 1), "");
  for (const target of [4, 4, 3, 125]) {
    assert.equal(sortie(s, 1, target, 0), "");
    meet(s);
    for (let j = 0; j < 120 && !s.battle!.outcome; j++) {
      tick(s);
      if (j % 5 === 0) s = reload(s);
    }
    assert.equal(s.battle!.outcome, "大捷");
    closeBattle(s);
    s = reload(s);
  }
  const k = s.legions[0].banner,
    r = k.roll!;
  assert.equal(k.victories, 4);
  assert.equal(r.taken, 3);
  assert.equal(rank(r.xp), 2);
  assert.deepEqual(
    r.history.map((e) => e.place),
    ["忻州", "太原", "辽州", "辽州城外决战"],
  );
  assert.equal(sum(r.history.map((e) => e.loss)), 280000 - totalArmy(s));
  assert.ok(r.history.every((e) => e.loot.length > 0));
  assert.ok(r.gear[0] > 0 && r.gear[1] > 0 && r.gear[3] > 0);
});
