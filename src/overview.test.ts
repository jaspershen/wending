import { withFrontier } from "./legacy-roster.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  advance,
  valid,
  assemble,
  capital,
  CENTRAL,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import {
  business,
  ordinary,
  approve,
  netFlow,
  preview,
  pin,
  runDay,
  warnings,
  newSurvey,
} from "./overview.ts";
import { due, appointCabinet, rule } from "./deliberation.ts";
import { deployments } from "./deployments.ts";
import { ledger, totals, cash } from "./accounts.ts";
const rng = () => 0.999;
function pass(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const d = s.day;
    advance(s, 1, rng, true);
    assert.equal(s.day, d + 1);
    assert.ok(valid(s), "day " + s.day);
  }
}
function base() {
  const s = newCampaign(1, 959);
  s.nextRaid = 90000;
  s.extended = true;
  s.money = 95000;
  s.grain = 850000;
  return s;
}
function prepared() {
  const s = newCampaign(1, 959);
  assert.equal(appointCabinet(s), "");
  pass(s, 21);
  return s;
}
function reload(s: Game) {
  assert.ok(valid(s));
  const t = decode(JSON.stringify(s));
  assert.deepEqual(t, s);
  return t;
}
test("V0.59 的在库、随军、赐号与常备编制原样保留，御览台不补造月报", () => {
  const raw = readFileSync(
    new URL("./fixtures/v57-regiment.json", import.meta.url),
    "utf8",
  );
  const { survey, rivals, version, ...rest } = reload(decode(raw));
  assert.deepEqual(survey, newSurvey());
  assert.equal(version, 68);
  assert.deepEqual({ ...rest, version: 57 }, withFrontier(JSON.parse(raw)));
});
test("合批预览不改变原局，逐案复核和单独照准一致，保留批录", () => {
  const s = prepared(),
    old = structuredClone(s),
    ids = due(s)
      .filter((p) => ordinary(s, p))
      .map((p) => p.id);
  assert.equal(ids.length, 2);
  assert.deepEqual(preview(s, ids), {
    error: "",
    money: 800,
    grain: 1000,
    orders: 2,
  });
  assert.deepEqual(s, old);
  assert.equal(approve(s, ids), "");
  for (const i of ids) assert.equal(rule(old, i, "照准"), "");
  assert.deepEqual(reload(s), old);
});
test("急奏、非日常事项、重复与失效条目、超支都不能合批，无半笔扣款", () => {
  const s = prepared();
  const [a, b] = due(s).filter((p) => ordinary(s, p)),
    other = due(s).find((p) => !ordinary(s, p))!;
  const reject = (ids: number[]) => {
    const before = structuredClone(s);
    assert.ok(approve(s, ids));
    assert.deepEqual(s, before);
  };
  reject([]);
  reject([a.id, other.id]);
  reject([a.id, a.id]);
  reject([a.id, 999]);
  s.points = 1;
  reject([a.id, b.id]);
  s.points = 100;
  s.grain = 0;
  reject([a.id, b.id]);
  s.grain = 35000;
  b.urgent = true;
  reject([a.id, b.id]);
  b.urgent = false;
  assert.equal(rule(s, b.id, "留中"), "");
  reject([a.id, b.id]);
});
test("同州两军在地图上按番号独立选中，行军及抵达均保留编号", () => {
  const s = base();
  for (const leader of [2, 3]) {
    assert.equal(
      assemble(
        s,
        -1,
        capital(s),
        leader,
        { name: "京营" + leader, deputies: [], generals: [] },
        [{ source: CENTRAL, count: 4000 }],
        true,
      ),
      "",
    );
  }
  const selected = () =>
    deployments(s)
      .filter((d) => d.corpsId)
      .map((d) => d.corpsId);
  assert.deepEqual(selected(), [1, 2]);
  pass(s, 1);
  assert.deepEqual(selected(), [1, 2]);
  reload(s);
});
test("连续推进按新增急务停表，既有来袭不会反复触发，关闭提醒也不越过强制事件", () => {
  const s = prepared();
  s.survey.stops.fill(false);
  s.survey.stops[0] = true;
  pass(s, 11);
  assert.match(runDay(s, rng), /遇袭/);
  assert.equal(warnings(s).filter((n) => n.route === "来袭").length, 2);
  assert.equal(runDay(s, rng), "");
  s.survey.stops.fill(false);
  let msg = "";
  for (let i = 0; i < 15 && !msg; i++) msg = runDay(s, rng);
  assert.equal(s.event, "边关急报");
  assert.match(msg, /要事/);
  const before = structuredClone(s);
  assert.ok(runDay(s, rng));
  assert.deepEqual(s, before);
  reload(s);
});
test("新增普通奏折、缺粮、急奏及史事分别停表，不改变原有待裁事项", () => {
  const s = newCampaign(1, 959);
  assert.ok(business(s).some((n) => n.route === "补任中枢"));
  assert.equal(appointCabinet(s), "");
  s.survey.stops.fill(false);
  s.survey.stops[4] = true;
  pass(s, 9);
  assert.match(runDay(s, rng), /新奏/);
  s.survey.stops.fill(false);
  pass(s, 1);
  assert.match(runDay(s, rng), /史事/);
  const pending = structuredClone(s.annals.pending);
  assert.equal(runDay(s, rng), "");
  assert.deepEqual(s.annals.pending, pending);
  pass(s, 22);
  s.survey.stops[2] = true;
  assert.match(runDay(s, rng), /军粮/);
  s.survey.stops[1] = true;
  assert.match(runDay(s, rng), /急奏/);
  reload(s);
});
test("月末快照最多十二期，点到初一停表，跨年重新核算本月结余", () => {
  const s = base();
  s.survey.stops[5] = true;
  for (let i = 0; i < 390; i++) {
    const last = totals(ledger(s)).net,
      before = s.money,
      d = s.day,
      reason = runDay(s, rng);
    assert.equal(s.day, d + 1);
    if (s.day % 30 === 0) {
      if (s.day === 210) assert.equal(reason, "月初结算");
      else assert.ok(reason);
      const row = s.survey.months.at(-1)!;
      assert.equal(row.day, d);
      assert.equal(row.values[0], before);
      assert.equal(
        netFlow(s).value,
        totals(ledger(s)).net - ((s.day + 180) % 360 === 0 ? 0 : last),
      );
      reload(s);
    }
  }
  assert.equal(s.survey.months.length, 12);
  const prev = netFlow(s);
  cash(s, "举债", 1000);
  assert.deepEqual(netFlow(s), prev);
});
test("常用入口、停表开关随档保存，拒绝重复收藏、超额与错误的月报", () => {
  const s = base();
  assert.ok(pin(s, 8));
  assert.equal(pin(s, 1), "");
  assert.equal(pin(s, 8), "");
  s.survey.stops[7] = false;
  pass(s, 30);
  reload(s);
  for (const corrupt of [
    (g: Game) => (g.survey.pinned[1] = 0),
    (g: Game) => g.survey.pinned.push(42),
    (g: Game) => g.survey.stops.pop(),
    (g: Game) => g.survey.months[0].day++,
    (g: Game) => (g.survey.months[0].values[3] = 1e8),
    (g: Game) => (g.survey.months[0].balance = NaN),
  ]) {
    const g = structuredClone(s);
    corrupt(g);
    assert.equal(valid(g), false);
    assert.throws(() => decode(JSON.stringify(g)));
  }
});
