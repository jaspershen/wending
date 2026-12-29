import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  type Game,
  advance,
  assemble,
  fieldCounts,
  valid,
  newCampaign,
  stagingSites,
  supplement,
  totalArmy,
  PERSONAL,
  CENTRAL,
  sum,
  sortie,
  objectives,
  declareWar,
  moveCount,
} from "./game.ts";
import { ongoing } from "./war.ts";
import { draft, launch, estimate, conference } from "./planning.ts";
import { configure, refillDay } from "./replacement.ts";
import {
  authorize,
  suspend,
  usage,
  capitalGuard,
  committed,
  standard,
  reviewBudgets,
} from "./war-budget.ts";
import { registerCaptives } from "./prisoners.ts";
import { decode } from "./migration.ts";
import { issue, supplyDay, freight, supplyOrder } from "./supply.ts";
import { totals, ledger } from "./accounts.ts";
import { bases } from "./regions.ts";

function fresh() {
  const s = newCampaign(1, 968);
  s.grain = 500000;
  s.nextRaid = 90000;
  return s;
}
function reload(s: Game) {
  assert.ok(valid(s));
  const t = decode(JSON.stringify(s));
  assert.deepEqual(t, s);
  return t;
}
function step(s: Game, days: number) {
  for (let i = 0; i < days; i++) {
    const before = s.day;
    advance(s, 1, () => 0.999);
    assert.equal(s.day, before + 1);
    assert.ok(valid(s));
  }
}
function camp() {
  const s = fresh(),
    site = stagingSites(s, 3)[0],
    source = bases(s).find((i) => i !== 0 && s.cities[i].guards >= 1000)!;
  const rows = [
    { source: PERSONAL, count: 1000 },
    { source: CENTRAL, count: 2000 },
    { source, count: 1000 },
  ];
  assert.equal(
    assemble(
      s,
      3,
      site,
      2,
      { name: "先锋军", deputies: [], generals: [] },
      rows,
    ),
    "",
  );
  const a = s.legions[0];
  step(s, a.ready - s.day);
  assert.equal(authorize(s, 3, standard), "");
  assert.equal(configure(s, a.banner.id, 90), "");
  a.banner.roll!.target = 8000;
  a.banner.roll!.xp = 4000;
  a.banner.roll!.veterans = 10000;
  return { s, a, w: ongoing(s, 3)! };
}

