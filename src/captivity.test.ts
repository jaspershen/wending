import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  zhouCampaign,
  advance,
  choose,
  available,
  council,
  start,
  finish,
  issueZone,
  declareWar,
  disposeOfficer,
  recoverOfficer,
  valid,
  leaders,
  settleWar,
  totalArmy,
  closeBattle,
  JOINT,
  type Game,
} from "./game.ts";
import {
  captor,
  recruitChance,
  ransom,
  treatyCost,
  heldBy,
} from "./captivity.ts";
import { decode, migrate } from "./migration.ts";
import { district } from "./regions.ts";
import { pending, whitePeace, termsError, leverage, detained } from "./war.ts";
const yes = () => 0,
  no = () => 0.999;
const sample = () =>
  decode(
    readFileSync(
      new URL("./fixtures/v16-captives.json", import.meta.url),
      "utf8",
    ),
  );
function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(s))), s);
}
test("忠诚、声望、战势决定招降概率。拒降后等待十日，离线读档不重置", () => {
  const s = sample(),
    w = s.conflicts[0],
    o = s.officers[23];
  const before = recruitChance(s, w, 23);
  o.loyal -= 35;
  assert.ok(recruitChance(s, w, 23) > before);
  const after = recruitChance(s, w, 23);
  s.glory += 20;
  assert.ok(recruitChance(s, w, 23) > after);
  assert.equal(disposeOfficer(s, 0, 23, true, no), "");
  assert.ok(detained(s, 23) && !o.hired);
  assert.equal(w.generals[0].retry, 10);
  s.day = 9;
  const g = migrate(s);
  assert.ok(disposeOfficer(g, 0, 23, true, yes));
  assert.ok(detained(g, 23));
  g.day++;
  assert.equal(disposeOfficer(g, 0, 23, true, yes), "");
  assert.ok(available(g, 23));
  assert.equal(g.officers[23].loyal, 55);
  verify(g);
});
test("被俘不能再领军、受赏或任职，赎金不足无损，赎回只付一次", () => {
  const s = sample(),
    cost = ransom(s, 1);
  assert.ok(!available(s, 1) && captor(s, 1));
  assert.ok(council(s, "赏赐", 1));
  assert.ok(start(s, 4, 1, 4500, 3));
  assert.ok(
    issueZone(s, { ...district(0, s), chief: 1, deputy: -1, giveTo: -1 }),
  );
  s.money = cost - 1;
  const before = structuredClone(s);
  assert.ok(recoverOfficer(s, 0, 0, "赎回"));
  assert.deepEqual(s, before);
  s.money++;
  assert.equal(recoverOfficer(s, 0, 0, "赎回"), "");
  assert.equal(s.money, 0);
  assert.equal(s.conflicts[0].captives[0].paid, cost);
  assert.ok(recoverOfficer(s, 0, 0, "赎回"));
  assert.ok(available(s, 1));
  verify(s);
});
test("谈判消耗政令，失败冷却和拒降互不影响。成功免费归队", () => {
  const s = sample(),
    money = s.money;
  s.points = 0;
  assert.ok(recoverOfficer(s, 0, 0, "谈判", -1, yes));
  s.points = 2;
  assert.equal(recoverOfficer(s, 0, 0, "谈判", -1, no), "");
  assert.ok(recoverOfficer(s, 0, 0, "谈判", -1, yes));
  assert.equal(s.points, 1);
  assert.ok(captor(s, 1));
  verify(s);
  s.day += 10;
  assert.equal(recoverOfficer(s, 0, 0, "谈判", -1, yes), "");
  assert.equal(s.points, 0);
  assert.equal(s.money, money);
  assert.ok(available(s, 1));
  verify(s);
});
test("跨国换俘无效，拒降或谈判失败后仍可换俘，双方仅释放一次", () => {
  const s = sample();
  start(s, 5, 4, 10000, 3);
  finish(s, "大捷", s.fronts[0]);
  const foreign = s.conflicts[1].generals[0].id;
  assert.ok(recoverOfficer(s, 0, 0, "换俘", foreign));
  assert.equal(disposeOfficer(s, 0, 23, true, no), "");
  assert.equal(recoverOfficer(s, 0, 0, "谈判", -1, no), "");
  const money = s.money;
  assert.equal(recoverOfficer(s, 0, 0, "换俘", 23), "");
  assert.ok(!detained(s, 23) && available(s, 1) && detained(s, foreign));
  assert.ok(!available(s, 23));
  assert.ok(disposeOfficer(s, 0, 23, true, yes));
  assert.ok(recoverOfficer(s, 0, 0, "赎回"));
  assert.equal(s.money, money);
  verify(s);
});
test("和约放还会占用谈判额度，签约只扣约定赔款，未写入条款则停战后仍可营救", () => {
  const s = sample(),
    w = s.conflicts[0],
    money = s.money;
  const offer = { ...whitePeace(), cash: leverage(s, w).allowance };
  assert.equal(termsError(s, w, offer), "");
  assert.ok(termsError(s, w, { ...offer, returnAll: true }));
  const backup = structuredClone(s);
  const cash = offer.cash - treatyCost(s, 1);
  assert.equal(settleWar(s, 1, { ...offer, cash, returnAll: true }), "");
  assert.ok(available(s, 1));
  assert.equal(s.money, money + cash);
  assert.equal(w.captives[0].method, "和约");
  verify(s);
  assert.equal(settleWar(backup, 1, offer), "");
  assert.ok(!available(backup, 1) && pending(backup.conflicts[0]));
  assert.equal(recoverOfficer(backup, 0, 0, "赎回"), "");
  verify(backup);
});
test("灭国可解救前次战争在押人员，不影响其他势力", () => {
  const s = sample();
  assert.equal(settleWar(s, 1, { ...whitePeace(), cash: -6000 }), "");
  s.truce[1] = 0;
  for (const [i, c] of s.cities.entries())
    if (c.owner === 1 && i !== 4) c.owner = 2;
  assert.equal(start(s, 4, 4, 6000, 3), "");
  finish(s, "大捷", s.fronts[0]);
  assert.equal(s.conflicts[1].result, "攻灭");
  assert.equal(s.conflicts[0].captives[0].method, "获救");
  assert.equal(heldBy(s, 1).length, 0);
  assert.ok(available(s, 1));
  verify(s);
});
for (const [id, roll] of [
  [1, 0],
  [2, 0.26],
  [3, 0.51],
  [4, 0.76],
])
  test("多将军团被俘后依序接掌，保留其余人员和兵力 · " + id, () => {
    const s = zhouCampaign(),
      total = totalArmy(s);
    assert.equal(
      start(s, 4, 1, 8000, 0, false, 2, JOINT, "会齐再战", {
        name: "北伐",
        deputies: [2, 3],
        generals: [4],
      }),
      "",
    );
    advance(s, 4);
    const b = s.battle!;
    b.ours = [500, 500, 500];
    let first = true;
    finish(s, "败退", b, () => {
      if (!first) return roll;
      first = false;
      return 0;
    });
    assert.ok(captor(s, id));
    assert.equal(totalArmy(s), total - 6500);
    assert.deepEqual(
      leaders(s.legions[0]),
      [1, 2, 3, 4].filter((i) => i !== id),
    );
    verify(s);
    closeBattle(s);
    verify(s);
  });
