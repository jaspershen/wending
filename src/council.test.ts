import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  advance,
  capital,
  valid,
  assemble,
  CENTRAL,
  totalArmy,
  declareWar,
  rations,
  type Game,
} from "./game.ts";
import { appoint } from "./civil.ts";
import { decode } from "./migration.ts";
import { runDay, business } from "./overview.ts";
import { authorize, standard } from "./war-budget.ts";
import { change, link, inService } from "./careers.ts";
import { designate, abdicate, forecastHeir } from "./dynasty.ts";
import { quote } from "./economy.ts";
import {
  balance,
  readBook,
  governingDay,
  empower,
  patron,
  pave,
  freightLoss,
  dispatchGroup,
  sponsor,
  strategicPressure,
  exposed,
  verdict,
  relay,
} from "./council.ts";
function base() {
  const s = newCampaign(1, 959);
  s.nextRaid = 99999;
  s.extended = true;
  s.money = 95000;
  s.grain = 850000;
  return s;
}
function reload(s: Game) {
  assert.ok(valid(s));
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
test("70 · 战役限额请旨进入御览台，忽略一般军报也停表", () => {
  const s = base();
  assert.equal(declareWar(s, 3), "");
  assert.equal(authorize(s, 3, { ...standard, days: 1 }), "");
  s.survey.stops.fill(false);
  let stop = "";
  for (let i = 0; i < 3 && !stop; i++) stop = runDay(s, () => 0.9, true);
  assert.match(stop, /待复核/);
  assert.equal(business(s).find((x) => x.route === "战争预算")?.target, 3);
  assert.equal(authorize(s, 3, standard), "");
  assert.ok(!business(s).some((x) => x.route === "战争预算"));
  reload(s);
});
test("71 · 两支军团同令移驻，有一军不合条件时整令不发，兵力不变", () => {
  const s = base();
  for (const i of [2, 3])
    assert.equal(
      assemble(
        s,
        -1,
        capital(s),
        i,
        { name: "京营" + i, deputies: [], generals: [] },
        [{ source: CENTRAL, count: 4000 }],
        true,
      ),
      "",
    );
  advance(s, 1, () => 0.9);
  const town = s.cities.findIndex((c) => c.name === "洛阳"),
    before = structuredClone(s);
  assert.ok(dispatchGroup(s, [1, 5], town));
  assert.deepEqual(before, s);
  assert.ok(dispatchGroup(s, [1, 1], town));
  assert.equal(dispatchGroup(s, [1, 2], town), "");
  assert.equal(totalArmy(s), totalArmy(before));
  assert.ok(s.legions.every((a) => a.city === town && a.ready > s.day));
  reload(s);
});
test("72 · 断粮预留与出征预留只推算不扣款，亏空时支撑月数有限", () => {
  const s = base(),
    before = structuredClone(s);
  assert.equal(balance(s, 1234, s.grain + 80).start, balance(s).start - 1244);
  assert.deepEqual(s, before);
  for (const c of s.cities) c.rate = 0;
  assert.ok(balance(s).net < 0);
  assert.notEqual(balance(s).months, null);
});
test("73 · 官缺、年额、国库留银与授权撤回都约束代办", () => {
  const s = base();
  s.grain = rations(s) * 10;
  assert.equal(empower(s, 2, true, 100, 0), "");
  governingDay(s);
  assert.match(readBook(s).grants[2].ask, /空缺/);
  assert.equal(appoint(s, "三司使", "赵普"), "");
  const money = s.money,
    grain = s.grain;
  s.fiscal.plan.floor = money;
  governingDay(s);
  assert.equal(s.money, money);
  s.fiscal.plan.floor = 0;
  governingDay(s);
  assert.equal(s.money, money - 100);
  assert.equal(s.grain, grain + 800);
  assert.ok(empower(s, 2, true, 90, 0));
  assert.equal(empower(s, 2, false, 2000, 0), "");
  governingDay(s);
  assert.equal(s.money, money - 100);
  reload(s);
});
test("73 · 枢密院整训、募兵均走原有命令和年额", () => {
  const s = base();
  assert.equal(appoint(s, "枢密使", "赵普"), "");
  assert.equal(empower(s, 1, true, 10000, 420), "");
  const drill = s.drill;
  governingDay(s);
  assert.ok(s.drill > drill);
  s.drill = 100;
  const n = totalArmy(s);
  governingDay(s);
  assert.equal(totalArmy(s), n + 420);
  assert.equal(readBook(s).grants[1].raised, 420);
  reload(s);
});
test("74 · 外战牵制、道路目标与休闲模式", () => {
  const s = base();
  s.day = 210;
  const n = strategicPressure(s, 3);
  s.world.relations.push({
    a: 3,
    b: 4,
    kind: "交战",
    since: s.day,
    lostA: 0,
    lostB: 0,
    wonA: 0,
    wonB: 0,
  });
  assert.ok(strategicPressure(s, 3) < n);
  const i = capital(s);
  assert.equal(pave(s, i), "");
  assert.ok(exposed(s, i) > 0);
  s.difficulty = 0;
  assert.equal(exposed(s, i), 0);
  assert.equal(strategicPressure(s, 3), 0);
});
test("75 · 同僚须有交情，保举九十日实际考功，写入人物志", () => {
  const s = base();
  const [i, j] = s.officers.map((_, i) => i).filter((i) => inService(s, i));
  change(s, i, j, 20, "同袍");
  const old = link(s, i, j)!.score;
  assert.equal(sponsor(s, i, j), "");
  assert.ok(sponsor(s, i, j));
  s.officers[j].merit++;
  const g = reload(s);
  g.day += 90;
  governingDay(g);
  assert.equal(g.courtBook?.pair, null);
  assert.equal(link(g, i, j)!.score, old + 10);
  assert.match(g.annals.records[0].text, /立功有验/);
});
test("76 · 内廷教养影响传位，换代不传承旧宫扶持", () => {
  const s = base(),
    p = s.house.children[0],
    n = forecastHeir(s, p).support;
  assert.equal(patron(s, 1, p.name), "");
  assert.ok(patron(s, 1, p.name));
  assert.equal(forecastHeir(s, p).support, n + 2);
  assert.equal(designate(s, p.name), "");
  assert.equal(abdicate(s, p.name), "");
  assert.equal(readBook(s).ward, "");
  reload(s);
});
test("77 · 驿路改善商税与转运，失守停用，不得重复建设", () => {
  const s = base(),
    i = capital(s),
    route = { from: s.cities[i].name, to: "洛阳" },
    before = quote(s, route);
  assert.ok(before.duty > 0);
  assert.equal(pave(s, i), "");
  assert.ok(pave(s, i));
  assert.equal(quote(s, route).duty, before.duty + 12);
  assert.equal(freightLoss(s, [i], 3), 4);
  reload(s);
  s.cities[i].owner = 3;
  assert.ok(!relay(s, i));
  assert.equal(freightLoss(s, [i], 3), 6);
});
test("78 · 新年封存考评，年额重置，不改写过去", () => {
  const s = base();
  s.day = 539;
  empower(s, 1, false, 6000, 3000);
  s.courtBook!.grants[1].spent = 500;
  s.day++;
  governingDay(s);
  assert.equal(s.courtBook!.grants[1].spent, 0);
  assert.deepEqual(s.courtBook!.history[0], verdict(s));
  s.money--;
  assert.notEqual(s.money, s.courtBook!.history[0].money);
});
test("79 · v65 战时档无默认授权，拒绝负数与伪造驿路", () => {
  const raw = readFileSync(
    new URL("./fixtures/v65-campaign.json", import.meta.url),
    "utf8",
  );
  const s = decode(raw);
  assert.equal(s.version, 72);
  assert.ok(readBook(s).grants.every((a) => !a.enabled));
  reload(s);
  empower(s, 1, true, 600, 3000);
  s.courtBook!.grants[1].spent = -1;
  assert.ok(!valid(s));
  s.courtBook!.grants[1].spent = 0;
  s.courtBook!.works = [1, 1];
  assert.ok(!valid(s));
});
test("79 · 休战经济十年逐月推进、编年与存档往返", () => {
  let s = base();
  s.money = 10000000;
  s.grain = 10000000;
  empower(s, 2, true, 6000, 0);
  const end = s.day + 3600;
  while (s.day < end) {
    const start = s.day;
    advance(s, Math.min(30, end - start), () => 0.9);
    assert.ok(s.day > start, "停于 " + s.day + " " + s.event + " " + s.ending);
    if (s.day % 360 === 180) s = reload(s);
  }
  assert.equal(s.courtBook!.history.length, 10);
  reload(s);
});
import { allyRelief } from "./council.ts";
import { stagingSites, links, sum, zhouCampaign } from "./game.ts";
import { establish, generals, standard as theatreLimits } from "./theaters.ts";
import { appointCabinet } from "./deliberation.ts";
test("73 · 宰相代办一年后仍能读档，保留历次代办簿", () => {
  const s = base();
  assert.equal(appointCabinet(s), "");
  empower(s, 0, true, 8000, 0);
  empower(s, 1, true, 3000, 2400);
  const end = s.day + 360;
  while (s.day < end) {
    const start = s.day;
    advance(s, Math.min(30, end - start), () => 0.9);
    assert.ok(s.day > start);
    if (s.day % 30 === 0) reload(s);
  }
  assert.ok(s.courtBook!.news.some((n) => n.text.includes("用银")));
});
test("73 · 战区急运须有三重授权，未通过时一两不花", () => {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.grain = 500000;
  s.nextRaid = 500;
  const sites = stagingSites(s, 3);
  assert.equal(
    establish(s, {
      ...theatreLimits,
      enemy: 3,
      goal: "攻灭敌国",
      name: "淮南",
      roster: (["主力", "东路", "预备"] as const).map((role, i) => ({
        role,
        key: 0,
        count: 10000,
        site: sites[i % sites.length],
        leader: generals(s)[i],
      })),
    }),
    "",
  );
  for (let j = 0; j < 10; j++) advance(s, 1, () => 0.9);
  const b = s.fronts[0];
  assert.ok(b?.train);
  b.train.stock = 0;
  b.train.convoy = null;
  const plan = s.theaters.plans[0],
    money = s.money,
    food = s.grain;
  empower(s, 3, true, 2000, 0);
  plan.money = plan.funds;
  governingDay(s);
  assert.match(s.courtBook!.grants[3].ask, /战区授权/);
  assert.equal(s.money, money);
  assert.equal(s.grain, food);
  plan.money += 2000;
  governingDay(s);
  assert.ok(s.fronts[0].train!.convoy);
  assert.equal(money - s.money, s.courtBook!.grants[3].spent);
  assert.ok(s.grain < food);
  reload(s);
});
test("74 · 盟友只能自真实邻州拨兵，休闲不援，交战国驻军总量守恒", () => {
  const s = base();
  s.day = 270;
  const first = s.cities.findIndex(
    (c, i) => c.owner === 3 && links[i].some((j) => s.cities[j].owner === 5),
  );
  assert.ok(first >= 0);
  s.cities[first].guards = 1000;
  const other = links[first].find((i) => s.cities[i].owner === 5)!;
  s.cities[other].guards = 20000;
  s.world.relations = [{ a: 3, b: 5, since: 210, kind: "结盟", until: 390 }];
  s.wars[3] = true;
  const n = sum(s.cities.map((c) => c.guards));
  s.difficulty = 0;
  allyRelief(s);
  assert.equal(s.cities[other].guards, 20000);
  s.difficulty = 2;
  allyRelief(s);
  assert.equal(s.cities[other].guards, 16000);
  assert.equal(sum(s.cities.map((c) => c.guards)), n);
  assert.equal(s.courtBook!.surveys.length, 1);
});
import { check, held } from "./game.ts";
import { compareIncome } from "./council.ts";
import { openFree } from "./revenue.ts";
test("72 · 开局、半壁、接近统一逐日推演一年，统一后检查终局预测", () => {
  for (const count of [119, 176, 350, 351]) {
    const s = newCampaign(1, 959);
    s.extended = true;
    s.nextRaid = 99999;
    for (const c of s.cities) if (held(s).length < count) c.owner = s.side;
    check(s);
    const initial = balance(s),
      free = compareIncome(s)!;
    assert.equal(held(s).length, count);
    assert.ok(free.net > initial.net);
    if (count === 119) assert.ok(initial.net > 0 && free.net > initial.net);
    if (count === 351) {
      assert.equal(s.ending, "天下一统");
      reload(s);
      continue;
    }
    assert.equal(openFree(s), "");
    assert.equal(balance(s).net, free.net);
    s.fiscal.plan.days = 30;
    for (let i = 0; i < 360; i++) {
      advance(s, 1, () => 0.9);
      if (s.day % 30 === 0) reload(s);
    }
    assert.equal(s.day, 540);
    assert.equal(s.arrears, 0);
    assert.ok(s.grain > 0);
  }
});
import { odds, reliefOdds } from "./council.ts";
import { incoming } from "./invasions.ts";
test("70 · 援军建议保留行程先后，改派人数时重估，预览不调兵", () => {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.grain = 100000;
  while (!s.event && s.day < 43) advance(s, 1, () => 0.9);
  const r = incoming(s)!,
    old = structuredClone(s);
  assert.ok(r);
  const rows = reliefOdds(s, r, 2);
  assert.ok(rows.length);
  assert.ok(rows.every((x, i) => !i || x.days >= rows[i - 1].days));
  assert.ok(odds(s, r, 50000, 2) > odds(s, r, 1000, 2));
  assert.deepEqual(old, s);
});
test("71 · 战区实际接战后复盘随原档保留", () => {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.grain = 500000;
  s.nextRaid = 500;
  const sites = stagingSites(s, 3);
  assert.equal(
    establish(s, {
      ...theatreLimits,
      enemy: 3,
      goal: "夺取国都",
      name: "淮南",
      roster: (["主力", "东路", "预备"] as const).map((role, i) => ({
        role,
        key: 0,
        count: 10000,
        site: sites[i % sites.length],
        leader: generals(s)[i],
      })),
    }),
    "",
  );
  for (let j = 0; j < 15; j++) advance(s, 1, () => 0.9);
  assert.match(reload(s).courtBook!.minutes[0].text, /我军折损/);
});