test("战前推演与廷议不动兵，兵力、密探、目标和难度改变估算", () => {
  const s = fresh(),
    before = structuredClone(s),
    d = draft(s, 3);
  const q = estimate(s, d);
  assert.ok(
    q.low < q.high &&
      q.chance > 0 &&
      q.chance < 100 &&
      q.grain > 0 &&
      q.silver > 0,
  );
  assert.equal(conference(s, d).length, 5);
  assert.ok(estimate(s, { ...d, count: 10000 }).chance < q.chance);
  assert.ok(estimate(s, { ...d, goal: "连取三州" }).days < q.days);
  assert.deepEqual(s, before);
  s.intel.effects.push({
    kind: "刺探军情",
    enemy: 3,
    target: "",
    until: s.day + 20,
  });
  const known = estimate(s, d);
  assert.notEqual(q.info.troops, known.info.troops);
  assert.ok(known.high < q.high);
  s.difficulty = 2;
  assert.ok(estimate(s, d).chance < known.chance);
});
test("不合规的军令不宣战、不改预算、不抽兵，调兵预留京师底线", () => {
  const s = fresh(),
    d = draft(s, 3),
    before = structuredClone(s);
  for (const limits of [
    { men: 9999 },
    { days: -1 },
    { grain: NaN },
    { guard: capitalGuard(s) + 1 },
  ]) {
    assert.ok(launch(s, { ...d, limits: { ...d.limits, ...limits } }));
    assert.deepEqual(s, before);
  }
  assert.ok(launch(s, { ...d, deputy: d.leader }));
  d.limits.guard = capitalGuard(s);
  assert.equal(launch(s, d), "");
  assert.equal(capitalGuard(s), d.limits.guard);
  assert.equal(totalArmy(s), totalArmy(before));
  assert.equal(s.legions[0].banner.mission?.status, "执行中");
  assert.equal(s.legions[0].banner.refill, undefined);
  reload(s);
});
test("多军团共用一份参战上限，另一个战场独立，参战中增援计入在途", () => {
  const s = fresh(),
    d = draft(s, 3);
  d.count = 12000;
  d.limits.men = 22000;
  assert.equal(launch(s, d), "");
  const other = draft(s, 3);
  other.count = 10000;
  assert.equal(launch(s, other), "");
  assert.equal(committed(s, 3), 22000);
  assert.equal(declareWar(s, 1), "");
  assert.equal(authorize(s, 1, standard), "");
  assert.equal(committed(s, 1), 0);
  step(s, s.legions[0].ready - s.day);
  // These smaller armies may decline the AI's proposed fight. Order the vanguard out.
  if (!s.fronts.length)
    assert.equal(sortie(s, s.legions[0].banner.id, objectives(s, 3)[0]), "");
  assert.ok(s.fronts.length);
  const id = s.fronts[0].banner!.id,
    rows = [{ source: CENTRAL, count: 100 }];
  assert.match(supplement(s, id, rows), /参战/);
  assert.equal(authorize(s, 3, { ...d.limits, men: 22100 }), "");
  assert.equal(supplement(s, id, rows), "");
  assert.equal(sum(s.moves.map(moveCount)), 100);
  assert.equal(committed(s, 3), 22100);
  assert.equal(ongoing(s, 1)?.budget?.grain, 0);
  reload(s);
});
test("超额只奏报一次，读档后批准继续，暂停修订不退回已用额度", () => {
  let s = fresh();
  const d = draft(s, 3);
  d.limits.grain = 1;
  assert.equal(launch(s, d), "");
  step(s, s.legions[0].ready - s.day);
  assert.match(ongoing(s, 3)!.budget!.hold, /发粮/);
  assert.equal(ongoing(s, 3)!.budget!.request?.grain, issue(d.count));
  assert.equal(s.fronts.length, 0);
  const unread = s.unread;
  reviewBudgets(s);
  reviewBudgets(s);
  assert.equal(s.unread, unread);
  s = reload(s);
  const w = ongoing(s, 3)!,
    first = w.budget!.since;
  assert.equal(authorize(s, 3, standard), "");
  step(s, 1);
  assert.equal(s.fronts.length, 1);
  const convoy = s.fronts[0].train!.convoy!;
  const spent =
    issue(d.count) +
    convoy.load +
    Math.ceil((convoy.load * Math.min(20, 2 * convoy.days)) / 100);
  assert.equal(w.budget!.grain, spent);
  assert.equal(suspend(s, 3), "");
  assert.ok(authorize(s, 3, d.limits));
  assert.equal(w.budget!.hold, "奉旨暂停");
  assert.equal(authorize(s, 3, standard), "");
  assert.equal(w.budget!.request, undefined);
  assert.equal(w.budget!.since, first);
  assert.equal(w.budget!.grain, spent);
  reload(s);
});
test("驻定后才自动补员，三军按原编制抽调，行程、经验、军需账与存档一致", () => {
  const { s, a, w } = camp();
  const n = totalArmy(s),
    money = s.money,
    grain = s.grain;
  refillDay(s);
  assert.deepEqual(fieldCounts(a), [2000, 4000, 2000]);
  assert.equal(totalArmy(s), n);
  assert.equal(a.banner.roll!.xp, 2000);
  assert.equal(a.banner.roll!.veterans, 5000);
  assert.equal(a.routes.length, a.units.length);
  assert.ok(a.ready > s.day);
  assert.ok(sortie(s, a.banner.id, objectives(s, 3)[0]));
  assert.equal(s.money, money - 40);
  assert.equal(totals(ledger(s)).closing, s.money + s.fiscal.locked);
  assert.equal(s.grain, grain - 400);
  assert.equal(w.budget!.extra, 4000);
  assert.equal(w.budget!.silver, 40);
  assert.equal(w.expense, 40);
  assert.equal(w.spent, 400);
  const t = reload(s);
  refillDay(s);
  assert.deepEqual(s, t);
});
test("未授权不得动降卒，准用后优先收编本战老兵，只填城防军缺额", () => {
  for (const veterans of [false, true]) {
    const { s, a, w } = camp();
    registerCaptives(s, w, 2000, "主力", 1);
    registerCaptives(s, w, 2000, "守军", 0);
    const before = totalArmy(s);
    assert.equal(configure(s, a.banner.id, 90, veterans), "");
    refillDay(s);
    assert.equal(w.enlisted, veterans ? 1000 : 0);
    assert.equal(totalArmy(s), before + w.enlisted);
    assert.equal(w.batches![1].count, 2000);
    assert.deepEqual(fieldCounts(a), [2000, 4000, 2000]);
    assert.ok(veterans ? a.banner.roll!.xp > 2000 : a.banner.roll!.xp === 2000);
    reload(s);
  }
});
test("补员达到边界不动兵，超额请示，撤销补令或钱粮不足时不抽兵", () => {
  const { s, a, w } = camp();
  assert.equal(configure(s, a.banner.id, 50), "");
  refillDay(s);
  assert.equal(w.budget!.extra, 0);
  assert.equal(configure(s, a.banner.id, 90), "");
  for (const [limits, msg] of [
    [{ extra: 3999 }, /自动补员/],
    [{ silver: 39 }, /用银/],
    [{ grain: 399 }, /发粮/],
    [{ men: 7999 }, /参战/],
  ] as const) {
    assert.equal(authorize(s, 3, { ...standard, ...limits }), "");
    refillDay(s);
    assert.match(w.budget!.hold, msg);
    assert.equal(sum(fieldCounts(a)), 4000);
    assert.equal(w.budget!.extra, 0);
  }
  assert.equal(authorize(s, 3, standard), "");
  s.grain = 0;
  refillDay(s);
  assert.match(a.banner.refill!.note, /国粮不足/);
  s.grain = 500000;
  assert.equal(configure(s, a.banner.id, 0), "");
  refillDay(s);
  assert.equal(w.budget!.extra, 0);
  reload(s);
});
test("保护京师导致同军种不足时奏请募兵，短缺不重复奏报", () => {
  const { s, a, w } = camp();
  assert.equal(authorize(s, 3, { ...standard, guard: capitalGuard(s) }), "");
  refillDay(s);
  assert.ok(w.budget!.extra <= 1000);
  assert.match(a.banner.refill!.note, /募兵/);
  assert.equal(capitalGuard(s), w.budget!.limits.guard);
  step(s, a.ready - s.day);
  const n = s.unread;
  refillDay(s);
  refillDay(s);
  assert.equal(s.unread, n);
  reload(s);
});
test("自动运粮计入转运损耗，重复检查不扣款，军费与粮额分开", () => {
  const s = fresh(),
    d = draft(s, 3);
  assert.equal(launch(s, d), "");
  step(s, s.legions[0].ready - s.day);
  const b = s.fronts[0],
    w = ongoing(s, 3)!,
    grain = w.budget!.grain;
  assert.equal(authorize(s, 3, { ...standard, silver: 0 }), "");
  const load = 1000;
  b.train!.auto = false;
  while (b.train!.convoy) supplyDay(s, b);
  b.train!.auto = true;
  const q = freight(s, b, load, true);
  assert.ok(!q.error && q.cost > 0);
  assert.match(
    supplyOrder(s, b.target, { type: "运粮", local: true, load }),
    /用银/,
  );
  assert.equal(w.budget!.grain, grain);
  assert.equal(authorize(s, 3, { ...standard, grain }), "");
  b.train!.stock = 0;
  supplyDay(s, b);
  assert.match(w.budget!.hold, /发粮/);
  assert.equal(b.train!.convoy, null);
  assert.equal(authorize(s, 3, standard), "");
  assert.equal(
    supplyOrder(s, b.target, { type: "运粮", local: true, load }),
    "",
  );
  assert.equal(w.budget!.grain, grain + load + q.waste);
  assert.equal(w.budget!.silver, q.cost);
  assert.ok(supplyOrder(s, b.target, { type: "运粮", local: true, load }));
  assert.equal(w.budget!.silver, q.cost);
});
test("中途授权不追溯战损，期限届满及伤亡越线立即请示", () => {
  const s = fresh();
  assert.equal(declareWar(s, 3), "");
  const w = ongoing(s, 3)!;
  w.ours = 300;
  assert.equal(authorize(s, 3, { ...standard, losses: 100, days: 1 }), "");
  assert.equal(usage(s, w).losses, 0);
  step(s, 1);
  assert.match(w.budget!.hold, /期限/);
  assert.equal(authorize(s, 3, { ...standard, losses: 100 }), "");
  w.ours += 100;
  reviewBudgets(s);
  assert.match(w.budget!.hold, /折损/);
  assert.equal(usage(s, w).losses, 100);
  reload(s);
});
test("旧档不擅自授权，拒绝篡改额度和兵员编制", () => {
  const sample = (file: string) =>
    decode(
      readFileSync(
        new URL("./fixtures/" + file + ".json", import.meta.url),
        "utf8",
      ),
    );
  const old = sample("v64-silver");
  assert.ok(old.conflicts.every((w) => !w.budget));
  assert.ok(old.legions.every((a) => !a.banner.refill));
  const s = sample("v65-campaign");
  const b = ongoing(s, 3)!.budget!;
  b.grain = b.limits.grain + 1;
  assert.ok(!valid(s));
  b.grain = 0;
  s.legions[0].banner.refill!.mix = [0, 0, 0];
  assert.ok(!valid(s));
});
test("两线作战取更高的京师底线，补员不会抢走另一战线的留守兵", () => {
  const { s, a } = camp();
  const guard = capitalGuard(s);
  assert.equal(declareWar(s, 1), "");
  assert.equal(authorize(s, 1, { ...standard, guard }), "");
  assert.match(
    supplement(s, a.banner.id, [{ source: CENTRAL, count: 1 }]),
    /京师/,
  );
  refillDay(s);
  assert.equal(capitalGuard(s), guard);
  assert.deepEqual(fieldCounts(a).slice(0, 2), [1000, 2000]);
  reload(s);
});
test("增派军团不能绕过暂停，批准后可恢复，战役间的军粮分别计账", () => {
  const s = fresh();
  assert.equal(launch(s, draft(s, 3)), "");
  assert.equal(suspend(s, 3), "");
  const d = draft(s, 3);
  d.count = 10000;
  assert.match(launch(s, d), /恢复/);
  assert.equal(s.legions.length, 1);
  assert.equal(authorize(s, 3, standard), "");
  assert.equal(launch(s, d), "");
  const north = draft(s, 1);
  north.count = 18000;
  assert.equal(launch(s, north), "");
  step(s, Math.max(...s.legions.map((a) => a.ready)) - s.day);
  assert.ok(ongoing(s, 3)!.budget!.grain > 0);
  assert.notEqual(ongoing(s, 1)!.budget!.grain, ongoing(s, 3)!.budget!.grain);
  reload(s);
});
