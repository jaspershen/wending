import { newRivals } from "./doctrine.ts";
import { newSurvey } from "./overview.ts";
import { newArsenal } from "./arsenal.ts";
import { newLeague } from "./league.ts";
import { newSchisms } from "./schism-state.ts";
import { newForeign } from "./foreign-state.ts";
import { newAnnals } from "./annals.ts";
import { withGovernors } from "./legacy-roster.ts";
import { newAuthority } from "./authority.ts";
import { newRevenue } from "./revenue.ts";
import { newRecovery } from "./recovery.ts";
import { newFiscal } from "./accounts.ts";
import { newPolitics } from "./politics.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  zhouCampaign,
  council,
  advance,
  valid,
  check,
  finish,
  closeBattle,
  recoverOfficer,
  JOINT,
  start,
  tick,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { at, appoint, decree, policies, profile, governance } from "./civil.ts";
import { fieldBonus, edict } from "./careers.ts";
import { collectTax, forecast } from "./finance.ts";
import {
  issuePatent,
  rankOf,
  register,
  commissionBonus,
  newPatents,
  settleStipends,
  stipend,
  proposal,
} from "./patents.ts";
const raw = (name: string) =>
  readFileSync(
    new URL("./fixtures/" + name + ".json", import.meta.url),
    "utf8",
  );
