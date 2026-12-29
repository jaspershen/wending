import { withFrontier } from "./legacy-roster.ts";

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  advance,
  valid,
  retain,
  type Game,
  start,
  finish,
  totalArmy,
  held,
  check,
  declareWar,
} from "./game.ts";
import {
  record,
  biographyText,
  successor,
  unsettled,
  validAnnals,
  type Incident,
} from "./annals.ts";
import {
  historyDay,
  hearing,
  seek,
  rule,
  punish,
  foreignAftermath,
  reconcileHistory,
} from "./events.ts";
import { decreeMarch } from "./provinces.ts";
import { courtPeople } from "./people.ts";
import { candidates } from "./civil.ts";
import { decode } from "./migration.ts";
import { rebelRealm, unemployed, service, foreignStaff } from "./command.ts";
import { bond, embassyTurn } from "./embassy.ts";
import { courtSeat } from "./war.ts";
import { prestige } from "./captivity.ts";
function fresh() {
  const s = newCampaign(1, 959);
  s.nextRaid = 90000;
  return s;
}
function load(s: Game) {
  assert.ok(valid(s));
  const copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  return copy;
}
function pass(s: Game, n: number) {
  const end = s.day + n;
  while (s.day < end) {
    const day = s.day;
    advance(s, end - s.day, () => 0.999, true);
    assert.ok(s.day > day, "stalled " + s.day);
  }
  load(s);
}
function choose(s: Game, key: Incident, i: number) {
  const p = s.annals.pending!;
  assert.equal(p?.key, key);
  assert.equal(rule(s, key, p.day, i), "");
  assert.ok(rule(s, key, p.day, i));
  load(s);
}
function due(s: Game, key: Incident, ref = "") {
  s.annals.seen.push(key);
  s.annals.pending = { key, day: s.day, ref };
}
test("开局密报、招抚、交印，原日续档后保留官职与兵力", () => {
  const s = fresh();
  pass(s, 12);
  choose(s, "昭义密报", 3);
  pass(s, 5);
  choose(s, "御前议潞", 2);
  const g = load(s);
  pass(g, 10);
  const deputy = g.zones[2].deputy;
  choose(g, "李筠回奏", 0);
  assert.equal(g.authority.marches.length, 3);
  assert.ok(deputy > 0);
  assert.equal(g.zones[2].chief, deputy);
  assert.equal(g.zones[2].deputy, -1);
  assert.equal(totalArmy(g), 280000);
  assert.match(
    biographyText(g),
    /960年[\s\S]+陈桥[\s\S]+密报[\s\S]+招抚[\s\S]+交印/,
  );
});
test("禁军戒备进入在途军令；撤销节钺即时撤议；逾期不代花钱", () => {
  const s = fresh();
  pass(s, 12);
  choose(s, "昭义密报", 2);
  assert.equal(s.moves[0].units[0].count, 3000);
  assert.equal(totalArmy(s), 280000);
  pass(s, 5);
  assert.equal(decreeMarch(s, 2, "武力削藩"), "");
  assert.equal(s.annals.pending, null);
  assert.match(biographyText(s), /撤议/);
  const g = fresh();
  pass(g, 12);
  g.day += 30;
  const money = g.money,
    points = g.points;
  reconcileHistory(g);
  assert.equal(g.annals.pending, null);
  assert.equal(g.money, money);
  assert.equal(g.points, points);
});
test("议潞可发兵平叛，流放或处决后不能再次招揽；赦免或保留俘册仍可办理", () => {
  const s = fresh();
  pass(s, 12);
  choose(s, "昭义密报", 0);
  pass(s, 5);
  choose(s, "御前议潞", 0);
  const id = s.officers.findIndex((o) => o.id === "李筠");
  const foe = rebelRealm(id),
    site = courtSeat(s, foe);
  assert.ok(s.wars[foe]);
  assert.equal(start(s, site, 3, 10000, 3), "");
  finish(s, "大捷", s.fronts[0]);
  const w = s.conflicts.find((w) => w.enemy === foe)!;
  w.notice = false;
  assert.ok(!historyDay(s));
  assert.equal(retain(s, s.legions[0].banner.id), "");
  assert.ok(historyDay(s));
  for (const i of [0, 1, 2, 3]) {
    const g = load(s);
    choose(g, "平叛善后", i);
    const index = s.conflicts.indexOf(w);
    assert.equal(
      g.conflicts[index].generals[0].action,
      ["释放", "流放", "处决", "待处置"][i],
    );
    if (i === 1 || i === 2) {
      assert.ok(!unemployed(g, id));
      assert.ok(punish(g, index, id, "处决"));
    }
  }
});
test("淮南借兵从南唐守军实扣，截粮与议约互斥", () => {
  const s = fresh();
  assert.equal(decreeMarch(s, 7, "武力削藩"), "");
  historyDay(s);
  const before = s.cities.reduce((n, c) => n + c.guards, 0);
  const g = load(s);
  choose(s, "淮南密约", 1);
  assert.equal(
    s.cities.reduce((n, c) => n + c.guards, 0),
    before,
  );
  assert.equal(s.truce[3], s.day + 90);
  const stock = g.grain;
  choose(g, "淮南密约", 0);
  assert.equal(g.grain, stock + 1500);
});
test("荆南借道后再议，袭取须出兵；中途开战撤销旧议", () => {
  const s = fresh();
  assert.ok(s.cities.some((c) => c.owner === 6));
  due(s, "借道荆南");
  choose(s, "借道荆南", 0);
  pass(s, 10);
  const id = courtSeat(s, 6),
    wall = s.cities[id].wall;
  choose(s, "江陵变局", 0);
  assert.equal(s.cities[id].wall, wall - 20);
  assert.equal(s.cities[id].owner, 6);
  assert.ok(s.wars[6]);
  const g = fresh();
  due(g, "借道荆南");
  declareWar(g, 6);
  reconcileHistory(g);
  assert.equal(g.annals.pending, null);
});
test("南唐称臣及西川内乱沿用附庸与纳贡，和平纳土接管州政，失约则撤回", () => {
  const s = fresh();
  for (const [key, id] of [
    ["南唐称臣", 3],
    ["西川内乱", 4],
  ] as const) {
    due(s, key);
    choose(s, key, 0);
    assert.equal(bond(s, id)?.kind, "附庸");
  }
  s.day += 30;
  embassyTurn(s);
  assert.ok(s.embassy.received > 0);
  const g = fresh(),
    v = g.cities.filter((c) => c.owner === 5),
    n = v.length,
    pop = v.reduce((n, c) => n + c.pop + c.guards, 0);
  g.glory = 80;
  g.day += 90;
  g.extended = true;
  g.embassy.pacts.push({
    kind: "附庸",
    realm: 5,
    since: g.day,
    until: g.day + 360,
  });
  g.truce[5] = g.day + 360;
  g.annals.seen.push("昭义密报", "贤士投书");
  assert.ok(historyDay(g));
  const h = load(g);
  h.embassy.pacts = [];
  reconcileHistory(h);
  assert.equal(h.annals.pending, null);
  choose(g, "吴越纳土", 0);
  assert.equal(held(g).length, 118 + n);
  assert.ok(!g.wars[5]);
  assert.ok(!bond(g, 5));
  assert.equal(
    v.reduce((n, c) => n + c.pop, 0),
    pop,
  );
  assert.equal(g.recovery.towns.filter((t) => t.former === 5).length, n);
});
test("荐士与主动寻访均能入朝，人物不可重复，列国吞并后可收留流亡将领", () => {
  const s = fresh();
  assert.equal(seek(s), "");
  assert.ok(seek(s));
  pass(s, 15);
  assert.ok(candidates(s, "宰相").some((o) => o.name === "李昉"));
  assert.equal(s.annals.joined.length, 1);
  const g = fresh();
  due(g, "贤士投书", "扈蒙");
  choose(g, "贤士投书", 0);
  assert.ok(candidates(g, "三司使").some((o) => o.name === "扈蒙"));
  for (const c of g.cities) if (c.owner === 3) c.owner = 4;
  foreignAftermath(g, 3, 4);
  const id = g.officers.findIndex(
    (o) => o.id === g.annals.refuge.find((x) => x.name === o.id)?.name,
  );
  assert.equal(service(g, id), 4);
  assert.ok(foreignStaff(g, 4).some((o) => o.id === id));
  assert.equal(seek(g), "");
  pass(g, 15);
  assert.ok(candidates(g, "宰相").some((o) => o.name === "徐铉"));
  check(g);
  load(g);
});
test("列国继位、幼主辅政、辽廷变局与宫变后皇位均能续档", () => {
  const s = fresh();
  s.day = 540;
  const old = prestige(s, 3);
  historyDay(s);
  assert.equal(courtPeople(s, 3).ruler, "李煜");
  assert.equal(prestige(s, 3), old - 10);
  s.day += 90;
  assert.equal(unsettled(s, 3), 0);
  s.day = 900;
  historyDay(s);
  assert.equal(unsettled(s, 10), 18);
  s.day = 1080;
  historyDay(s);
  s.day = 2700;
  historyDay(s);
  s.day = 3420;
  historyDay(s);
  assert.equal(successor(s, 2)?.name, "耶律贤");
  load(s);
  const g = fresh();
  g.house.health = 22;
  historyDay(g);
  assert.equal(hearing(g, g.annals.pending!).opts.length, 4);
  choose(g, "烛影斧声", 3);
  assert.equal(g.house.gen, 2);
  assert.equal(g.officers[0].name, "赵德芳");
});
test("V0.48 自动迁移不补写历史，拒绝篡改的事件与未来国史，导出仅包含史文", () => {
  const data = JSON.parse(
    readFileSync(
      new URL("./fixtures/v49-authority.json", import.meta.url),
      "utf8",
    ),
  );
  const g = decode(JSON.stringify(data));
  const {
    survey,
    rivals,
    arsenal,
    league,
    schisms,
    foreign,
    annals,
    version,
    ...rest
  } = g;
  assert.deepEqual(
    {
      ...rest,

      version: 49,
    },
    withFrontier(data),
  );
  assert.equal(version, 67);
  assert.equal(annals.records.length, 0);
  pass(g, 12);
  assert.equal(g.annals.pending?.key, "昭义密报");
  record(g, "朝政", "试录");
  assert.ok(!biographyText(g).includes("authority"));
  const a = structuredClone(g);
  a.annals.records[0].day++;
  assert.ok(!validAnnals(a));
  assert.throws(() => decode(JSON.stringify(a)));
  const b = structuredClone(g);
  b.annals.pending!.ref = "假诏";
  assert.throws(() => decode(JSON.stringify(b)));
});
