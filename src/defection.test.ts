import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  advance,
  available,
  choose,
  closeBattle,
  council,
  disposeOfficer,
  finish,
  zhouCampaign,
  recoverOfficer,
  settleWar,
  start,
  tick,
  valid,
  type Game,
} from "./game.ts";
import {
  captor,
  defectionChance,
  defectorRealm,
  heldBy,
  prestige,
} from "./captivity.ts";
import {
  detained,
  foreignStaff,
  rivalFor,
  service,
  unemployed,
} from "./command.ts";
import { courtPeople, posting } from "./people.ts";
import { decode, migrate } from "./migration.ts";
import { whitePeace } from "./war.ts";

const accept = () => 0,
  refuse = () => 0.999;
const source = readFileSync(
  new URL("./fixtures/v16-captives.json", import.meta.url),
  "utf8",
);
function setup() {
  const s = decode(source);
  s.story = 3;
  s.nextRaid = 100;
  return s;
}
function through(s: Game, day: number, random: () => number = accept) {
  while (s.day < day) {
    const old = s.day;
    advance(s, day - old, random);
    assert.ok(s.day > old);
  }
}
function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
}
test("旧俘册从升级日保留完整的十日营救期，提前赎回不会再被劝降", () => {
  const raw = JSON.parse(source);
  raw.day = 41;
  raw.story = 3;
  raw.nextRaid = 100;
  const s = migrate(raw);
  const p = s.conflicts[0].captives[0];
  assert.equal(p.offerDay, 51);
  through(s, 50);
  assert.ok(captor(s, 1));
  assert.equal(recoverOfficer(s, 0, 0, "赎回"), "");
  through(s, 55);
  assert.ok(available(s, 1));
  assert.equal(defectorRealm(s, 1), undefined);
  verify(s);
});
test("君主声望、原主声望、忠诚及羁押时间共同影响风险，敌君被俘则暂停", () => {
  const s = setup(),
    w = s.conflicts[0],
    p = w.captives[0];
  const odds = () => defectionChance(s, 1, p);
  s.officers[1].loyal = 60;
  const old = odds(),
    rating = prestige(s, 1);
  w.defeats += 3;
  assert.ok(prestige(s, 1) > rating && odds() > old);
  const increased = odds();
  s.glory += 20;
  assert.ok(odds() < increased);
  s.officers[1].loyal = 97;
  assert.ok(odds() < old);
  s.officers[1].loyal = 60;
  const shorter = odds();
  p.offerDay = 30;
  assert.ok(odds() > shorter);
  p.offerDay = 10;
  w.court.push({ city: 3, day: 0, force: 100, escape: -1 });
  assert.equal(odds(), 0);
  through(s, 11);
  assert.ok(captor(s, 1));
});
test("拒绝后每隔二十日再劝，读档不重掷，投敌后不能营救或直接招揽", () => {
  const s = setup();
  through(s, 10, refuse);
  assert.match(s.reports[0], /石守信拒绝/);
  assert.equal(s.conflicts[0].captives[0].offerDay, 30);
  const g = migrate(s);
  through(g, 29);
  assert.ok(captor(g, 1));
  through(g, 30);
  assert.equal(service(g, 1), 1);
  assert.equal(g.officers[1].loyal, 55);
  assert.equal(heldBy(g, 1).length, 0);
  assert.ok(!available(g, 1) && !unemployed(g, 1));
  assert.ok(council(g, "招揽", 1));
  for (const action of ["谈判", "换俘", "赎回"] as const)
    assert.ok(recoverOfficer(g, 0, 0, action, 23, accept));
  assert.ok(detained(g, 23));
  assert.equal(posting(g, 1), "河东军区主将");
  assert.ok(courtPeople(g, 1).names.includes("石守信"));
  assert.ok(g.reports.some((r) => r.includes("已改投北汉")));
  verify(g);
});
test("实际边关来袭由旧将带兵，可再俘并招回，原国不再派他作战", () => {
  const s = setup();
  s.difficulty = 0;
  s.nextRaid = 21; // The defection must precede the enemy muster on day 11.
  through(s, 21);
  assert.equal(s.event, "边关急报");
  assert.equal(s.raidOwner, 1);
  assert.equal(choose(s, 0), "");
  if (s.rescues.length) through(s, s.rescues[0].arrival);
  assert.equal(s.battle!.rival, "石守信");
  assert.notEqual(rivalFor(s, 1, 4), "石守信");
  verify(s);
  while (!s.battle!.outcome) tick(s);
  assert.equal(s.battle!.outcome, "大捷");
  assert.ok(detained(s, 1));
  verify(s);
  closeBattle(s);
  assert.equal(disposeOfficer(s, 0, 1, true, accept), "");
  assert.equal(defectorRealm(s, 1), undefined);
  assert.ok(available(s, 1));
  assert.ok(!foreignStaff(s, 1).some((o) => o.id === 1));
  assert.ok(!courtPeople(s, 1).names.includes("石守信"));
  assert.equal(s.conflicts[0].captives[0].returned, true);
  verify(s);
});
test("原属北汉的降将再次改投北汉，同一战争内能再次被俘并单独处置", () => {
  const s = zhouCampaign();
  s.story = 3;
  assert.equal(start(s, 4, 1, 8000, 3), "");
  finish(s, "大捷", s.fronts[0]);
  assert.equal(disposeOfficer(s, 0, 23, true, accept), "");
  assert.equal(start(s, 3, 23, 5000, 3), "");
  const b = s.fronts[0];
  b.ours = [300, 500, 200];
  finish(s, "败退", b, accept);
  through(s, 10);
  const w = s.conflicts[0];
  assert.equal(w.generals[0].action, "转投");
  assert.equal(service(s, 23), 1);
  assert.equal(foreignStaff(s, 1).filter((x) => x.id === 23).length, 1);
  verify(s);
  assert.equal(start(s, 3, 3, 8500, 3), "");
  assert.equal(s.fronts[0].rival, "杨业");
  finish(s, "大捷", s.fronts[0]);
  verify(s);
  assert.equal(disposeOfficer(s, 0, 23, true, accept), "");
  assert.deepEqual(
    w.generals.map((a) => a.action),
    ["转投", "收编"],
  );
  assert.ok(available(s, 23));
  verify(s);
});
test("跨国改投后只在新君麾下作战，投敌后灭国进入敌俘册，不按我将放还", () => {
  const s = zhouCampaign();
  s.story = 3;
  start(s, 4, 1, 8000, 3);
  finish(s, "大捷", s.fronts[0]);
  disposeOfficer(s, 0, 23, true, accept);
  start(s, 5, 23, 5500, 3);
  const b = s.fronts[0];
  b.ours = [300, 500, 200];
  finish(s, "败退", b, accept);
  through(s, 10);
  assert.equal(service(s, 23), 2);
  assert.notEqual(rivalFor(s, 1, 3), "杨业");
  assert.equal(rivalFor(s, 2, 5), "杨业");
  verify(s);
  for (const [i, c] of s.cities.entries())
    if (c.owner === 2 && i !== 5) c.owner = 1;
  start(s, 5, 2, 9500, 3);
  finish(s, "大捷", s.fronts[0]);
  assert.ok(detained(s, 23) && !s.officers[23].hired);
  assert.equal(s.conflicts[1].captives[0].method, "投敌");
  verify(s);
});
test("签约未放还时仍可被劝降，已放还则不再劝降", () => {
  for (const returnAll of [false, true]) {
    const s = setup();
    assert.equal(
      settleWar(s, 1, { ...whitePeace(), cash: -5500, returnAll }),
      "",
    );
    through(s, 10);
    assert.equal(service(s, 1), returnAll ? s.side : 1);
    verify(s);
  }
});
test("拒绝无效归属以及重复投敌记录", () => {
  const s = setup();
  through(s, 10);
  for (const breakIt of [
    (g: Game) => {
      g.conflicts[0].generals[0].action = "转投";
    },
    (g: Game) => {
      g.officers[1].hired = true;
    },
    (g: Game) => {
      g.conflicts[0].captives[0].offerDay = g.day + 1;
    },
    (g: Game) => {
      const w = g.conflicts[0];
      w.defeats++;
      w.captives.push({ ...w.captives[0] });
    },
  ]) {
    const g = structuredClone(s);
    breakIt(g);
    assert.throws(() => migrate(g));
  }
});
