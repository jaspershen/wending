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
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  declareWar,
  fieldCounts,
  zhouCampaign,
  settleWar,
  stagingSites,
  standDown,
  sum,
  totalArmy,
  valid,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { observe } from "./watch.ts";
import { ongoing, proposal } from "./war.ts";
import { mobilize } from "./invasions.ts";
import {
  standard,
  establish,
  generals,
  newTheaters,
  losses,
  setOrders,
  marshal,
  dispatchWing,
  runTheaters,
  type Order,
} from "./theaters.ts";
const file = (name: string) =>
  readFileSync(
    new URL("./fixtures/" + name + ".json", import.meta.url),
    "utf8",
  );
function setup() {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.grain = 500000;
  s.nextRaid = 500;
  return s;
}
function order(s: Game, enemy = 3): Order {
  const sites = stagingSites(s, enemy);
  return {
    ...standard,
    name: "战区" + enemy,
    enemy,
    goal: "攻灭敌国",
    roster: (["主力", "东路", "预备"] as const).map((role, i) => ({
      role,
      key: 0,
      count: 10000,
      site: sites[i % sites.length],
      leader: generals(s)[i],
    })),
  };
}
function check(s: Game) {
  assert.ok(valid(s), "day " + s.day);
  assert.deepEqual(decode(JSON.stringify(s)), s);
}
function step(s: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const d = s.day;
    advance(s, 1, () => 0.9);
    assert.equal(s.day, d + 1);
    check(s);
  }
}
test("战区迁移不重编旧档。拒绝重号、虚报兵力和重复携粮", () => {
  const raw = file("v38-watch");
  assert.deepEqual(decode(raw), {
    ...withGovernors(JSON.parse(raw)),
    version: 61,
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
  });
  for (const corrupt of [
    (s: Game) => (s.theaters.plans[0].slots[1].key = 1),
    (s: Game) => (s.fronts[0].allied = 99999),
    (s: Game) => s.legions[0].wing!.stock++,
    (s: Game) => (s.theaters.plans[0].budget = 0),
  ]) {
    const s = decode(file("v39-theater"));
    check(s);
    corrupt(s);
    assert.throws(() => decode(JSON.stringify(s)));
  }
});
test("最后一路调兵失败不宣战不扣兵。已有军团不能重复编入或直接解散", () => {
  const s = setup(),
    o = order(s),
    before = structuredClone(s);
  o.roster[2].count = 500000;
  assert.ok(establish(s, o));
  assert.deepEqual(s, before);
  o.roster[2].count = 10000;
  assert.equal(establish(s, o), "");
  assert.ok(standDown(s, 1));
  assert.ok(establish(s, o));
  assert.equal(totalArmy(s), 280000);
  assert.equal(setOrders(s, 1, standard, "撤销"), "");
  o.roster.forEach((r, i) => (r.key = i + 1));
  o.roster[1].key = 1;
  assert.ok(establish(s, o));
  o.roster[1].key = 2;
  assert.equal(establish(s, o), "");
  assert.equal(s.legions.length, 3);
  check(s);
});
test("合兵按路程会合，战损计入督报、战争和战区，夺都后各军保留、预备军未动", () => {
  const s = setup();
  assert.equal(establish(s, { ...order(s), goal: "夺取国都" }), "");
  const p = s.theaters.plans[0];
  step(s, 6);
  assert.equal(s.fronts[0].allied, undefined);
  assert.ok(s.legions[0].wing!.stock);
  step(s, 1);
  assert.equal(s.fronts[0].allied, 10000);
  assert.equal(s.legions[0].wing!.stock, 0);
  assert.equal(p.fights, 0);
  step(s, 6);
  const b = s.fronts[0];
  assert.equal(p.fights, 1);
  assert.ok(b.allied! < 10000 && sum(b.ours) < 10000);
  assert.equal(observe(s, b).lost, losses(s, p));
  assert.equal(totalArmy(s) + losses(s, p), 280000);
  step(s, 2);
  assert.equal(p.wins, 1);
  for (const a of s.legions) {
    const r = a.banner.roll!;
    if (a.banner.victories) {
      assert.ok(r.xp > 0);
      assert.equal(r.history.length, 1);
    } else assert.equal(r.xp, 0);
  }
  assert.equal(p.state, "结束");
  assert.equal(p.losses, ongoing(s, 3)!.ours);
  assert.equal(totalArmy(s) + p.losses, 280000);
  assert.equal(s.legions.length, 3);
  assert.equal(
    s.legions.filter((a) => a.city === b.target && a.banner.victories === 1)
      .length,
    2,
  );
  assert.equal(
    sum(fieldCounts(s.legions.find((a) => a.banner.id === 3)!)),
    10000,
  );
});
test("先锋先战时由近路发起，后军未到不分担伤亡，另行调入预备军，撤回不丢番号", () => {
  const s = setup();
  assert.equal(establish(s, { ...order(s), wait: false, rescue: false }), "");
  step(s, 6);
  const p = s.theaters.plans[0],
    b = s.fronts[0],
    a = s.legions.find((a) => a.banner.id === 3)!;
  assert.equal(b.banner!.id, 2);
  assert.equal(dispatchWing(s, p, a, b), "");
  assert.ok(dispatchWing(s, p, a, b));
  check(s);
  step(s, 2);
  assert.ok(b.duration > 0);
  assert.ok(!s.legions.find((a) => a.banner.id === 1)!.wing!.joined);
  assert.equal(setOrders(s, p.id, p, "撤回"), "");
  check(s);
  assert.equal(s.fronts.length, 0);
  assert.equal(s.legions.length, 3);
  assert.ok(s.legions.every((a) => !a.wing));
  assert.equal(totalArmy(s) + p.losses, 280000);
});
test("分路进击不抢同一州，守备边境不宣战，换帅和撤令互不干扰", () => {
  const s = setup();
  assert.equal(establish(s, { ...order(s), strategy: "分路进击" }), "");
  assert.equal(establish(s, { ...order(s, 1), goal: "守备边境" }), "");
  const [n, p] = s.theaters.plans;
  assert.ok(!s.wars[1]);
  assert.equal(marshal(s, n, n.slots[1].key), "");
  step(s, 6);
  assert.equal(new Set(s.fronts.map((b) => b.target)).size, 2);
  assert.ok(s.fronts.every((b) => b.banner?.enemy === 3));
  assert.equal(setOrders(s, p.id, p, "撤回"), "");
  assert.equal(n.state, "执行中");
  check(s);
});
test("防区提早移驻来得及救援的受袭州，等候御裁", () => {
  const s = setup();
  assert.equal(establish(s, { ...order(s, 1), goal: "守备边境" }), "");
  step(s, 8);
  assert.equal(declareWar(s, 1), "");
  s.difficulty = 0;
  const raids = mobilize(s, s.day + 10, 14000);
  assert.equal(raids.length, 1);
  s.invasions.push(...raids);
  const target = raids[0].target;
  for (const a of s.legions)
    if (a.city === target)
      a.city = stagingSites(s, 1).find((c) => c !== target)!;
  runTheaters(s);
  assert.ok(s.legions.some((a) => a.city === target && a.ready > s.day));
  assert.equal(s.fronts.length, 0);
  s.nextRaid = s.day + 10;
  check(s);
});
test("超粮额暂停不透支，追加后出击，达折损限额暂停新军令", () => {
  const s = setup();
  assert.equal(establish(s, { ...order(s), budget: 2000 }), "");
  step(s, 6);
  const p = s.theaters.plans[0];
  assert.equal(p.state, "暂停");
  assert.equal(p.grain, 0);
  assert.equal(s.fronts.length, 0);
  assert.equal(setOrders(s, p.id, { ...standard, loss: 10 }, "执行"), "");
  step(s, 9);
  assert.equal(p.state, "暂停");
  assert.match(p.reason, /折损/);
  assert.ok(p.grain > 0);
});
test("议和释放在途协同军，结束战区并保留军团", () => {
  const s = setup();
  assert.equal(establish(s, order(s)), "");
  step(s, 6);
  assert.equal(settleWar(s, 3, proposal(s, ongoing(s, 3)!)), "");
  check(s);
  assert.equal(s.theaters.plans[0].state, "结束");
  assert.equal(s.fronts.length, 0);
  assert.equal(s.legions.length, 3);
  assert.equal(totalArmy(s), 280000);
  assert.ok(s.legions.every((a) => !a.wing));
});
test("二十万四路伐唐，三路会攻，预备军待令，每日核对总兵与伤亡", () => {
  const s = setup(),
    o = order(s);
  o.roster.push({
    ...o.roster[2],
    leader: generals(s)[3],
    site: stagingSites(s, 3)[3],
  });
  o.roster[2].role = "西路";
  o.roster.forEach((r, i) => (r.count = [80000, 50000, 40000, 30000][i]));
  assert.equal(establish(s, o), "");
  const p = s.theaters.plans[0];
  let joined = false;
  for (let d = 0; d < 22; d++) {
    step(s, 1);
    assert.equal(totalArmy(s) + losses(s, p), 280000);
    if (s.legions.filter((a) => a.wing?.joined).length === 2) joined = true;
  }
  assert.ok(joined && p.fights > 0);
  assert.ok(p.wins > 0);
  assert.equal(
    sum(fieldCounts(s.legions.find((a) => a.banner.id === 4)!)),
    30000,
  );
});