test("独将被擒余部保留待任命，未被擒则保留军团，主动撤军和赵匡胤不判被俘", () => {
  for (const [id, decision, result] of [
    [1, yes, "败退"],
    [1, no, "败退"],
    [1, yes, "撤军"],
    [0, yes, "败退"],
  ] as const) {
    const s = zhouCampaign();
    start(s, 4, id, 8000, 0);
    advance(s, 4);
    s.battle!.ours = [500, 500, 500];
    finish(s, result, s.battle!, decision);
    const taken = id === 1 && result === "败退" && decision === yes;
    assert.equal(!!captor(s, id), taken);
    assert.equal(s.legions.length, 1);
    assert.equal(s.legions[0].leader, taken ? -1 : id);
    assert.equal(totalArmy(s), 273500);
    verify(s);
  }
});
test("军区主将守城被俘，副将接任，守城战报可以存取", () => {
  const s = zhouCampaign();
  assert.equal(
    issueZone(s, { ...district(2, s), chief: 1, deputy: 2, giveTo: -1 }),
    "",
  );
  declareWar(s, 1);
  s.event = "边关急报";
  s.raidOwner = 1;
  s.ambush = 2;
  assert.equal(choose(s, 3), "");
  s.battle!.ours = [100, 100, 100];
  finish(s, "败退", s.battle!, yes);
  assert.equal(district(2, s).chief, 2);
  assert.equal(district(2, s).deputy, -1);
  assert.ok(captor(s, 1));
  verify(s);
});
test("旧俘册不补判我将被俘，导入拒绝重复、同时任职、虚假换俘和超长冷却", () => {
  const old = decode(
    readFileSync(
      new URL("./fixtures/v15-command.json", import.meta.url),
      "utf8",
    ),
  );
  assert.deepEqual(old.conflicts[0].captives, []);
  assert.ok(detained(old, 23));
  verify(old);
  for (const breakIt of [
    (s: Game) => {
      const w = s.conflicts[0];
      w.defeats++;
      w.captives.push({ ...w.captives[0] });
    },
    (s: Game) => {
      s.legions[0].leader = 1;
    },
    (s: Game) => {
      s.conflicts[0].generals[0].action = "交换";
    },
    (s: Game) => {
      s.conflicts[0].generals[0].retry = 99;
    },
  ]) {
    const g = sample();
    breakIt(g);
    assert.ok(!valid(g));
    assert.throws(() => migrate(g));
  }
});