function setup() {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.nextRaid = 400;
  s.grain = 100000;
  s.money = 50000;
  return s;
}
function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(decode(JSON.stringify(s)), s);
}
function through(s: Game, day: number) {
  while (s.day < day) {
    const old = s.day;
    advance(s, 1, () => 0.98);
    assert.equal(s.day, old + 1);
    assert.ok(valid(s));
  }
}
function ennoble(s: Game, i = 1) {
  s.officers[i].merit = 3;
  assert.equal(council(s, "加爵", i), "");
}
test("V41 旧官爵、师徒、行军与忠诚原样迁移，不追扣官俸", () => {
  const old = JSON.parse(raw("v41-careers"));
  const o = old.officers[3];
  o.merit = 4;
  Object.assign(o.honors, { office: 2, title: 1, credited: 4 });
  const s = decode(JSON.stringify(old));
  assert.deepEqual(s, {
    ...withGovernors(old),
    version: 69,
    schisms: newSchisms(),
    league: newLeague(),
    arsenal: newArsenal(),
    survey: newSurvey(),
    rivals: newRivals(),
    foreign: newForeign(),
    annals: newAnnals(),
    authority: newAuthority(),
    startDay: 0,
    revenue: newRevenue(),
    rescues: [],
    recovery: newRecovery(),
    fiscal: newFiscal(),
    politics: newPolitics(),
    patents: newPatents(),
  });
  assert.equal(stipend(s).total, 34);
  verify(s);
});
test("任免军职不改军区，军印只在本人为主将且战场相符时生效", () => {
  const s = setup();
  s.zones[0].chief = 1;
  assert.equal(issuePatent(s, "石守信", "授印", "防御使"), "");
  assert.equal(commissionBonus(s, 1, 4).guard, 8);
  assert.equal(commissionBonus(s, 1, 0).guard, 0);
  const prior = structuredClone(s);
  assert.ok(issuePatent(s, "王审琦", "授印", "防御使"));
  assert.ok(issuePatent(s, "石守信", "授印", "招讨使"));
  assert.ok(issuePatent(s, "石守信", "授印", "不存在"));
  assert.deepEqual(s, prior);
  assert.equal(issuePatent(s, "石守信", "收印"), "");
  assert.equal(s.zones[0].chief, 1);
  assert.equal(stipend(s).total, 0);
  assert.equal(issuePatent(s, "王审琦", "授印", "招讨使"), "");
  s.officers[2].merit = 1;
  assert.equal(council(s, "封官", 2), "");
  assert.equal(start(s, 4, 2, 8000, 0, false, 3, JOINT), "");
  advance(s, 4);
  const b = s.battle!;
  assert.equal(fieldBonus(s, b).commission.attack, 1);
  assert.equal(fieldBonus(s, { ...b, phase: 1 }).commission.attack, 9);
  assert.equal(
    fieldBonus(s, { ...b, phase: 1, leader: 3, deputy: 2 }).commission.attack,
    0,
  );
  verify(s);
});
test("政绩只随实际施政增加，兼任人物转任不重计功、不重领俸", () => {
  const s = setup();
  assert.equal(
    decree(s, { policy: policies[0], budget: 300, term: 0, auto: true }, true),
    "",
  );
  const chief = at(s, "宰相")!.name;
  assert.equal(chief, "赵普");
  assert.ok(issuePatent(s, chief, "授印", "招讨使"));
  through(s, 30);
  governance(s);
  assert.equal(rankOf(s, chief).merit, 1);
  const waiting = s.civil.posts.find(
    (p) => p.last < 0 && s.cities.some((c) => c.id === p.seat),
  )!;
  assert.equal(rankOf(s, waiting.name).merit, 0);
  const before = profile(s, chief);
  assert.equal(issuePatent(s, chief, "封官"), "");
  assert.equal(profile(s, chief).politics, before.politics + 2);
  assert.equal(register(s).filter((n) => n === chief).length, 1);
  assert.equal(stipend(s).total, 12);
  assert.equal(s.officers[4].merit, 0);
  assert.equal(appoint(s, "宰相", ""), "");
  assert.equal(rankOf(s, chief).office, 1);
  assert.equal(issuePatent(s, chief, "授印", "招讨使"), "");
  assert.ok(appoint(s, "宰相", chief));
  verify(s);
});
test("非武将文官晋封、卸任、复任均沿用本人档案，不污染别局", () => {
  const s = decode(raw("v42-patents")),
    other = setup(),
    name = "王溥";
  const seat = s.civil.posts.find((p) => p.name === name)!.seat;
  const before = profile(other, name);
  assert.equal(issuePatent(s, name, "封官"), "");
  assert.equal(issuePatent(s, name, "加爵"), "");
  assert.equal(rankOf(s, name).salary, 22);
  assert.equal(profile(s, name).loyal, 100);
  assert.deepEqual(profile(other, name), before);
  assert.equal(appoint(s, seat, ""), "");
  assert.equal(rankOf(s, name).salary, 0);
  assert.ok(issuePatent(s, name, "削爵"));
  assert.equal(appoint(s, seat, name), "");
  assert.equal(rankOf(s, name).salary, 22);
  verify(s);
});
test("封邑不改变州权，足额发俸增忠，免税无分成，重复结算无效", () => {
  const s = setup(),
    o = s.officers[1],
    town = s.cities[0];
  ennoble(s);
  o.loyal = 60;
  const before = structuredClone(town);
  assert.equal(issuePatent(s, o.id, "赐邑", town.id), "");
  assert.deepEqual(town, before);
  const share = Math.floor(forecast(s, town).due / 20);
  assert.ok(share > 0);
  assert.equal(stipend(s).fiefs, share);
  through(s, 30);
  assert.equal(s.patents.paid, 10 + share);
  assert.equal(o.loyal, 62);
  const g = decode(JSON.stringify(s));
  settleStipends(g);
  assert.deepEqual(g, s);
  town.taxOrder = "免征";
  assert.equal(stipend(s).fiefs, 0);
  through(s, 60);
  assert.equal(s.patents.paid, 10);
  assert.equal(o.loyal, 62);
  verify(s);
});
test("封邑不能重授，降爵同步更新月支，削尽自动收邑，州城失守亦收回", () => {
  const s = setup();
  ennoble(s);
  ennoble(s, 2);
  assert.equal(issuePatent(s, "石守信", "赐邑", "洛阳"), "");
  assert.ok(issuePatent(s, "石守信", "赐邑", "开封"));
  assert.ok(issuePatent(s, "王审琦", "赐邑", "洛阳"));
  assert.ok(issuePatent(s, "王审琦", "赐邑", "辽州"));
  s.officers[1].merit = 6;
  const before = stipend(s).total;
  const diff = proposal(s, "石守信", "加爵").monthly;
  assert.equal(council(s, "加爵", 1), "");
  assert.equal(stipend(s).total, before + diff);
  assert.equal(issuePatent(s, "石守信", "削爵"), "");
  assert.equal(stipend(s).total, before);
  assert.equal(issuePatent(s, "石守信", "削爵"), "");
  assert.equal(s.patents.fiefs.length, 0);
  assert.equal(issuePatent(s, "王审琦", "赐邑", "洛阳"), "");
  s.cities[1].owner = 1;
  check(s);
  assert.equal(s.patents.fiefs.length, 0);
  assert.equal(rankOf(s, "王审琦").title, 1);
  verify(s);
});
test("缺俸只扣一次忠诚，库银不为负，空库降官可减支", () => {
  const s = setup();
  ennoble(s);
  const o = s.officers[1];
  assert.equal(council(s, "封官", 1), "");
  s.day = 30;
  collectTax(s);
  s.money = 4;
  const before = o.loyal;
  settleStipends(s);
  settleStipends(s);
  assert.equal(s.money, 0);
  assert.equal(s.patents.short, 18);
  assert.equal(o.loyal, before - 3);
  assert.equal(issuePatent(s, o.id, "降官"), "");
  assert.equal(stipend(s).total, 10);
  const g = structuredClone(s);
  assert.ok(issuePatent(s, o.id, "封官"));
  assert.deepEqual(g, s);
  verify(s);
});
test("被俘交还军印、暂停俸邑，赎回后不自动夺回军职", () => {
  const s = setup();
  ennoble(s);
  assert.equal(issuePatent(s, "石守信", "授印", "招讨使"), "");
  assert.equal(issuePatent(s, "石守信", "赐邑", "开封"), "");
  assert.equal(start(s, 4, 1, 8000, 0, false, 3, JOINT), "");
  advance(s, 4);
  const b = s.battle!;
  tick(s, b);
  b.ours = [500, 500, 500];
  finish(s, "败退", b, () => 0);
  closeBattle(s);
  assert.equal(stipend(s).total, 0);
  assert.equal(rankOf(s, "石守信").seal, -1);
  verify(s);
  assert.equal(issuePatent(s, "王审琦", "授印", "招讨使"), "");
  assert.equal(recoverOfficer(s, 0, 0, "赎回"), "");
  assert.equal(rankOf(s, "石守信").city, "开封");
  assert.equal(rankOf(s, "王审琦").seal, 1);
  verify(s);
});
test("致仕交还食邑与军印，复出保留原爵", () => {
  const s = setup(),
    i = 17,
    o = s.officers[i];
  o.hired = true;
  ennoble(s, i);
  assert.equal(issuePatent(s, o.id, "封官"), "");
  assert.equal(issuePatent(s, o.id, "授印", "水军都督"), "");
  assert.equal(issuePatent(s, o.id, "赐邑", "洛阳"), "");
  assert.equal(edict(s, "致仕", i), "");
  assert.equal(stipend(s).total, 0);
  assert.equal(s.patents.fiefs.length, 0);
  assert.equal(edict(s, "复出", i), "");
  assert.equal(stipend(s).total, 22);
  verify(s);
});
test("拒绝重复军印、重复封邑、双份文武官阶、伪造政绩及越期结算", () => {
  for (const corrupt of [
    (s: Game) => (s.patents.seals[1] = "石守信"),
    (s: Game) => s.patents.fiefs.push(s.patents.fiefs[0]),
    (s: Game) => (s.patents.civil.find((c) => c.name === "赵普")!.office = 1),
    (s: Game) => (s.patents.civil[0].merit = -1),
    (s: Game) => (s.patents.last = s.day + 30),
  ]) {
    const s = decode(raw("v42-patents"));
    corrupt(s);
    assert.ok(!valid(s));
    assert.throws(() => decode(JSON.stringify(s)));
  }
});
