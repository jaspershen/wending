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
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  zhouCampaign,
  valid,
  advance,
  start,
  JOINT,
  finish,
  closeBattle,
  tick,
  totalArmy,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { appoint, profile } from "./civil.ts";
import { issuePatent, rankOf } from "./patents.ts";
import { change, link } from "./careers.ts";
import {
  adjudicate,
  newPolitics,
  politicsDay,
  courtier,
  alignments,
  hearing,
  summon,
} from "./politics.ts";
import { warCouncil, approve, preview } from "./special.ts";
import { nominate, opinions } from "./debate.ts";
const raw = (name: string) =>
  readFileSync(
    new URL("./fixtures/" + name + ".json", import.meta.url),
    "utf8",
  );
function setup() {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.nextRaid = 600;
  s.grain = 500000;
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
test("V42 迁移只增加空白朝局，不追溯任期、不补造弹章", () => {
  const json = raw("v42-patents"),
    s = decode(json);
  assert.deepEqual(s, {
    ...withGovernors(JSON.parse(json)),
    version: 66,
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
  });
  const before = structuredClone(s);
  const { people, groups } = alignments(s);
  assert.equal(groups.length, 7);
  assert.equal(people.filter((x) => x.name === "赵普").length, 1);
  assert.equal(courtier(s, "赵普").months, 0);
  assert.deepEqual(s, before);
  verify(s);
});
test("派系随任职变动，被俘不计权势，归附及亲缘有独立归属", () => {
  const s = setup();
  assert.equal(courtier(s, "石守信").side, 2);
  assert.equal(courtier(s, "赵光义").side, 4);
  assert.equal(courtier(s, "高怀德").side, 5);
  s.zones[0].chief = 1;
  assert.equal(courtier(s, "石守信").side, 3);
  s.zones[0].chief = -1;
  assert.equal(issuePatent(s, "石守信", "授印", "招讨使"), "");
  assert.equal(start(s, 4, 1, 8000, 0, false, 3, JOINT), "");
  assert.equal(courtier(s, "石守信").forces, 8000);
  advance(s, 4);
  const b = s.battle!;
  tick(s, b);
  b.ours = [500, 500, 500];
  finish(s, "败退", b, () => 0);
  closeBattle(s);
  assert.ok(!alignments(s).people.some((p) => p.name === "石守信"));
  verify(s);
  s.officers[23].hired = true;
  assert.equal(courtier(s, "杨业").side, 6);
});
test("宰相按交情荐将，改议重新表态，预览和无效军令不改朝局", () => {
  const s = setup();
  assert.equal(appoint(s, "宰相", "赵普"), "");
  assert.equal(nominate(s, "宰相", [1, 5]), 5);
  change(s, 4, 1, 30, "同袍");
  change(s, 4, 5, -21, "旧怨");
  const before = structuredClone(s);
  const plan = warCouncil(s, 4, false).options[1].order;
  assert.equal(plan.kind, "攻取");
  if (plan.kind !== "攻取") throw Error("军令类型");
  assert.equal(plan.leader, 1);
  assert.equal(preview(s, plan).error, "");
  const vote = (leader: number) =>
    opinions(s, { ...plan, leader }).find((v) => v.name === "赵普")!;
  assert.equal(vote(1).yes, true);
  assert.equal(vote(5).yes, false);
  assert.ok(approve(s, { ...plan, count: 0 }, "宰相", true));
  assert.deepEqual(s, before);
  assert.equal(approve(s, { ...plan, leader: 5 }, "宰相", true), "");
  assert.equal(s.fronts[0].leader, 5);
  assert.equal(s.politics.favor[1], -2);
  assert.equal(s.officers[4].loyal, before.officers[4].loyal - 1);
  verify(s);
});
test("特别会议十日内多次采纳只计一次，未有政绩的文官亦可记忠诚", () => {
  const s = setup();
  assert.equal(appoint(s, "三司使", "王溥"), "");
  const old = profile(s, "王溥").loyal;
  for (let i = 0; i < 2; i++)
    assert.equal(approve(s, { kind: "购粮", count: 100 }, "三司使", false), "");
  assert.equal(profile(s, "王溥").loyal, old - 1);
  assert.equal(rankOf(s, "王溥").merit, 0);
  assert.equal(s.politics.history.length, 1);
  verify(s);
  through(s, 10);
  assert.equal(approve(s, { kind: "购粮", count: 100 }, "三司使", false), "");
  assert.equal(profile(s, "王溥").loyal, old - 2);
  verify(s);
});
test("军职、官爵与朋党积累权势，月初主动弹劾，重复结算不重记任期", () => {
  const s = setup();
  const name = "石守信";
  s.officers[1].merit = 12;
  for (const a of ["封官", "封官", "加爵", "加爵", "加爵", "授印"] as const)
    assert.equal(issuePatent(s, name, a, "防御使"), "");
  change(s, 1, 2, 30, "同袍");
  change(s, 1, 3, 23, "同袍");
  assert.equal(courtier(s, name).network, 10);
  through(s, 30);
  assert.equal(s.politics.petition?.target, name);
  assert.equal(courtier(s, name).months, 1);
  const before = structuredClone(s);
  politicsDay(s);
  assert.deepEqual(s, before);
  const n = totalArmy(s);
  assert.equal(adjudicate(s, 30, "收印"), "");
  assert.equal(rankOf(s, name).seal, -1);
  assert.equal(totalArmy(s), n);
  assert.ok(!s.ending);
  through(s, 60);
  assert.equal(s.politics.petition, null);
  verify(s);
});
test("宿怨可以触发失实弹章，查证前不可昭雪，改派后证据仍取立案时", () => {
  const s = setup();
  change(s, 1, 4, -25, "争功");
  through(s, 30);
  const q = s.politics.petition!;
  assert.equal(q.relation, -25);
  assert.ok(q.score < 55);
  assert.ok(adjudicate(s, 30, "昭雪"));
  assert.equal(adjudicate(s, 30, "查证"), "");
  const before = structuredClone(s);
  assert.ok(adjudicate(s, 30, "查证"));
  assert.deepEqual(s, before);
  s.zones[0].chief = 1;
  through(s, 34);
  assert.ok(hearing(s, "昭雪"));
  const g = decode(JSON.stringify(s));
  through(g, 35);
  assert.equal(g.politics.petition?.score, q.score);
  assert.ok(hearing(g, "监察"));
  const glory = g.glory;
  assert.equal(adjudicate(g, 30, "昭雪"), "");
  assert.equal(g.glory, Math.min(100, glory + 1));
  assert.ok(adjudicate(g, 30, "昭雪"));
  verify(g);
});
test("查证中的旧局按日呈报，监察九十日不罢相、不削爵", () => {
  const s = decode(raw("v43-politics"));
  assert.equal(s.politics.petition!.due, 185);
  through(s, 185);
  assert.ok(s.politics.petition!.notified);
  const old = courtier(s, "赵普");
  assert.equal(adjudicate(s, 180, "监察"), "");
  const now = courtier(s, "赵普");
  assert.equal(now.weight, old.weight - 18);
  assert.equal(now.post, old.post);
  assert.equal(now.title, old.title);
  assert.equal(now.until, 275);
  verify(s);
  s.day = 275;
  politicsDay(s);
  assert.equal(courtier(s, "赵普").until, 0);
});
test("罢免、降官与驳回分别影响任职、品级、忠诚和关系，过期裁决无效", () => {
  for (const act of ["罢职", "降官", "驳回"] as const) {
    const s = decode(raw("v43-politics"));
    const old = rankOf(s, "赵普");
    const points = s.points;
    assert.ok(adjudicate(s, 179, act));
    assert.equal(adjudicate(s, 180, act), "");
    assert.equal(s.points, points - 1);
    const now = rankOf(s, "赵普");
    assert.equal(now.post, act === "罢职" ? "" : old.post);
    assert.equal(now.office, act === "降官" ? old.office - 1 : old.office);
    assert.equal(link(s, 1, 4)?.score, -6);
    assert.equal(s.politics.petition, null);
    verify(s);
  }
});
test("指定人物察议、召见和调和有独立冷却，库银不足不扣政令", () => {
  const s = setup();
  const name = "石守信";
  assert.equal(summon(s, name, false), "");
  assert.ok(summon(s, "赵光义", false));
  assert.equal(summon(s, name, true), "");
  const q = s.politics.petition!;
  assert.ok(summon(s, q.accuser, true));
  const points = s.points;
  s.money = 200;
  assert.ok(adjudicate(s, 0, "调和"));
  assert.equal(s.points, points);
  s.money = 500;
  assert.equal(adjudicate(s, 0, "调和"), "");
  assert.equal(s.money, 0);
  const i = s.officers.findIndex((o) => o.id === q.accuser);
  assert.equal(link(s, i, 1)?.score, 15);
  assert.ok(summon(s, q.accuser, true));
  verify(s);
});
test("逾期或当事人离任自动存案，证据不足直接申饬损声望", () => {
  const s = setup();
  assert.equal(summon(s, "石守信", true), "");
  const g = structuredClone(s),
    glory = g.glory;
  assert.equal(adjudicate(g, 0, "申饬"), "");
  assert.equal(g.glory, glory - 3);
  through(s, 30);
  assert.equal(s.politics.petition, null);
  assert.match(s.politics.history[0].text, /未决/);
  verify(s);
  const t = setup();
  assert.equal(appoint(t, "宰相", "王溥"), "");
  assert.equal(summon(t, "王溥", true), "");
  assert.equal(appoint(t, "宰相", ""), "");
  assert.ok(adjudicate(t, 0, "申饬"));
  through(t, 1);
  assert.equal(t.politics.petition, null);
  verify(t);
});
test("拒绝伪造派系、重复任期、错期查证与自我弹劾", () => {
  for (const bad of [
    (s: Game) => (s.politics.favor[2] = 21),
    (s: Game) => s.politics.terms.push(s.politics.terms[0]),
    (s: Game) => (s.politics.petition!.notified = true),
    (s: Game) => (s.politics.petition!.accuser = s.politics.petition!.target),
    (s: Game) => s.politics.monitors.push({ name: "赵普", until: s.day }),
  ]) {
    const s = decode(raw("v43-politics"));
    bad(s);
    assert.ok(!valid(s));
    assert.throws(() => decode(JSON.stringify(s)));
  }
});
