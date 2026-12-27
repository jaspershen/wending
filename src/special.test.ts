import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  zhouCampaign,
  advance,
  choose,
  valid,
  declareWar,
  fieldCounts,
  sum,
  totalArmy,
  payroll,
  rations,
  post,
  transfer,
  stagingSites,
  assemble,
  CENTRAL,
  PERSONAL,
  type Game,
} from "./game.ts";
import {
  approve,
  review,
  preview,
  warCouncil,
  eventCouncil,
  storyCouncil,
  warningCouncil,
  speakers,
} from "./special.ts";
import { appointCabinet } from "./deliberation.ts";
import { retire, availableGroups, reductionPlan } from "./retirement.ts";
import {
  type Request,
  sendEnvoy,
  bond,
  proposal,
  tribute,
  expectedTribute,
  embassyTurn,
} from "./embassy.ts";
import { relation } from "./world.ts";
import { decode } from "./migration.ts";
const base = () => zhouCampaign(1, 959);
function reload(s: Game) {
  assert.ok(valid(s));
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
function until(s: Game, day: number) {
  while (s.day < day && !s.event && !s.battle && !s.ending)
    advance(s, 1, () => 0.9);
  assert.equal(s.day, day);
}
const file = (name: string) =>
  readFileSync(
    new URL("./fixtures/" + name + ".json", import.meta.url),
    "utf8",
  );
test("特别会议只预览，空缺由参议列席，任命后由本官发言。改将改兵和围期均写入战场", () => {
  const s = base(),
    original = structuredClone(s),
    a = warCouncil(s, 4, false);
  assert.match(speakers(s)("宰相"), /参议/);
  for (const m of a.options) assert.equal(preview(s, m.order).error, "");
  assert.deepEqual(s, original);
  const plan = a.options.at(-1)!.order;
  assert.ok(plan.kind === "攻取");
  assert.match(review(s, plan)!.text, /834 石/);
  assert.notEqual(
    review(s, { ...plan, count: 75000 })!.text,
    review(s, plan)!.text,
  );
  for (const count of [0, 999, 1000.7, 9999999])
    assert.ok(approve(s, { ...plan, count }, "参议", true));
  assert.deepEqual(s, original);
  assert.equal(
    approve(s, { ...plan, count: 12345, leader: 1, siege: 3 }, "参议", true),
    "",
  );
  const g = reload(s),
    b = g.fronts[0];
  assert.ok(g.wars[g.cities[4].owner]);
  assert.equal(b.start, 12345);
  assert.equal(b.leader, 1);
  assert.equal(b.train?.siege, 3);
  assert.ok(approve(s, plan, "参议", false));
  assert.deepEqual(s, g);
  const t = base();
  appointCabinet(t);
  assert.match(speakers(t)("宰相"), /^宰相 /);
});
test("先购粮不会宣战，剧情和旧纪事选项沿用原判定", () => {
  const s = base(),
    food = s.grain,
    plan = warCouncil(s, 4, false).options[2].order;
  assert.equal(approve(s, plan, "三司使", false), "");
  assert.ok(s.grain > food);
  assert.ok(!s.wars[1]);
  assert.equal(s.fronts.length, 0);
  until(s, 10);
  const e = eventCouncil(s),
    before = structuredClone(s);
  const o = e.options[1].order;
  assert.ok(o.kind === "裁决");
  preview(s, o);
  assert.deepEqual(s, before);
  assert.equal(approve(s, { ...o, index: 0 }, "参议", true), "");
  assert.equal(s.grain, before.grain - 2000);
  reload(s);
  const old = decode(file("v35-chronicle"));
  const m = storyCouncil(old).options[0];
  assert.equal(approve(old, m.order, "宰相", false), "");
  assert.ok(!old.chronicle.pending);
  reload(old);
});
test("两路联军来袭，预警先集结，临战分路议事，保留军团建制", () => {
  const s = base();
  s.story = 3;
  s.nextRaid = 11;
  advance(s, 1);
  const r = s.invasions[0],
    o = warningCouncil(s, r).options[0].order;
  assert.equal(approve(s, o, "参议", false), "");
  assert.equal(s.legions.length, 1);
  reload(s);
  until(s, 11);
  assert.equal(s.event, "边关急报");
  const choice = eventCouncil(s).options[0].order;
  assert.equal(choice.kind, "军团迎敌");
  assert.equal(approve(s, choice, "参议", false), "");
  reload(s);
  assert.equal(s.event, "边关急报");
  const next = eventCouncil(s).options[0].order;
  assert.ok(next.kind === "驰援");
  assert.equal(
    approve(s, { ...next, count: 5000, leader: 0 }, "参议", true),
    "",
  );
  assert.ok(s.battle);
  assert.equal(s.rescues[0].leader, 0);
  assert.ok(s.rescues[0].arrival > s.day);
  assert.equal(s.event, "");
  reload(s);
});
test("钱粮政令全空时仍能裁军，预览与实际日耗一致，欠饷保留，全国分摊不丢人口", () => {
  const s = base();
  s.autoGuard = true;
  s.money = s.grain = s.points = 0;
  s.arrears = 200;
  const pop = () => sum(s.cities.map((c) => c.pop)) + totalArmy(s),
    n = pop();
  for (const tier of [1, 2, 0]) {
    const order = {
        tier,
        site: "all",
        count: tier === 2 ? 34567 : 10000,
        pause: true,
      },
      p = reductionPlan(s, order),
      before = totalArmy(s);
    assert.equal(retire(s, order), "");
    assert.equal(payroll(s), p.after);
    assert.equal(rations(s), p.daily);
    assert.equal(totalArmy(s), before - order.count);
    assert.equal(pop(), n);
    assert.equal(p.grain === 0, tier === 2);
    assert.equal(s.arrears, 200);
    assert.equal(s.autoGuard, false);
    reload(s);
  }
  const old = structuredClone(s);
  for (const count of [0, -1, 1.1, 9999999])
    assert.ok(retire(s, { tier: 1, site: "all", count, pause: true }));
  assert.deepEqual(s, old);
});
test("外驻禁军可按州裁撤，军团集结期间不可减员，抵达后可裁至一人且保留主将", () => {
  const s = base(),
    town = stagingSites(s, 1).find((i) => i !== 0)!;
  assert.equal(transfer(s, CENTRAL, town, 2000), "");
  until(s, s.moves[0].arrival);
  const order = { tier: 1, site: "c" + town, count: 1500, pause: false };
  assert.equal(retire(s, order), "");
  assert.equal(s.cities[town].imperial, 500);
  assert.equal(
    assemble(s, 1, town, 1, { name: "护境", deputies: [], generals: [] }, [
      { source: post(town), count: 500 },
      { source: PERSONAL, count: 1500 },
    ]),
    "",
  );
  const a = s.legions[0],
    site = "l" + a.banner.id;
  assert.ok(!availableGroups(s, 0).some((g) => g.site === site));
  until(s, a.ready);
  assert.equal(retire(s, { ...order, site, count: 500 }), "");
  assert.ok(retire(s, { ...order, tier: 0, site, count: 1500 }));
  assert.equal(retire(s, { ...order, tier: 0, site, count: 1499 }), "");
  assert.deepEqual(fieldCounts(a), [1, 0, 0]);
  assert.equal(a.leader, 1);
  reload(s);
});
const request: Request = { kind: "缔结同盟", realm: 5, other: -1, gift: false };
test("国书存档固定结果，盟约禁止双方交兵，旧存档不追扣使费，异常国书拒读", () => {
  const old = JSON.parse(file("v36-supply")),
    fresh = decode(JSON.stringify(old));
  assert.equal(fresh.money, old.money);
  assert.deepEqual(fresh.fronts, old.fronts);
  const s = decode(file("v37-envoy"));
  assert.ok(sendEnvoy(s, request));
  const t = structuredClone(s);
  t.embassy.missions[0].roll = 100;
  assert.ok(!valid(t));
  assert.throws(() => decode(JSON.stringify(t)));
  until(s, 10);
  assert.equal(choose(s, 0), "");
  until(s, s.embassy.missions[0].due);
  assert.equal(bond(s, 5)?.kind, "盟友");
  assert.ok(declareWar(s, 5));
  reload(s);
});
test("附庸实际参战，月贡入库一次，战争造成双方减员", () => {
  const s = base();
  s.story = 3;
  declareWar(s, 3);
  for (const kind of ["招为附庸", "联合出兵"] as const) {
    const r = { ...request, kind, other: kind === "联合出兵" ? 3 : -1 };
    if (r.other === 3) assert.equal(proposal(s, r).chance, 100);
    assert.equal(
      sendEnvoy(s, r, () => 0),
      "",
    );
    until(s, s.embassy.missions[0].due);
    reload(s);
  }
  assert.ok(expectedTribute(s) > 0);
  until(s, 30);
  const war = relation(s, 5, 3);
  assert.ok(war?.kind === "交战" && war.lostA > 0 && war.lostB > 0);
  assert.equal(s.embassy.received, tribute(s, 5));
  const paid = s.money;
  embassyTurn(s);
  assert.equal(paid, s.money);
  reload(s);
});
test("离间成功解盟，威逼失败开战，局势改变不强行缔约", () => {
  const s = base();
  s.story = 3;
  s.world.relations.push({ kind: "结盟", a: 3, b: 5, since: 0, until: 180 });
  assert.equal(
    sendEnvoy(s, { ...request, kind: "离间盟国", other: 3 }, () => 0),
    "",
  );
  until(s, s.embassy.missions[0].due);
  assert.equal(relation(s, 5, 3), undefined);
  assert.equal(
    sendEnvoy(s, { ...request, kind: "威逼纳款", realm: 1 }, () => 0.99),
    "",
  );
  until(s, s.embassy.missions[0].due);
  assert.ok(s.wars[1]);
  reload(s);
  const t = base();
  t.story = 3;
  sendEnvoy(t, request, () => 0);
  declareWar(t, 5);
  until(t, t.embassy.missions[0].due);
  assert.ok(!bond(t, 5));
  assert.match(t.embassy.news[0].text, /局势已变/);
  reload(t);
});
