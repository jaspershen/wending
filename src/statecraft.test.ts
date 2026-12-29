import test from "node:test";
import assert from "node:assert/strict";
import {
  newCampaign,
  advance,
  valid,
  check,
  declareWar,
  settleWar,
  assemble,
  CENTRAL,
  objectives,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { readFileSync } from "node:fs";
import { answerCall } from "./invitations.ts";
import {
  agree,
  terms,
  targets,
  divide,
  distribution,
  campaignSupport,
  abandon,
  goodwill,
  credit,
  cancelOrder,
  allowsPassage,
} from "./coalition.ts";
import {
  buildSite,
  palace,
  inspectProvinces,
  relocate,
  studyAdvance,
  startEmpire,
  respond,
  tryCase,
  built,
  marchDays,
  militaryBonus,
} from "./statecraft.ts";
import { appoint, candidates, at } from "./civil.ts";
import { signPact, bond } from "./embassy.ts";
import { whitePeace, ongoing } from "./war.ts";
import { registerCaptives } from "./prisoners.ts";
import { deployments } from "./deployments.ts";
import { court } from "./foreign-state.ts";
import { monthlyTax } from "./finance.ts";
function reload(s: Game) {
  assert.ok(valid(s));
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
function play(s: Game, n: number) {
  const start = s.day;
  for (let i = 1; i <= n; i++) {
    advance(s, 1, () => 0.998, true);
    assert.equal(s.day, start + i);
    assert.ok(valid(s), "day " + s.day);
  }
}
function fresh() {
  const s = newCampaign(1, 959);
  s.grain = 900000;
  s.nextRaid = 99999;
  s.money = 100000;
  s.extended = true;
  return s;
}
function allies() {
  const s = fresh();
  signPact(s, 10, false);
  declareWar(s, 4);
  const p = {
    ally: 10,
    enemy: 4,
    task: 0,
    men: 3000,
    day: s.day + 10,
    target: targets(s, 4, 0, 10)[0],
    share: 45,
    us: true,
  };
  return { s, p };
}
const garrison = (s: Game) =>
  s.cities.reduce((v, c) => v + (c.owner === 10 ? c.guards : 0), 0);
test("联军还价、在途、驻营、撤回及分配俘兵和缴银只结算一次", () => {
  const { s, p } = allies(),
    men = garrison(s);
  const draft = structuredClone(s);
  assert.match(agree(s, { ...p, share: 10 }), /还价/);
  assert.match(agree(s, { ...p, day: s.day + 5 }), /赶不及/);
  assert.deepEqual(s, draft);
  assert.equal(agree(s, p), "");
  assert.equal(garrison(s), men - 3000);
  assert.ok(agree(s, p));
  assert.equal(
    deployments(s)
      .filter((d) => d.allied)
      .reduce((n, d) => n + d.count, 0),
    3000,
  );
  assert.ok(allowsPassage(s, 10));
  assert.equal(campaignSupport(s, p.target, p.enemy), 0);
  const g = reload(s);
  play(g, 10);
  assert.ok(campaignSupport(g, p.target, p.enemy) > 0);
  assert.equal(campaignSupport(g, p.target, 3), 0);
  const j = g.congress!.meetings[0],
    w = ongoing(g, 4)!;
  assert.equal(j.status, "驻营");
  assert.equal(j.theirs[2], 420);
  w.wins = 8;
  w.theirs = 50000;
  w.loot = 800;
  registerCaptives(g, w, 600, "守军");
  const before = garrison(g);
  assert.equal(settleWar(g, 4, whitePeace()), "");
  assert.equal(j.status, "待分配");
  assert.equal(garrison(g), before + 2580);
  assert.equal(allowsPassage(g, 10), false);
  const q = distribution(g, j);
  assert.equal(q.score, 37);
  assert.equal(q.share, 41);
  const silver = g.money;
  assert.equal(divide(g, j.idx, 40, -1), "");
  assert.equal(credit(g), 45);
  assert.equal(g.money, silver - 320);
  assert.equal(w.freed, 240);
  assert.equal(garrison(g), before + 2580 + 240);
  assert.ok(divide(g, j.idx, 40, -1));
  reload(g);
});
test("背盟退兵、遣使间隔、临阵倒戈与低信誉拒战", () => {
  const { s, p } = allies(),
    n = garrison(s);
  assert.equal(agree(s, p), "");
  assert.equal(abandon(s, 10), "");
  assert.equal(credit(s), 40);
  assert.equal(garrison(s), n);
  assert.ok(!bond(s, 10));
  assert.equal(goodwill(s, 10), "");
  assert.ok(goodwill(s, 10));
  reload(s);
  const a = allies();
  assert.equal(agree(a.s, a.p), "");
  a.s.congress!.credit = 15;
  court(a.s, 10)!.favor = -10;
  play(a.s, 10);
  assert.ok(a.s.wars[10]);
  assert.equal(a.s.congress!.meetings[0].status, "倒戈");
  reload(a.s);
  const b = allies();
  assert.equal(goodwill(b.s, 10), "");
  b.s.congress!.credit = 0;
  court(b.s, 10)!.favor = -20;
  assert.match(terms(b.s, b.p).error, /拒绝/);
});
test("约期倒推我军出发日，取消预令不撤回盟军", () => {
  const s = fresh();
  assert.equal(
    assemble(
      s,
      -1,
      0,
      2,
      { name: "虎翼", deputies: [], generals: [] },
      [{ source: CENTRAL, count: 8000 }],
      true,
    ),
    "",
  );
  play(s, 2);
  signPact(s, 3, false);
  declareWar(s, 4);
  const target = targets(s, 4, 0, 3).find((i) => objectives(s, 4).includes(i))!;
  const p = {
    ally: 3,
    enemy: 4,
    task: 0,
    men: 3000,
    day: s.day + 30,
    target,
    share: 50,
    us: true,
    corps: s.legions[0].banner.id,
  };
  assert.equal(agree(s, p), "");
  const g = reload(s);
  assert.equal(cancelOrder(g, g.congress!.meetings[0].idx), "");
  play(g, 20);
  play(s, 20);
  assert.equal(g.fronts.length, 0);
  assert.equal(g.congress!.meetings[0].status, "行军");
  assert.equal(s.fronts[0].arrival, p.day);
  assert.equal(s.fronts[0].target, target);
  reload(s);
});
test("市坊、移民、驿站与军器试制按日生效，重复下令不扣款", () => {
  const s = fresh();
  const pop = s.cities[1].pop;
  assert.equal(buildSite(s, 1, 3), "");
  const money = s.money;
  assert.ok(buildSite(s, 1, 0));
  assert.equal(s.money, money);
  assert.equal(relocate(s, 0, 1, 1000), "");
  assert.equal(buildSite(s, 0, 0), "");
  assert.ok(studyAdvance(s, 0));
  s.arsenal.tech[1] = 1;
  s.arsenal.stock[1] = 1000;
  assert.equal(studyAdvance(s, 0), "");
  assert.equal(s.arsenal.stock[1], 0);
  play(s, 5);
  assert.equal(s.cities[1].pop, pop + 1000);
  assert.equal(s.policies!.moves.length, 0);
  play(s, 12);
  assert.equal(marchDays(s, 0, 1, 4), 4);
  play(s, 3);
  assert.equal(marchDays(s, 0, 1, 4), 3);
  assert.equal(s.cities[1].pop, pop + 1000 + 128 + 140);
  assert.ok(built(s, 1, 3));
  const g = reload(s);
  play(g, 24);
  assert.equal(militaryBonus(g, 1, false, 2), 0);
  play(g, 1);
  assert.equal(militaryBonus(g, 1, false, 2), 8);
  assert.ok(studyAdvance(g, 0));
  reload(g);
});
test("听政增税，静养恢复，巡按追缴并罢免当事人", () => {
  const s = fresh(),
    tax = monthlyTax(s),
    seat = s.cities[1].id;
  assert.equal(palace(s, 0, ""), "");
  assert.ok(monthlyTax(s) > tax);
  assert.ok(palace(s, 2, ""));
  assert.equal(inspectProvinces(s), "");
  assert.equal(appoint(s, seat, candidates(s, seat)[0].name), "");
  play(s, 30);
  const h = s.house.health;
  assert.equal(palace(s, 2, ""), "");
  assert.ok(s.house.health > h);
  play(s, 30);
  const c = s.policies!.cases[0],
    before = s.money;
  assert.equal(c.seat, seat);
  assert.equal(tryCase(s, c.name, c.day, true), "");
  assert.equal(s.money, before + c.loss);
  assert.ok(!at(s, seat));
  assert.ok(tryCase(s, c.name, c.day, true));
  reload(s);
});
test("统一后可续玩，季事失期中断考绩，连续八季留名后继续推演", () => {
  const s = fresh();
  s.grain = 20000000;
  s.money = 10000000;
  assert.ok(startEmpire(s));
  for (const c of s.cities)
    if (c.owner !== s.side) {
      c.owner = s.side;
      c.guards = 0;
    }
  check(s);
  assert.equal(s.ending, "天下一统");
  assert.equal(startEmpire(s), "");
  check(s);
  assert.equal(s.ending, "");
  for (let i = 1; i <= 9; i++) {
    play(s, 90);
    assert.equal(s.policies!.empire!.event, (i - 1) % 4);
    if (i === 2) {
      const late = reload(s);
      play(late, 30);
      assert.equal(late.policies!.empire!.record, 0);
      assert.equal(late.policies!.empire!.failed, 1);
      assert.ok(respond(late, false));
    }
    assert.equal(respond(s, false), "");
    assert.equal(s.policies!.empire!.record, Math.min(i, 8));
    assert.ok(respond(s, false));
    reload(s);
  }
});
test("旧邀盟档可签军约，国策在途档可重载，损坏的联军与工程数据被拒绝", () => {
  const fixture = (file: string) =>
    decode(
      readFileSync(
        new URL("./fixtures/" + file + ".json", import.meta.url),
        "utf8",
      ),
    );
  const old = fixture("v68-invitation");
  assert.equal(answerCall(old, old.day, "参战"), "");
  assert.equal(
    agree(old, {
      ally: 10,
      enemy: 4,
      task: 0,
      men: 3000,
      day: old.day + 20,
      target: targets(old, 4, 0, 10)[0],
      share: 40,
      us: true,
    }),
    "",
  );
  reload(old);
  const s = fixture("v69-statecraft");
  const g = reload(s);
  assert.ok(s.policies!.moves.length);
  s.congress!.meetings[0].units[0].loss = 99999;
  assert.throws(() => decode(JSON.stringify(s)));
  g.policies!.sites[0].due = g.day - 1;
  assert.throws(() => decode(JSON.stringify(g)));
});
