import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  newCampaign,
  valid,
  advance,
  available,
  issueZone,
  totalArmy,
  factions,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { assessment, monthlyTax } from "./finance.ts";
import { openFree } from "./revenue.ts";
import { balance } from "./council.ts";
import { business } from "./overview.ts";
import { difficulties } from "./opposition.ts";
import { sovereigns } from "./command.ts";
import { priorOfficers, rebelId, isRebel, songStaff } from "./frontier.ts";
import { bases, district } from "./regions.ts";
import { at } from "./civil.ts";
import { appointCabinet } from "./deliberation.ts";
import {
  slate,
  fillStaff,
  currentPetition,
  exchange,
  verdictStaff,
} from "./appointments.ts";

function reload(s: Game) {
  assert.ok(valid(s));
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
const start = () => newCampaign(1, 959);
function pass(s: Game, n: number) {
  const end = s.day + n;
  for (let k = 0; k < n; k++) advance(s, 1, () => 0.99);
  assert.equal(s.day, end);
}
test("开局逐区配齐主副将，保留四镇、六员机动将领与独立起兵名额", () => {
  for (const d of difficulties.keys()) {
    const s = newCampaign(d, 959);
    const zones = bases(s).map((i) => district(i, s));
    assert.equal(zones.length, 13);
    const ids = zones.flatMap((z) => [z.chief, z.deputy]);
    assert.equal(new Set(ids).size, 26);
    assert.ok(
      ids.every((i) => i > 0 && s.officers[i].hired && !available(s, i)),
    );
    assert.equal(
      s.officers.filter((_, i) => i > 0 && available(s, i)).length,
      6,
    );
    assert.equal(s.authority.marches.length, 4);
    for (const m of s.authority.marches)
      assert.equal(
        s.officers[zones.find((z) => z.id === m.zone)!.chief].id,
        m.lord,
      );
    assert.deepEqual(slate(s), []);
    for (const [n, name] of songStaff.entries()) {
      const id = rebelId(priorOfficers + n);
      assert.equal(sovereigns[id], name);
      assert.equal(factions[id], name + "军");
      assert.ok(isRebel(id));
    }
    reload(s);
  }
});
test("手动换将、跨区调换与节钺约束不改变兵力", () => {
  const s = start(),
    [a, b, lord] = s.zones;
  const old = a.chief,
    dep = b.deputy,
    points = s.points;
  assert.match(exchange(s, lord.chief, old), /节钺/);
  assert.ok(exchange(s, a.chief, a.deputy));
  assert.equal(exchange(s, old, dep), "");
  assert.equal(s.points, points - 1);
  assert.equal(a.chief, dep);
  assert.equal(b.deputy, old);
  assert.equal(issueZone(s, { ...a, chief: 2, giveTo: -1 }), "");
  assert.ok(available(s, dep));
  assert.equal(issueZone(s, { ...lord, deputy: dep, giveTo: -1 }), "");
  assert.equal(totalArmy(s), 280000);
  reload(s);
});
test("旧档保留任命及空缺，按预览补任，过期名单不可重复执行", () => {
  const data = readFileSync(
    new URL("./fixtures/v66-council.json", import.meta.url),
    "utf8",
  );
  const s = decode(data),
    before = JSON.parse(data);
  assert.deepEqual(s.zones.slice(0,before.zones.length), before.zones);
  assert.equal(s.money, before.money);
  assert.equal(s.grain, before.grain);
  assert.deepEqual(s.officers.slice(0, priorOfficers), before.officers);
  const plan = slate(s),
    token = JSON.stringify(plan);
  assert.equal(plan.length, 22);
  assert.ok(fillStaff(s, "[]"));
  assert.equal(fillStaff(s, token), "");
  assert.ok(fillStaff(s, token));
  assert.equal(s.points, before.points - 1);
  assert.deepEqual(slate(s), []);
  reload(s);
});
test("枢密使荐将须御批，驳回不耗令，将领下月可自行上表", () => {
  const s = start();
  s.nextRaid = 90000;
  assert.equal(appointCabinet(s), "");
  pass(s, 29);
  assert.ok(!s.staffPetition);
  pass(s, 1);
  const { p, z } = currentPetition(s)!;
  assert.equal(p.author, at(s, "枢密使")!.name);
  assert.ok(business(s).some((x) => x.route === "军区换将"));
  assert.equal(s.officers[z[p.role]].name, p.current);
  const g = reload(s),
    points = g.points;
  assert.equal(verdictStaff(g, p.day, null), "");
  assert.equal(g.points, points);
  assert.match(g.counsel.minutes[0].result, /不准/);
  pass(g, 30);
  const r = currentPetition(g)!;
  assert.ok(r.p.personal);
  assert.equal(r.p.author, r.p.nominee);
  assert.notEqual(r.z.id, p.zone);
  assert.equal(verdictStaff(g, r.p.day, r.p.nominee), "");
  assert.equal(r.z[r.p.role], r.proposed);
  assert.equal(g.points, points - 1);
  assert.ok(!currentPetition(g));
  reload(g);
});
test("奏请可留中或改派，已占用人选与旧奏均不能覆盖新任", () => {
  const s = start();
  s.nextRaid = 90000;
  pass(s, 30);
  const r = currentPetition(s)!;
  pass(s, 30);
  assert.deepEqual(currentPetition(s)?.p, r.p);
  const g = reload(s);
  const alternate = g.officers.find(
    (o, i) => i > 0 && available(g, i) && o.id !== r.p.nominee,
  )!;
  assert.equal(verdictStaff(g, r.p.day, alternate.id), "");
  assert.equal(
    g.officers[g.zones.find((x) => x.id === r.z.id)![r.p.role]].id,
    alternate.id,
  );
  assert.match(g.counsel.minutes[0].result, /另命/);
  assert.ok(verdictStaff(g, r.p.day, null));
  reload(g);
  assert.equal(
    issueZone(s, { ...s.zones[0], chief: r.proposed, giveTo: -1 }),
    "",
  );
  assert.ok(verdictStaff(s, r.p.day, r.p.nominee));
  assert.equal(
    issueZone(s, {
      ...r.z,
      [r.p.role]: s.officers.findIndex((o) => o.id === alternate.id),
      giveTo: -1,
    }),
    "",
  );
  assert.ok(!s.staffPetition);
  assert.ok(verdictStaff(s, r.p.day, r.p.nominee));
  reload(s);
});
test("标准大宋常税两成，增收不提高税率，地方免征照常", () => {
  const s = start();
  assert.equal(monthlyTax(s), 10766);
  assert.equal(balance(s).net, 4458);
  assert.ok(s.cities.every((c) => c.rate === 20));
  const c = { ...s.cities[0], pop: 10000, wealth: 100 };
  assert.equal(assessment(c).due, 60);
  assert.equal(assessment({ ...c, owner: 0 }).due, 20);
  assert.equal(assessment(c, 20, "免征").due, 0);
  assert.equal(assessment(c, 20, "减半").due, 30);
  assert.equal(openFree(s), "");
  assert.equal(balance(s).net, 9160);
  assert.equal(s.money, 25000);
  reload(s);
});
test("在任将领可自行请解兵权，未批复前仍守原区", () => {
  const s = start();
  s.nextRaid = 90000;
  pass(s, 30);
  assert.equal(verdictStaff(s, s.day, null), "");
  pass(s, 29);
  const z = s.zones[0],
    o = s.officers[z.deputy];
  o.loyal = 52;
  pass(s, 1);
  const req = currentPetition(s)!;
  assert.ok(req.p.personal);
  assert.equal(req.p.author, o.name);
  assert.match(req.p.reason, /卸任/);
  assert.equal(s.officers[z.deputy], o);
  assert.ok(
    !valid({ ...s, staffPetition: { ...req.p, nominee: req.p.current } }),
  );
  assert.equal(verdictStaff(s, req.p.day, req.p.nominee), "");
  assert.ok(available(s, s.officers.indexOf(o)));
  reload(s);
});
