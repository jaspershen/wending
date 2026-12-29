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
import { newDesk } from "./watch.ts";
import { newEmbassy } from "./embassy.ts";
import { newChronicle } from "./chronicle.ts";
import { newHouse } from "./dynasty.ts";
import { newIntel } from "./intel-state.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { advance, declareWar, zhouCampaign, valid, type Game } from "./game.ts";
import { appointCabinet, convene, resolve } from "./deliberation.ts";
import { ministries } from "./civil.ts";
import { decode } from "./migration.ts";
import {
  openLine,
  closeLine,
  customs,
  totalDuty,
  quote,
  settleTrade,
  industry,
  invest,
  toggleMigration,
  newEconomy,
  markets,
  capacity,
} from "./economy.ts";
const base = () => {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.nextRaid = 999;
  return s;
};
const abroad = { from: "开封", to: "金陵" },
  home = { from: "洛阳", to: "开封" };
const reload = (s: Game) => decode(JSON.stringify(s));
const population = (s: Game) => s.cities.reduce((n, c) => n + c.pop, 0);
test("V31 原存档保留未决朝议，无自动开支或迁徙", () => {
  const raw = readFileSync(
    new URL("./fixtures/v31-audience.json", import.meta.url),
    "utf8",
  );
  const s = decode(raw);
  assert.deepEqual(s, {
    ...withGovernors(JSON.parse(raw)),
    version: 71,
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
    embassy: newEmbassy(),
    chronicle: newChronicle(),
    house: newHouse(),
    intel: newIntel(),
    economy: newEconomy(),
  });
  assert.ok(s.counsel.meeting);
});
test("开路按路段一次收费，每月只收一次商税，不改变军粮和州税", () => {
  const s = base(),
    { cost, duty, path } = quote(s, abroad),
    money = s.money,
    points = s.points;
  assert.ok(
    path.length > 2 &&
      path.slice(0, -1).every((i) => s.cities[i].owner === s.side),
  );
  assert.equal(openLine(s, abroad), "");
  assert.equal(s.money, money - cost);
  assert.equal(s.points, points - 1);
  const control = base();
  advance(s, 29);
  advance(control, 29);
  assert.equal(control.money - s.money, cost);
  advance(s, 1);
  advance(control, 1);
  assert.equal(s.money, control.money - cost + duty);
  assert.equal(s.taxTotal, control.taxTotal);
  assert.equal(s.grain, control.grain);
  assert.equal(totalDuty(s.economy.reports[0]), duty);
  const copy = reload(s);
  settleTrade(copy);
  assert.deepEqual(copy, s);
  assert.equal(closeLine(s, abroad), "");
  assert.equal(customs(s), 0);
  assert.equal(s.money, copy.money);
});
test("商路避开战区，不经外邦转运，敌对、失守时停运，复通后恢复", () => {
  const s = base();
  openLine(s, abroad);
  const q = quote(s, abroad);
  const via = q.path[1];
  s.invasions.push({ target: via } as Game["invasions"][number]);
  assert.ok(!quote(s, abroad).path.includes(via));
  s.invasions[0].target = 0;
  assert.equal(customs(s), 0);
  s.invasions = [];
  assert.equal(declareWar(s, 3), "");
  assert.equal(customs(s), 0);
  s.day = 30;
  settleTrade(s);
  assert.equal(s.economy.reports[0].receipts[0].reason, "两国交战");
  s.wars[3] = false;
  assert.equal(customs(s), q.duty);
  s.cities[0].owner = 2;
  assert.equal(customs(s), 0);
  s.cities[0].owner = 0;
  for (const c of s.cities.slice(1)) c.owner = 3;
  assert.equal(quote(s, abroad).reason, "沿途受阻");
});
test("拒绝重复及逆向开路、超额开路、非法州名、钱粮政令不足，不扣资源", () => {
  const s = base();
  openLine(s, home);
  const after = structuredClone(s);
  for (const r of [
    home,
    { from: "开封", to: "洛阳" },
    { from: "金陵", to: "洛阳" },
    { from: "开封", to: "虚构" },
    { from: "开封", to: "开封" },
  ])
    assert.ok(openLine(s, r));
  assert.deepEqual(s, after);
  const available = markets(s, "开封");
  for (const r of available.slice(0, capacity - 1))
    assert.equal(openLine(s, r), "");
  assert.ok(openLine(s, available[capacity]));
  assert.ok(valid(s));
  const other = base();
  other.money = 0;
  assert.ok(openLine(other, home));
  assert.ok(invest(other, "开封", "商业"));
  other.money = 10000;
  other.points = 0;
  assert.ok(openLine(other, home));
  assert.ok(invest(other, "开封", "农业"));
  assert.ok(toggleMigration(other));
  assert.deepEqual(other.economy, newEconomy());
});
test("扶持改办和工程改变货物及收益，失守停办，民间贩粮不动军仓", () => {
  const s = base(),
    c = s.cities[0],
    grain = s.grain,
    before = quote(s, abroad);
  assert.equal(invest(s, "开封", "商业"), "");
  assert.ok(quote(s, abroad).duty > before.duty);
  assert.ok(invest(s, "开封", "商业"));
  assert.equal(invest(s, "开封", "手工业"), "");
  assert.equal(quote(s, abroad).goods, "器物");
  const wealth = c.wealth,
    pop = c.pop;
  s.day = 30;
  settleTrade(s);
  assert.equal(c.wealth, wealth + 1);
  assert.equal(c.pop, pop);
  assert.equal(invest(s, "开封", "农业"), "");
  s.day = 60;
  settleTrade(s);
  assert.equal(c.pop, pop + 100);
  assert.equal(c.wealth, wealth + 1);
  assert.equal(s.economy.focus.length, 1);
  assert.equal(s.grain, grain);
  const scores = industry(s, 0).scores;
  c.works = [-1, -1, -1, 0];
  assert.ok(industry(s, 0).scores.every((n, i) => n > scores[i]));
  c.owner = 1;
  s.day = 90;
  settleTrade(s);
  assert.equal(c.pop, pop + 100);
  assert.equal(industry(s, 0).focus, undefined);
});
test("战火与重税推动境内迁徙，人数严格守恒，暂停即止，月报仅留十二期", () => {
  const s = base();
  toggleMigration(s);
  s.cities[0].rate = 100;
  const old = s.cities.map((c) => c.pop),
    total = population(s);
  s.day = 30;
  settleTrade(s);
  const rows = s.economy.reports[0].flows;
  assert.ok(rows.some((f) => f.from === "开封" && f.reason === "赋税较轻"));
  const used = new Set<string>();
  for (const f of rows) {
    const a = s.cities.findIndex((c) => c.id === f.from),
      b = s.cities.findIndex((c) => c.id === f.to);
    assert.equal(s.cities[a].owner, s.side);
    assert.equal(s.cities[b].owner, s.side);
    assert.equal(old[a] - s.cities[a].pop, f.count);
    assert.equal(s.cities[b].pop - old[b], f.count);
    assert.ok(f.count <= old[a] * 0.02 && s.cities[a].pop >= 5000);
    used.add(f.from);
    used.add(f.to);
  }
  assert.equal(used.size, rows.length * 2);
  assert.equal(population(s), total);
  s.invasions.push({ target: 0 } as Game["invasions"][number]);
  s.day = 60;
  settleTrade(s);
  assert.ok(s.economy.reports[0].flows.some((f) => f.reason === "躲避战事"));
  s.invasions = [];
  toggleMigration(s);
  openLine(s, home);
  for (let i = 3; i <= 16; i++) {
    s.day = i * 30;
    settleTrade(s);
  }
  assert.equal(s.economy.reports.length, 12);
  assert.ok(s.economy.reports.every((b) => !b.flows.length));
  assert.equal(population(s), total);
});
test("早朝可采纳三司使商路，开战后重新核验，未经批准不花钱", () => {
  const s = base();
  appointCabinet(s);
  const money = s.money;
  assert.equal(convene(s, "兴业理财", ministries), "");
  const t = s.counsel.meeting!,
    i = t.voices.findIndex((v) => v.motion.act === "开辟商路");
  assert.ok(i >= 0);
  const m = t.voices[i].motion,
    r = { from: m.city, to: m.after };
  assert.equal(s.money, money);
  assert.equal(s.economy.routes.length, 0);
  const other = reload(s);
  declareWar(other, other.cities.find((c) => c.id === r.to)!.owner);
  assert.ok(resolve(other, t.id, i));
  assert.equal(other.money, money);
  assert.equal(other.economy.routes.length, 0);
  assert.equal(resolve(s, t.id, i), "");
  assert.deepEqual(s.economy.routes, [r]);
  assert.equal(s.money, money - quote(s, r).cost);
  assert.deepEqual(reload(s), s);
});
test("坏档中的无效州名、重复商路及伪造收支不能载入", () => {
  const s = base();
  openLine(s, home);
  toggleMigration(s);
  advance(s, 30);
  assert.ok(valid(s));
  const a = structuredClone(s);
  a.economy.routes.push({ from: "开封", to: "洛阳" });
  assert.equal(valid(a), false);
  const b = structuredClone(s);
  b.economy.routes[0].to = "虚构";
  assert.equal(valid(b), false);
  s.economy.reports[0].receipts[0].duty = -1;
  assert.equal(valid(s), false);
});
