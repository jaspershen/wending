import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  zhouCampaign,
  advance,
  valid,
  declareWar,
  totalArmy,
  type Game,
} from "./game.ts";
import { bond, signPact } from "./embassy.ts";
import { court } from "./foreign-state.ts";
import { peace, relation, joinWar } from "./world.ts";
import { ongoing } from "./war.ts";
import { business, runDay } from "./overview.ts";
import { decode } from "./migration.ts";
import {
  answerCall,
  invitation,
  sendCalls,
  reviewCalls,
} from "./invitations.ts";
const random = () => 0.99;
function days(s: Game, n: number) {
  const end = s.day + n;
  for (let k = 0; k < n; k++) advance(s, 1, random, true);
  assert.equal(s.day, end);
  assert.ok(valid(s));
}
function scenario(seed = 959, n = 35) {
  const s = newCampaign(1, seed);
  s.nextRaid = 90000;
  s.grain = 500000;
  days(s, n);
  return s;
}
function reload(s: Game) {
  assert.ok(valid(s));
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
test("外战真实发生后，来使可在御览台等候，不强迫参战", () => {
  const s = scenario(959, 34);
  assert.equal(invitation(s), undefined);
  assert.equal(relation(s, 4, 10)?.kind, "交战");
  s.survey.stops[6] = true;
  assert.match(runDay(s, random), /武平邀盟/);
  assert.ok(business(s).some((x) => x.route === "邀盟"));
  const g = reload(s),
    { p } = invitation(g)!;
  assert.equal(p.enemy, 4);
  assert.equal(p.realm, 10);
  const army = totalArmy(g),
    points = g.points,
    money = g.money;
  assert.equal(answerCall(g, p.day, "入盟"), "");
  assert.equal(g.points, points - 1);
  assert.equal(g.money, money);
  assert.equal(totalArmy(g), army);
  assert.equal(bond(g, p.realm)?.until, g.day + 180);
  assert.equal(g.truce[p.realm], g.day + 180);
  assert.equal(g.wars[4], false);
  assert.equal(relation(g, 4, 10)?.kind, "交战");
  assert.ok(declareWar(g, 10));
  assert.ok(answerCall(g, p.day, "参战"));
  assert.equal(invitation(g), undefined);
  assert.equal(court(g, 10)!.favor, 4);
  reload(g);
});
test("联名国书分别立约，宣战只开战场，后续议和各自决定", () => {
  const s = scenario(10),
    { p, w } = invitation(s)!;
  assert.equal(p.partner, 9);
  const { fronts, legions, moves } = structuredClone(s);
  assert.equal(answerCall(s, p.day, "参战"), "");
  assert.equal(bond(s, 9)?.kind, "盟友");
  assert.equal(bond(s, 10)?.kind, "盟友");
  assert.ok(s.wars[4] && ongoing(s, 4));
  assert.deepEqual(
    { fronts: s.fronts, legions: s.legions, moves: s.moves },
    { fronts, legions, moves },
  );
  peace(s, w, "停战");
  assert.ok(s.wars[4] && ongoing(s, 4));
  assert.ok(bond(s, 10));
  reload(s);
});
test("谢绝与到期均不扣政令、不宣战，旧战双方不轮番来邀", () => {
  const s = scenario(),
    g = reload(s);
  const points = g.points;
  assert.equal(answerCall(g, g.day, "谢绝"), "");
  assert.equal(court(g, 10)!.favor, -2);
  assert.equal(g.points, points);
  days(s, 19);
  assert.ok(invitation(s));
  days(s, 1);
  assert.equal(s.embassy.calls![0].status, "过期");
  assert.equal(court(s, 10)!.favor, 0);
  for (const state of [s, g]) {
    assert.equal(bond(state, 10), undefined);
    assert.equal(state.wars[4], false);
    days(state, 60);
    assert.equal(
      state.embassy.calls!.filter(
        (p) => p.since === 210 && [4, 10].includes(p.realm),
      ).length,
      1,
    );
    reload(state);
  }
});
test("盟友求援不刷新原约，原本已在交战可只结盟", () => {
  const s = scenario(959, 34),
    g = reload(s);
  signPact(s, 10, false);
  const until = bond(s, 10)!.until;
  days(s, 1);
  const { p } = invitation(s)!;
  assert.ok(p.aid);
  assert.ok(answerCall(s, p.day, "入盟"));
  assert.equal(answerCall(s, p.day, "参战"), "");
  assert.equal(bond(s, 10)?.until, until);
  assert.equal(s.embassy.pacts.length, 1);
  reload(s);
  assert.equal(declareWar(g, 4), "");
  days(g, 1);
  assert.ok(answerCall(g, g.day, "参战"));
  assert.equal(answerCall(g, g.day, "入盟"), "");
  assert.equal(g.conflicts.filter((w) => w.enemy === 4).length, 1);
  reload(g);
});
test("国书只对原战争有效，另签和约、联名关系破裂和缺少政令均不误触发", () => {
  for (const change of [
    "两国议和",
    "我方停战",
    "共同签署国退出",
    "政令不足",
    "向邀请国宣战",
  ]) {
    const s = scenario(10),
      { p, w } = invitation(s)!;
    if (change === "两国议和") peace(s, w, "罢兵");
    if (change === "我方停战") s.truce[p.enemy] = s.day + 60;
    if (change === "共同签署国退出")
      s.world.relations = s.world.relations.filter((r) => r.kind !== "结盟");
    if (change === "政令不足") s.points = 0;
    if (change === "向邀请国宣战") assert.equal(declareWar(s, p.realm), "");
    const snapshot = structuredClone(s);
    assert.ok(answerCall(s, p.day, "参战"));
    assert.deepEqual(s, snapshot);
    reviewCalls(s);
    if (change === "政令不足") assert.equal(answerCall(s, p.day, "谢绝"), "");
    else assert.equal(p.status, "撤回");
    reload(s);
  }
});
test("升级 V0.80 不补造国书，拒绝伪造、越界及重复的邀盟记录", () => {
  const data = readFileSync(
    new URL("./fixtures/v67-staff.json", import.meta.url),
    "utf8",
  );
  const s = decode(data),
    before = JSON.parse(data);
  assert.deepEqual(s.embassy, before.embassy);
  assert.deepEqual(s.world, before.world);
  days(s, 5);
  const p = invitation(s)!.p;
  for (const calls of [
    [p, p],
    [{ ...p, enemy: p.realm }],
    [{ ...p, partner: s.side }],
    [{ ...p, day: s.day + 1 }],
    [{ ...p, realm: 900 }],
  ]) {
    assert.throws(() =>
      decode(JSON.stringify({ ...s, embassy: { ...s.embassy, calls } })),
    );
  }
});
test("与宋有约的目标不能成为邀战对象，后周旧局不收大宋国书", () => {
  const s = newCampaign(1, 959);
  days(s, 5);
  joinWar(s, 4, 10);
  s.truce[4] = s.day + 60;
  sendCalls(s);
  assert.ok(!invitation(s));
  const prior = zhouCampaign(1, 959);
  days(prior, 5);
  joinWar(prior, 4, 10);
  sendCalls(prior);
  assert.ok(!invitation(prior));
});
