import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  check,
  choose,
  closeBattle,
  council,
  declareWar,
  disposeOfficer,
  disposeSoldiers,
  finish,
  zhouCampaign,
  objectives,
  redirect,
  refuse,
  reinforce,
  settleWar,
  start,
  sum,
  tick,
  totalArmy,
  valid,
  type Game,
} from "./game.ts";
import {
  border,
  detained,
  leverage,
  ongoing,
  proposal,
  remaining,
  termsError,
  whitePeace,
} from "./war.ts";
import { decode, migrate } from "./migration.ts";
const verify = (s: Game) => {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
};
function victory(n = 10) {
  const s = zhouCampaign();
  s.cities
    .filter((c) => c.owner === 1 && c.id !== "辽州")
    .slice(n - 1)
    .forEach((c) => (c.owner = 2));
  assert.equal(start(s, 4, 1, 10000, 2), "");
  advance(s, 3);
  while (!s.battle!.outcome) tick(s);
  assert.equal(s.battle!.outcome, "大捷");
  const casualties = s.battle!.start - sum(s.battle!.ours);
  const b = s.battle!;
  finish(s, "大捷");
  closeBattle(s);
  const w = s.conflicts[0];
  assert.equal(w.ours, casualties);
  assert.equal(w.theirs + w.prisoners, b.foes);
  assert.equal(w.spent, b.spent);
  assert.equal(w.wins, 1);
  assert.equal(totalArmy(s), 280000 - casualties);
  verify(s);
  return s;
}
test("遣使求和可还价，双方按签约条款交割。停战到期另开一卷", () => {
  const s = zhouCampaign();
  declareWar(s, 1);
  const w = s.conflicts[0],
    before = structuredClone(s);
  assert.ok(settleWar(s, 1, whitePeace()));
  assert.deepEqual(s, before);
  assert.ok(settleWar(s, 1, null));
  assert.deepEqual(s, before);
  const t = proposal(s, w);
  assert.ok(t.cash < 0);
  assert.equal(settleWar(s, 1, t), "");
  assert.equal(w.initiator, "我方");
  assert.equal(s.money, before.money + t.cash);
  assert.equal(s.points, 99);
  assert.equal(s.truce[1], 60);
  assert.ok(settleWar(s, 1, t));
  assert.ok(declareWar(s, 1));
  s.day = 60;
  assert.equal(declareWar(s, 1), "");
  assert.equal(s.conflicts.length, 2);
  assert.equal(ongoing(s, 1)!.wins, 0);
  verify(s);
});
test("对方来使、拒绝、再议与限期停战，不动其他国家的军团和在途援军", () => {
  const s = victory(),
    w = s.conflicts[0];
  assert.equal(w.envoy, "求和");
  assert.ok(w.notice);
  assert.ok(proposal(s, w).cash > 0);
  assert.equal(refuse(s, 1), "");
  assert.ok(!w.notice && s.wars[1]);
  assert.equal(start(s, objectives(s, 3)[0], 2, 3000, 3), "");
  assert.equal(reinforce(s, s.fronts[0].target, 3, 1, 500), "");
  const before = structuredClone(s);
  const id = border(s, 1, true)[0];
  assert.equal(
    settleWar(s, 1, { take: [id], give: [], cash: 500, days: 90 }),
    "",
  );
  assert.equal(s.cities[id].owner, s.side);
  assert.equal(s.truce[1], s.day + 90);
  assert.equal(w.result, "议和");
  assert.equal(s.money, before.money + 500);
  assert.deepEqual(w.gained, [4, id]);
  assert.equal(s.legions.length, 1);
  assert.ok(s.legions[0].review);
  assert.deepEqual(s.fronts, before.fronts);
  assert.ok(s.wars[3]);
  assert.deepEqual(s.moves[0], before.moves[0]);
  assert.equal(totalArmy(s), totalArmy(before));
  verify(s);
});
test("我方割让大营，守军与帝驾退回，不丢失军队，敌军不凭空增兵", () => {
  const s = zhouCampaign();
  declareWar(s, 1);
  const id = border(s, 1, false).find((i) => s.cities[i].guards > 0)!;
  assert.ok(id > 0);
  s.hq = id;
  assert.equal(settleWar(s, 1, { ...whitePeace(), give: [id] }), "");
  assert.equal(s.cities[id].owner, 1);
  assert.equal(s.cities[id].guards, 0);
  assert.equal(totalArmy(s), 280000);
  assert.notEqual(s.hq, id);
  assert.deepEqual(s.conflicts[0].lost, [id]);
  verify(s);
});
test("虚报赔款、索取京师、飞地、重复割地、最后一州都不执行", () => {
  const s = victory(2),
    w = s.conflicts[0],
    snapshot = structuredClone(s);
  for (const patch of [
    { cash: 1.5 },
    { cash: NaN },
    { cash: 999999 },
    { cash: -s.money - 1 },
    { days: 1 },
    { give: [0] },
    { give: [1, 1] },
    { take: [3] },
    { take: [1] },
  ]) {
    assert.ok(settleWar(s, 1, { ...whitePeace(), ...patch }));
    assert.deepEqual(s, snapshot);
  }
  assert.ok(termsError(s, w, { ...whitePeace(), take: [3] }));
});
test("敌国主动投降，余城守军入俘册，俘将收编后才能领军，兵数不重计", () => {
  const s = victory(3),
    w = s.conflicts[0];
  assert.equal(start(s, 3, 2, 8000, 3), "");
  finish(s, "大捷", s.fronts[0]);
  assert.equal(w.envoy, "投降");
  assert.ok(leverage(s, w).surrender);
  const old = w.prisoners,
    left = s.cities
      .filter((c) => c.owner === 1)
      .reduce((a, c) => a + c.guards, 0),
    army = totalArmy(s);
  assert.ok(disposeSoldiers(s, 0, 1, 0));
  assert.ok(disposeOfficer(s, 0, 1, true, () => 0));
  assert.ok(detained(s, 23));
  s.glory = 100;
  assert.ok(council(s, "招揽", 23));
  assert.equal(settleWar(s, 1, null), "");
  assert.equal(w.result, "受降");
  assert.equal(remaining(w), old + left);
  assert.equal(w.gained.length, 3);
  assert.equal(totalArmy(s), army);
  assert.ok(!s.cities.some((c) => c.owner === 1));
  verify(s);
  assert.equal(disposeSoldiers(s, 0, 500, 0), "");
  assert.equal(totalArmy(s), army + 500);
  assert.ok(disposeSoldiers(s, 0, old + left, 0));
  assert.ok(disposeSoldiers(s, 0, 1, 4));
  assert.equal(disposeSoldiers(s, 0, remaining(w), -1), "");
  assert.equal(remaining(w), 0);
  assert.equal(
    disposeOfficer(s, 0, 23, true, () => 0),
    "",
  );
  assert.ok(s.officers[23].hired);
  assert.equal(s.officers[23].loyal, 55);
  assert.ok(disposeOfficer(s, 0, 23, false));
  assert.equal(disposeOfficer(s, 0, 24, false), "");
  assert.ok(!s.officers[24].hired);
  assert.equal(start(s, objectives(s, 3)[0], 23, 2500, 3), "");
  verify(s);
});
test("不受降，最后一州攻破即灭国，自动存档中战报与待处理俘虏仍在", () => {
  const s = victory(1),
    w = s.conflicts[0];
  assert.equal(w.result, "攻灭");
  assert.equal(w.generals.length, 2);
  assert.equal(s.wars[1], false);
  assert.equal(s.legions.length, 1);
  assert.ok(s.legions[0].review);
  assert.ok(w.notice);
  assert.ok(!s.cities.some((c) => c.owner === 1));
  check(s);
  assert.equal(s.conflicts.length, 1);
  assert.ok(settleWar(s, 1, null));
  verify(s);
});
test("已招入麾下的将领不重复被俘，结算中途保存可继续分批处置", () => {
  const s = zhouCampaign();
  s.officers[23].hired = true;
  start(s, 4, 1, 8000, 3);
  finish(s, "大捷", s.fronts[0]);
  const w = s.conflicts[0];
  assert.ok(!detained(s, 23) && detained(s, 24));
  s.points = 0;
  assert.equal(settleWar(s, 1, proposal(s, w)), "");
  assert.equal(w.initiator, "敌方");
  assert.equal(s.points, 0);
  assert.equal(disposeSoldiers(s, 0, 40, -1), "");
  const g = migrate(s);
  assert.equal(disposeSoldiers(g, 0, remaining(g.conflicts[0]), 0), "");
  assert.equal(totalArmy(g) - totalArmy(s), w.prisoners - 40);
  verify(g);
});
test("撤军、在途增援与议和中的未决战损只各入账一次", () => {
  const s = zhouCampaign();
  start(s, 4, 1, 5000, 3);
  const f = s.fronts[0],
    w = s.conflicts[0];
  tick(s, f);
  const lost = f.start - sum(f.ours);
  reinforce(s, 4, 2, 1, 1000);
  assert.equal(redirect(s, 4, 0, false), "");
  assert.equal(w.ours, lost);
  assert.equal(w.spent, f.spent + 300);
  assert.equal(w.retreats, 1);
  start(s, 4, 3, 5000, 3);
  const next = s.fronts[0];
  tick(s, next);
  assert.equal(settleWar(s, 1, proposal(s, w)), "");
  assert.equal(w.ours, lost + next.start - sum(next.ours));
  assert.equal(w.spent, f.spent + 300 + next.spent);
  assert.equal(totalArmy(s), 280000 - w.ours);
  verify(s);
});
test("守城、弃城与花钱固守归入入侵国战史", () => {
  const s = zhouCampaign();
  declareWar(s, 1);
  const w = s.conflicts[0];
  s.raidOwner = 1;
  s.ambush = 2;
  s.event = "边关急报";
  choose(s, 1);
  assert.equal(w.expense, 1800);
  s.event = "边关急报";
  assert.equal(choose(s, 3), "");
  tick(s);
  const lost = s.battle!.start - sum(s.battle!.ours);
  finish(s, "大捷");
  closeBattle(s);
  assert.equal(w.ours, lost);
  assert.equal(w.loot, 0);
  s.event = "边关急报";
  choose(s, 2);
  assert.deepEqual(w.lost, [2]);
  verify(s);
});
test("久战可触发来使，旧档仅从升级时记录，损坏俘册拒绝写入", () => {
  const s = zhouCampaign();
  s.story = 3;
  declareWar(s, 1);
  advance(s, 30);
  assert.equal(s.conflicts[0].envoy, "求和");
  verify(s);
  const old = JSON.parse(
    readFileSync(
      new URL("./fixtures/v12-district.json", import.meta.url),
      "utf8",
    ),
  );
  old.wars[1] = true;
  const g = migrate(old);
  assert.ok(g.conflicts[0].partial);
  assert.equal(g.conflicts[0].started, old.day);
  verify(g);
  const a = victory(1);
  a.conflicts[0].enlisted = 999999;
  assert.throws(() => migrate(a));
  a.conflicts[0].enlisted = 0;
  a.conflicts[0].generals.push({ ...a.conflicts[0].generals[0] });
  assert.throws(() => migrate(a));
});
test("战况悬殊时来使可用边州抵扣部分赔偿，双方提案均可兑现", () => {
  for (const winning of [true, false]) {
    const s = zhouCampaign();
    declareWar(s, 1);
    const w = s.conflicts[0];
    if (winning) w.wins = 7;
    else w.defeats = 4;
    const t = proposal(s, w);
    assert.equal((winning ? t.take : t.give).length, 1);
    assert.equal(termsError(s, w, t), "");
    assert.equal(settleWar(s, 1, t), "");
    verify(s);
  }
});
test("战中存档不得缺少交战国记录，已经处置的降兵不能重复收编", () => {
  const s = zhouCampaign();
  declareWar(s, 1);
  s.conflicts = [];
  assert.throws(() => migrate(s));
  const a = victory(1);
  assert.equal(disposeSoldiers(a, 0, remaining(a.conflicts[0]), -1), "");
  const g = migrate(a);
  assert.ok(disposeSoldiers(g, 0, 1, 0));
  assert.deepEqual(a, g);
});
