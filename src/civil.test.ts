import { beginYear, ledger } from "./accounts.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  zhouCampaign,
  advance,
  available,
  check,
  staffError,
  council,
  valid,
  type Game,
} from "./game.ts";
import {
  at,
  appoint,
  decree,
  civilOffice,
  governance,
  recommend,
  profile,
  ministries,
  policies,
  budgets,
  validCivil,
  type Mandate,
} from "./civil.ts";
import { decode } from "./migration.ts";
import { collectTax } from "./finance.ts";

function base() {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.nextRaid = 1000;
  s.grain = 300000;
  return s;
}
const order: Mandate = {
  budget: 1200,
  policy: "兴商富民",
  auto: true,
  term: 1080,
};
function reload(s: Game) {
  assert.ok(valid(s));
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
test("旧档不自动任职、扣款，行军与战果原样保留", () => {
  const json = readFileSync(
    new URL("./fixtures/v29-mission.json", import.meta.url),
    "utf8",
  );
  const before = JSON.parse(json),
    s = decode(json);
  assert.deepEqual(s.fronts, before.fronts);
  assert.equal(s.money, before.money);
  assert.equal(s.civil.budget, 0);
  assert.equal(s.civil.posts.length, 0);
  reload(s);
});
test("中枢、地方、军团不可兼任，卸任后恢复可用", () => {
  const s = base();
  assert.equal(appoint(s, "宰相", "赵普"), "");
  assert.equal(available(s, 4), false);
  assert.ok(staffError(s, 4, { name: "北伐军", deputies: [], generals: [] }));
  assert.ok(appoint(s, "开封", "赵普"));
  assert.ok(appoint(s, "开封", "范质"));
  const fan = s.officers.findIndex((o) => o.name === "范质");
  assert.equal(council(s, "招揽", fan), "");
  assert.equal(appoint(s, "三司使", "范质"), "");
  assert.equal(profile(s, "范质").loyal, s.officers[fan].loyal);
  assert.equal(appoint(s, "宰相", "王溥"), "");
  assert.ok(available(s, 4));
  assert.equal(appoint(s, "洛阳", "赵普", "休养生息"), "");
  assert.equal(civilOffice(s, "赵普"), "洛阳知州");
  assert.equal(appoint(s, "洛阳", ""), "");
  assert.ok(available(s, 4));
  reload(s);
});
test("一令开府，月初仅结算一次，单州方针优先并保留钦定税率", () => {
  const s = base();
  const blank = structuredClone(s);
  assert.equal(decree(s, order, true), "");
  assert.equal(at(s, "宰相")?.name, "赵普");
  assert.equal(s.civil.posts.length, 123);
  assert.equal(new Set(s.civil.posts.map((p) => p.name)).size, 123);
  assert.equal(s.points, 99);
  const town = s.cities[1];
  town.rate = blank.cities[1].rate = 36;
  assert.equal(appoint(s, town.id, at(s, town.id)!.name, "修城备战"), "");
  advance(s, 29);
  assert.equal(s.civil.reports.length, 0);
  advance(s, 1);
  advance(blank, 30);
  const payments = ledger(s).amounts;
  assert.equal(payments.州政, 1200);
  assert.equal(payments.赈济杂支, 11);
  assert.equal(s.money, blank.money - 1200 - payments.赈济杂支);
  assert.ok(town.wall > blank.cities[1].wall);
  assert.equal(town.rate, 36);
  assert.equal(s.taxTotal, blank.taxTotal);
  assert.ok(s.cities.some((c, i) => c.wealth > blank.cities[i].wealth));
  assert.equal(s.civil.unread, 1);
  assert.match(s.civil.reports[0].title, /赵普奏.*60\/118/);
  const prior = reload(s);
  governance(s);
  assert.deepEqual(s, prior);
  advance(prior, 30);
  assert.equal(prior.civil.unread, 2);
  reload(prior);
});
test("缺钱不挪用一千两，停拨、停任、期满均停止施政", () => {
  const s = base();
  decree(s, order, true);
  s.day = 30;
  s.money = 1025;
  governance(s);
  assert.equal(s.money, 1005);
  assert.equal(s.civil.posts.filter((p) => p.last === 30).length, 1);
  s.day = 60;
  governance(s);
  assert.equal(s.money, 1005);
  assert.equal(decree(s, { ...order, budget: 0 }), "");
  s.day = 90;
  governance(s);
  assert.equal(s.civil.reports.length, 2);
  assert.equal(decree(s, order), "");
  assert.equal(appoint(s, "宰相", ""), "");
  s.day = 120;
  governance(s);
  assert.equal(s.civil.budget, 0);
  assert.match(s.civil.reports[0].lines[0], /宰相出缺/);
  s.day = 129;
  decree(s, { ...order, term: 360 }, true);
  s.day = 489;
  beginYear(s); // This test skips the daily loop, including New Year.
  governance(s);
  assert.equal(s.civil.budget, 0);
  assert.match(s.civil.reports[0].title, /期满/);
  reload(s);
});
test("充实府库保证净增收，免征州不追缴", () => {
  const s = base();
  decree(s, { ...order, policy: "充实府库", budget: 6000 }, true);
  s.cities[0].taxOrder = "免征";
  s.day = 30;
  collectTax(s);
  const before = s.money;
  governance(s);
  assert.equal(s.cities[0].lastTax, 0);
  assert.equal(at(s, "开封")!.last, -1);
  assert.ok(s.money > before);
  assert.match(s.civil.reports[0].lines.join(" "), /不.*费|未拨款/);
  reload(s);
});
test("不自动荐任时可逐州施政，失守免职，收复后再荐任", () => {
  const s = base();
  decree(s, { ...order, auto: false }, true);
  assert.equal(s.civil.posts.length, 5);
  assert.equal(recommend(s), "");
  assert.ok(at(s, "洛阳"));
  const city = s.cities[1];
  city.owner = 3;
  check(s);
  assert.equal(at(s, "洛阳"), undefined);
  assert.ok(appoint(s, city.id, "王溥"));
  city.owner = s.side;
  check(s);
  advance(s, 30);
  assert.equal(at(s, "洛阳"), undefined);
  assert.equal(decree(s, order), "");
  assert.ok(at(s, "洛阳"));
  reload(s);
});
test("国策轮办，新占州自动补缺，保留十二份奏报", () => {
  const s = base();
  decree(s, { ...order, term: 0, budget: 300 }, true);
  const city = s.cities.find((c) => c.owner === 3)!;
  city.owner = s.side;
  check(s);
  for (let i = 1; i <= 14; i++) {
    s.day = i * 30;
    governance(s);
  }
  assert.ok(at(s, city.id));
  assert.equal(s.civil.reports.length, 12);
  assert.equal(s.civil.unread, 12);
  assert.ok(
    s.civil.posts
      .filter((p) => !ministries.includes(p.seat))
      .every((p) => p.last > 0),
  );
  reload(s);
});
test("非法任命与国策不扣政令，损坏的文官档不覆盖本地记录", () => {
  const s = base();
  const prior = structuredClone(s);
  assert.ok(decree(s, order));
  assert.ok(decree(s, { ...order, budget: -1 }, true));
  assert.ok(appoint(s, "异地", "赵普"));
  assert.ok(appoint(s, "宰相", "虚构姓名"));
  assert.deepEqual(s, prior);
  decree(s, order, true);
  for (const corrupt of [
    { name: "不在名册" },
    { name: "赵普" },
    { seat: "宰相" },
    { policy: "损坏" },
    { last: 999 },
  ]) {
    const g = structuredClone(s);
    Object.assign(g.civil.posts[6], corrupt);
    assert.equal(validCivil(g), false);
    assert.throws(() => decode(JSON.stringify(g)));
  }
  s.zones[0].chief = 4;
  assert.equal(valid(s), false);
});
test("所有国策与各档经费都可存读，民政安置不凭空增加人口", () => {
  for (const policy of policies)
    for (const budget of budgets.slice(1)) {
      const s = base();
      decree(s, { ...order, policy, budget }, true);
      s.day = 30;
      collectTax(s);
      const total = s.cities.map((c) => c.pop + c.refugees),
        cash = s.money;
      governance(s);
      assert.deepEqual(
        s.cities.map((c) => c.pop + c.refugees),
        total,
      );
      assert.ok(s.money >= cash - budget);
      assert.ok(valid(s));
    }
});
test("宰相离朝后停止拨款，换人改策可以保留先前的期限", () => {
  const s = base();
  decree(s, order, true);
  advance(s, 30);
  assert.equal(decree(s, { ...order, policy: "休养生息", term: -1 }), "");
  assert.equal(s.civil.until, 1080);
  s.officers[4].hired = false;
  check(s);
  assert.equal(at(s, "宰相"), undefined);
  advance(s, 30);
  assert.equal(s.civil.budget, 0);
  assert.match(s.civil.reports[0].lines.join(""), /宰相出缺/);
  reload(s);
});
test("军区主将不入文官拟任名单，民政不可夺其军职", () => {
  const s = base();
  s.zones[0].chief = 4;
  assert.ok(appoint(s, "宰相", "赵普"));
  assert.equal(decree(s, order, true), "");
  assert.equal(civilOffice(s, "赵普"), "");
  assert.equal(s.zones[0].chief, 4);
  reload(s);
});
