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
import { newPatents } from "./patents.ts";
import { newCareers } from "./careers.ts";
import { newArms } from "./arms.ts";
import { newTheaters } from "./theaters.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  CENTRAL,
  delegate,
  finish,
  zhouCampaign,
  start,
  totalArmy,
  valid,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import {
  configure,
  inspectFronts,
  observe,
  standard,
  newDesk,
} from "./watch.ts";
import {
  councilAtFront,
  issueField,
  fieldPreview,
  type FieldOrder,
} from "./field-council.ts";
import { approve } from "./special.ts";
const file = (name: string) =>
  readFileSync(
    new URL("./fixtures/" + name + ".json", import.meta.url),
    "utf8",
  );
function load(s: Game) {
  assert.ok(valid(s));
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
function setup() {
  const s = zhouCampaign(1, 959);
  assert.equal(start(s, 4, 1, 8000, 3, false, -1, CENTRAL), "");
  assert.equal(start(s, 5, 2, 12000, 3, false, -1, CENTRAL), "");
  return s;
}
function order(s: Game, type: FieldOrder["action"]["type"]) {
  const o = councilAtFront(s, s.fronts[0])
    .options.map((a) => a.order)
    .find((o) => o.kind === "督战" && o.action.type === type);
  assert.ok(o?.kind === "督战");
  return o;
}
test("旧档保留使节与随军仓，默认不追发督报，拒读损坏的告警设置", () => {
  const raw = file("v37-envoy");
  assert.deepEqual(decode(raw), {
    ...withGovernors(JSON.parse(raw)),
    version: 59,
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
    careers: newCareers(),
    arms: newArms(),
    theaters: newTheaters(),
    desk: newDesk(),
  });
  const old = decode(file("v36-supply"));
  assert.equal(old.fronts[0].watch, undefined);
  load(old);
  for (const change of [
    (s: Game) => (s.fronts[0].watch!.last = s.day + 1),
    (s: Game) => (s.desk.entries[0].city = "失效"),
    (s: Game) => (s.desk.unread = 61),
    (s: Game) => (s.fronts[1].watch!.rules.interval = -1),
  ]) {
    const g = decode(file("v38-watch"));
    change(g);
    assert.equal(valid(g), false);
    assert.throws(() => decode(JSON.stringify(g)));
  }
});
test("全军默认只覆盖进攻，单路独立调整，定报暂停日期推进，读档不重复报送", () => {
  const s = zhouCampaign(1, 959);
  configure(s, null, { ...standard, interval: 3 });
  assert.equal(start(s, 5, 1, 6000, 3, false, -1, CENTRAL), "");
  assert.equal(start(s, 4, 2, 9000, 3, false, -1, CENTRAL), "");
  assert.equal(configure(s, 4, null), "");
  advance(s, 10, () => 0.9);
  assert.equal(s.day, 3);
  assert.equal(s.desk.entries.length, 1);
  assert.equal(s.desk.entries[0].city, "幽州");
  assert.equal(s.desk.entries[0].kind, "定报");
  const g = load(s);
  inspectFronts(g);
  assert.deepEqual(g, s);
  assert.equal(configure(g, null, null), "");
  assert.ok(g.fronts.every((f) => !f.watch));
});
test("营粮、士气和折损同时触警只报一次，好转后可再次告急", () => {
  const s = setup(),
    b = s.fronts[0];
  b.train!.auto = false;
  b.train!.stock = 0;
  configure(s, 4, { ...standard, interval: 0 });
  b.morale = 32;
  b.ours = b.ours.map((v) => Math.floor(v / 2));
  assert.equal(observe(s, b).flags, 7);
  inspectFronts(s);
  assert.equal(s.desk.unread, 1);
  const t = load(s);
  inspectFronts(t);
  assert.deepEqual(t, s);
  t.fronts[0].morale = 70;
  inspectFronts(t);
  t.fronts[0].morale = 35;
  inspectFronts(t);
  assert.equal(t.desk.unread, 2);
  assert.match(t.desk.entries[0].text, /^士气 35/);
  const g = setup();
  configure(g, 4, standard);
  g.fronts[0].train!.auto = false;
  g.fronts[0].train!.stock = 50;
  advance(g, 10);
  assert.equal(g.day, 1);
  assert.equal(g.desk.entries[0].kind, "告急");
  load(g);
});
test("前线会议预览不扣兵，改议增援按路程会师，另一战线不受影响", () => {
  const s = setup(),
    original = structuredClone(s),
    o = order(s, "增援");
  assert.ok(o.action.type === "增援");
  const amended: FieldOrder = {
    ...o,
    action: { ...o.action, count: 4200, local: false },
  };
  assert.equal(fieldPreview(s, amended).error, "");
  assert.deepEqual(s, original);
  assert.equal(approve(s, amended, "枢密使", true), "");
  assert.equal(totalArmy(s), totalArmy(original));
  assert.equal(s.grain, original.grain - 300);
  assert.equal(observe(s, s.fronts[0]).aid, 4200);
  assert.equal(s.fronts[0].start, 8000);
  assert.deepEqual(s.fronts[1], original.fronts[1]);
  const g = load(s);
  advance(g, 3);
  assert.equal(g.fronts[0].start, 12200);
  assert.equal(observe(g, g.fronts[0]).aid, 0);
  load(g);
});
test("军区急运和方略立即生效，重复下令不扣钱粮，撤军后旧令失效", () => {
  const s = setup(),
    before = totalArmy(s);
  configure(s, 4, standard);
  const o: FieldOrder = {
    ...order(s, "运粮"),
    action: { type: "运粮", local: true, load: 500 },
  };
  const money = s.money;
  assert.equal(issueField(s, o), "");
  assert.equal(s.money, money - 100);
  assert.equal(s.fronts[0].train?.convoy?.load, 500);
  const copy = load(s);
  assert.ok(issueField(s, o));
  assert.deepEqual(s, copy);
  assert.equal(
    issueField(s, { ...order(s, "方略"), action: { type: "方略", stance: 2 } }),
    "",
  );
  assert.equal(s.fronts[0].stance, 2);
  assert.equal(
    issueField(s, { ...order(s, "撤军"), action: { type: "撤军", dest: 0 } }),
    "",
  );
  assert.equal(s.legions[0].city, 0);
  assert.equal(s.legions[0].banner.id, o.banner);
  assert.equal(totalArmy(s), before);
  assert.equal(s.fronts.length, 1);
  assert.ok(s.desk.entries.some((e) => e.kind === "结报"));
  load(s);
  assert.equal(start(s, 4, 3, 3000, 3, false, -1, CENTRAL), "");
  const after = load(s);
  assert.ok(issueField(s, o));
  assert.deepEqual(s, after);
});
test("亲自指挥、转交主将与战后读档保留督战设置和结报", () => {
  const s = zhouCampaign(1, 959);
  configure(s, null, standard);
  assert.equal(start(s, 4, 1, 8000, 0, false, -1, CENTRAL), "");
  advance(s, 3);
  assert.ok(s.battle);
  const t = load(s);
  assert.equal(delegate(t), "");
  assert.ok(t.fronts[0].watch);
  finish(t, "大捷", t.fronts[0], () => 0.9);
  assert.equal(t.desk.entries[0].kind, "结报");
  assert.match(t.desk.entries[0].text, /大捷/);
  load(t);
});
