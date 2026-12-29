import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  advance,
  type Game,
  totalArmy,
  strength,
  transfer,
  musterPlan,
  reform,
  issueZone,
  valid,
  start,
  finish,
  available,
  selection,
  check,
} from "./game.ts";
import { decode } from "./migration.ts";
import { depot, district } from "./regions.ts";
import { rebelRealm } from "./command.ts";
import { collectTax, monthlyTax, forecast, assessment } from "./finance.ts";
import { ledger } from "./accounts.ts";
import {
  authority,
  standing,
  musterState,
  lordZone,
  lord,
  administration,
  rebellionRisk,
  strategyBonus,
} from "./authority.ts";
import {
  decreeMarch,
  decidePolicy,
  establish,
  nominations,
  partition,
  capitalDebate,
} from "./provinces.ts";
import { decideStory } from "./chronicle.ts";
import { availableGroups } from "./retirement.ts";

function setup() {
  const s = newCampaign(1, 959);
  s.nextRaid = 10000;
  return s;
}
function roundTrip(s: Game) {
  assert.ok(valid(s));
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
function pass(s: Game, n: number, roll = () => 0.99) {
  const end = s.day + n;
  while (s.day < end) {
    const before = s.day;
    advance(s, end - before, roll);
    assert.ok(s.day > before, "停在" + s.day + " " + s.event + " " + s.ending);
  }
  roundTrip(s);
}
test("开国四镇与军区共享将领和驻兵，禁军编制独立", () => {
  const s = setup();
  assert.equal(authority(s), 46);
  assert.deepEqual([0, 20, 21, 41, 61, 81, 100].map(standing), [
    "藩镇割据",
    "藩镇割据",
    "皇权薄弱",
    "初步集权",
    "中央集权",
    "皇权稳固",
    "皇权稳固",
  ]);
  assert.deepEqual(
    s.authority.marches.map((m) => [
      m.lord,
      lord(s, m)?.loyal,
      musterState(s, m),
    ]),
    [
      ["李筠", 35, "拒命"],
      ["李重进", 40, "迟调"],
      ["石守信", 90, "听调"],
      ["王彦超", 75, "听调"],
    ],
  );
  const m = s.authority.marches[0],
    z = lordZone(s, m)!,
    i = z.hub;
  assert.equal(strength(s, i), 0);
  assert.ok(transfer(s, i, 0, 1000));
  assert.match(musterPlan(s, 0, [{ source: i, count: 1000 }]).error, /拒命/);
  assert.equal(
    musterPlan(s, i, [{ source: i, count: 1000 }], 1000, true).error,
    "",
  );
  assert.equal(selection(s, 1, i).pool, 0);
  assert.ok(!availableGroups(s, 2).some((r) => r.site === "c" + i));
  assert.equal(totalArmy(s), 280000);
  assert.equal(available(s, z.chief), false);
  assert.ok(issueZone(s, { ...z, chief: -1, giveTo: 0 }));
  assert.ok(reform(s, { retire: [z.id], target: 0, split: [] }));
  assert.ok(
    issueZone(s, {
      id: -1,
      cities: [i],
      hub: i,
      chief: -1,
      deputy: -1,
      giveTo: 0,
      name: "绕道",
    }),
  );
  roundTrip(s);
});
test("迟调五日后解禁，二十日内可调，令满不会召回在途军队", () => {
  const s = setup(),
    m = s.authority.marches[1],
    i = lordZone(s, m)!.hub;
  assert.equal(decreeMarch(s, m.zone, "征调城防军"), "");
  assert.ok(decreeMarch(s, m.zone, "征调城防军"));
  pass(s, 4);
  assert.equal(strength(s, i), 0);
  pass(s, 1);
  assert.equal(strength(s, i), s.cities[i].guards);
  pass(s, 19);
  assert.equal(transfer(s, i, 0, 3000), "");
  pass(s, 1);
  assert.equal(strength(s, i), 0);
  assert.equal(totalArmy(s), 280000);
  assert.equal(s.moves.length, 1);
});
test("留税按州扣一次，收回财权不改百姓税率，镇库支出与朝廷实收分开", () => {
  const s = setup(),
    [m] = s.authority.marches,
    i = lordZone(s, m)!.hub,
    c = s.cities[i];
  assert.ok(forecast(s, c).due < assessment(c).due);
  const income = monthlyTax(s),
    before = s.money;
  s.day += 30;
  collectTax(s);
  collectTax(s);
  assert.equal(s.taxTotal, income);
  assert.equal(s.money, before + income);
  assert.equal(ledger(s).amounts.州税, income);
  assert.equal(m.treasury, Math.max(0, m.retained - 30));
  const rate = c.rate,
    prior = authority(s);
  assert.equal(decreeMarch(s, m.zone, "收回财权"), "");
  assert.equal(c.rate, rate);
  assert.equal(forecast(s, c).due, assessment(c).due);
  assert.ok(authority(s) > prior);
  s.day += 30;
  collectTax(s);
  assert.equal(m.retained, 0);
  roundTrip(s);
});
test("派监司和施政预算，抚慰降险，杯酒与调任释放真实军职", () => {
  const s = setup(),
    [m, , a, b] = s.authority.marches,
    i = lordZone(s, m)!.hub;
  const before = administration(s, i);
  s.fiscal.plan.caps.州政 = 500;
  const clone = structuredClone(s);
  assert.match(decreeMarch(s, m.zone, "派遣文官"), /预算/);
  assert.deepEqual(s, clone);
  s.fiscal.plan.caps.州政 = 600;
  assert.equal(decreeMarch(s, m.zone, "派遣文官"), "");
  assert.ok(administration(s, i) > before);
  assert.equal(ledger(s).amounts.州政, 600);
  assert.ok(decreeMarch(s, m.zone, "收回财权"));
  pass(s, 10);
  const risk = rebellionRisk(s, m);
  assert.equal(decreeMarch(s, m.zone, "抚慰藩镇"), "");
  assert.ok(rebellionRisk(s, m) < risk);
  const j = lordZone(s, a)!.chief,
    k = lordZone(s, b)!.chief;
  assert.equal(decreeMarch(s, a.zone, "调任入京"), "");
  assert.equal(decreeMarch(s, b.zone, "杯酒释兵权"), "");
  assert.ok(available(s, j) && available(s, k));
  assert.equal(s.authority.marches.length, 2);
  assert.equal(totalArmy(s), 280000);
  roundTrip(s);
});
test("分镇生成独立军区，大营和客军不重复，抽调受禁军上限与选拔名额限制", () => {
  const s = setup(),
    [m, , a] = s.authority.marches,
    z = lordZone(s, m)!,
    ids = partition(s, m),
    c = s.cities[z.hub];
  const n = Math.floor(c.guards / 3);
  c.guests = [{ home: 0, count: 2000 }];
  assert.equal(decreeMarch(s, m.zone, "分割军区"), "");
  const hub = depot(s, ids[0]);
  assert.notEqual(district(hub, s).id, z.id);
  assert.equal(s.cities[hub].guards, n);
  assert.equal(s.authority.marches.length, 4);
  assert.equal(totalArmy(s), 280000);
  assert.ok(decreeMarch(s, a.zone, "抽调精兵"));
  s.guardLimit += 1000;
  assert.equal(decreeMarch(s, a.zone, "抽调精兵"), "");
  assert.equal(s.regular, 51000);
  assert.equal(s.eliteUsed[1], 1000);
  assert.equal(totalArmy(s), 280000);
  pass(s, 10);
  assert.ok(decreeMarch(s, m.zone, "分割军区"));
});
test("武力削藩沿用平叛，俘获李筠一次，不能重复引发内战", () => {
  const s = setup(),
    m = s.authority.marches[0],
    z = lordZone(s, m)!,
    i = z.chief,
    target = z.hub;
  const before = authority(s);
  assert.equal(decreeMarch(s, m.zone, "武力削藩"), "");
  assert.ok(authority(s) < before);
  assert.equal(s.cities[target].owner, rebelRealm(i));
  assert.ok(s.wars[rebelRealm(i)]);
  assert.equal(totalArmy(s) + s.cities[target].guards, 280000);
  assert.equal(s.ending, "");
  assert.ok(decreeMarch(s, m.zone, "武力削藩"));
  roundTrip(s);
  assert.equal(start(s, target, 3, 10000, 3), "");
  finish(s, "大捷", s.fronts[0]);
  assert.equal(s.cities[target].owner, s.side);
  assert.deepEqual(
    s.conflicts.find((w) => w.enemy === rebelRealm(i))!.generals,
    [{ id: i, action: "待处置" }],
  );
  assert.ok(authority(s) > before);
  roundTrip(s);
});
test("两镇高戒备时连兵，可被北汉乘隙；低风险镇仍在朝廷控制下", () => {
  const s = setup(),
    [m, n] = s.authority.marches;
  m.tension = n.tension = 50;
  pass(s, 30);
  assert.ok(s.authority.news.some((x) => x.text.includes("拥兵观望")));
  let count = 0;
  pass(s, 30, () => (count++ === 0 ? 0 : 0.99));
  assert.equal(s.authority.marches.length, 2);
  assert.equal(s.wars.slice(11).filter(Boolean).length, 2);
  assert.equal(s.ending, "");
  s.nextRaid = s.day + 11;
  pass(s, 1);
  assert.ok(s.invasions.some((r) => r.owner === 1));
  assert.equal(s.authority.crisis, false);
});
test("战略会议受年度预算及改议日期限制，杯酒论兵和西巡响应选择", () => {
  const s = setup();
  s.fiscal.plan.caps.州政 = 0;
  assert.match(decidePolicy(s, 4), /预算/);
  assert.equal(decidePolicy(s, 2), "");
  assert.equal(strategyBonus(s, 3), 0.08);
  assert.equal(strategyBonus(s, 1), 0);
  assert.ok(decidePolicy(s, 3));
  pass(s, 20);
  assert.equal(decideStory(s, s.day, 1), "");
  assert.equal(s.authority.marches[0].tension, 10);
  pass(s, 10);
  assert.equal(decidePolicy(s, 3), "");
  assert.equal(strategyBonus(s, 1), 0.08);
  pass(s, 60);
  assert.equal(s.authority.luoyang, 1);
  assert.equal(capitalDebate(s, true), "");
  assert.equal(s.cities[s.hq].name, "洛阳");
  assert.ok(capitalDebate(s, false));
  roundTrip(s);
});
test("旧档按名单启用，不抢人、不扣钱、不追讨，旧军令原样恢复", () => {
  const raw = readFileSync(
    new URL("./fixtures/v48-song.json", import.meta.url),
    "utf8",
  );
  const s = decode(raw),
    o = JSON.parse(raw);
  assert.ok(!s.authority.enabled);
  assert.deepEqual(s.zones.slice(0, o.zones.length), o.zones);
  assert.deepEqual(s.officers.slice(0, 42), o.officers);
  assert.deepEqual(s.cities.slice(0, o.cities.length), o.cities);
  assert.equal(nominations(s).length, 4);
  s.zones[2].chief = 5;
  assert.ok(nominations(s).some((x) => x.chief === 5));
  assert.equal(establish(s), "");
  assert.ok(establish(s));
  assert.equal(s.money, o.money);
  assert.equal(s.cities[0].lastTax, o.cities[0].lastTax);
  roundTrip(s);
  const war = decode(
    readFileSync(new URL("./fixtures/v47-field.json", import.meta.url), "utf8"),
  );
  roundTrip(war);
});
test("拒绝伪造节度使、重号、越界控制和伪造征调；镇将离职后清理节钺", () => {
  const s = setup(),
    m = s.authority.marches[0];
  for (const attrs of [
    { zone: 500 },
    { lord: "李重进" },
    { control: 100 },
    { muster: 10 },
    { tension: -1 },
    { treasury: -1 },
  ]) {
    const g = structuredClone(s);
    Object.assign(g.authority.marches[0], attrs);
    assert.throws(() => decode(JSON.stringify(g)));
  }
  const copy = structuredClone(s);
  copy.authority.marches[1] = copy.authority.marches[0];
  assert.ok(!valid(copy));
  lordZone(s, m)!.chief = -1;
  check(s);
  assert.equal(s.authority.marches.length, 3);
  roundTrip(s);
});
