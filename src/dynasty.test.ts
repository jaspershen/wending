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
import { beginYear } from "./accounts.ts";
import { newFiscal } from "./accounts.ts";
import { newPolitics } from "./politics.ts";
import { newPatents } from "./patents.ts";
import { newCareers } from "./careers.ts";
import { newArms } from "./arms.ts";
import { newTheaters } from "./theaters.ts";
import { newDesk } from "./watch.ts";
import { newEmbassy } from "./embassy.ts";
import { newChronicle } from "./chronicle.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  assemble,
  CENTRAL,
  choose,
  imperialCommand,
  zhouCampaign,
  stagingSites,
  totalArmy,
  valid,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { courtPeople } from "./people.ts";
import { decree } from "./civil.ts";
import {
  abdicate,
  age,
  chosen,
  completed,
  designate,
  forecastHeir,
  houseTurn,
  newHouse,
  rank,
  rulerBio,
  statecraft,
  teach,
  traits,
  treat,
  year,
} from "./dynasty.ts";
const elder = "赵德昭",
  young = "赵德芳";
function base() {
  const s = zhouCampaign(1, 959);
  s.nextRaid = 99999;
  s.extended = true;
  s.story = 3;
  s.grain = 600000;
  s.money = 50000;
  return s;
}
function song() {
  const s = base();
  s.day = 180;
  s.event = "陈桥驿变";
  s.trust = 95;
  assert.equal(choose(s, 1), "");
  return s;
}
// Advance the full simulation so diplomacy, the court and birthdays all tick.
function until(s: Game, day: number) {
  s.money = 10000000;
  s.grain = 10000000;
  while (s.day < day) {
    const start = s.day;
    advance(s, Math.min(30, day - s.day), () => 0.9);
    assert.ok(s.day > start && valid(s), "simulation stopped at " + s.day);
  }
}
function reload(s: Game) {
  assert.ok(valid(s));
  const g = decode(JSON.stringify(s));
  assert.deepEqual(g, s);
  return g;
}
function prepare() {
  const s = song();
  designate(s, elder);
  teach(s, elder, 1);
  advance(s, 30);
  return s;
}
test("V33 迁移只增宗室，不改在途密探和军政账目", () => {
  const raw = readFileSync(
    new URL("./fixtures/v33-intel.json", import.meta.url),
    "utf8",
  );
  const s = decode(raw);
  assert.deepEqual(s, {
    ...withGovernors(JSON.parse(raw)),
    version: 68,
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
  });
  assert.ok(s.intel.orders.length);
  reload(s);
});
test("两子并行授课，读档不重复扣款，结课只一次，教养限六课", () => {
  const s = base(),
    money = s.money,
    points = s.points;
  assert.equal(teach(s, elder, 0), "");
  assert.ok(teach(s, elder, 2));
  assert.equal(teach(s, young, 1), "");
  assert.equal(s.money, money - 600);
  assert.equal(s.points, points - 2);
  advance(s, 29);
  assert.equal(completed(s.house.children[0]), 0);
  const g = reload(s);
  advance(g, 30);
  assert.equal(g.day, 30);
  assert.equal(g.house.unread, 2);
  assert.equal(traits(g, g.house.children[0])[0], 79);
  assert.equal(traits(g, g.house.children[1])[1], 84);
  houseTurn(g);
  assert.equal(g.house.news.length, 2);
  for (let i = 0; i < 5; i++) {
    assert.equal(teach(g, elder, 2), "");
    advance(g, 30);
  }
  assert.equal(completed(g.house.children[0]), 6);
  assert.ok(teach(g, elder, 1));
  reload(g);
});
test("陈桥前可立家嗣，建宋转太子，改立有代价且重复操作不扣款", () => {
  const s = base();
  assert.equal(designate(s, young), "");
  assert.equal(rank(s), "家嗣");
  assert.ok(abdicate(s, young));
  s.trust = 95;
  s.event = "陈桥驿变";
  assert.equal(choose(s, 1), "");
  assert.equal(rank(s), "太子");
  assert.equal(chosen(s)?.name, young);
  assert.ok(abdicate(s, young));
  const glory = s.glory;
  assert.equal(designate(s, elder), "");
  assert.equal(s.glory, glory - 5);
  const before = structuredClone(s);
  assert.ok(designate(s, elder));
  assert.ok(designate(s, "赵普"));
  assert.ok(abdicate(s, elder));
  assert.deepEqual(s, before);
  reload(s);
});
test("幼主交接遵循预览，个人战功另记，领土、军队、商路、朝议不变，读档保留新君", () => {
  const s = prepare();
  s.officers[0].merit = 7;
  const before = structuredClone(s),
    q = forecastHeir(s, chosen(s)!);
  assert.ok(abdicate(s, young));
  assert.equal(abdicate(s, elder), "");
  assert.equal(s.glory, q.glory);
  assert.equal(s.officers[1].loyal, before.officers[1].loyal + q.support);
  assert.equal(s.officers[0].id, "赵匡胤");
  assert.equal(s.officers[0].name, elder);
  assert.equal(s.officers[0].skill, 56);
  assert.equal(s.officers[0].merit, 0);
  assert.equal(s.house.history[0].merit, 7);
  for (const k of [
    "cities",
    "zones",
    "legions",
    "conflicts",
    "civil",
    "counsel",
    "intel",
    "economy",
    "money",
    "grain",
    "path",
    "day",
  ] as const)
    assert.deepEqual(s[k], before[k]);
  assert.equal(totalArmy(s), totalArmy(before));
  assert.equal(courtPeople(s, 7).ruler, elder);
  assert.match(rulerBio(s), /赵匡胤之子/);
  const g = reload(s);
  until(g, 8 * year);
  assert.equal(age(g), 16);
  assert.equal(g.officers[0].skill, 71);
  reload(g);
});
test("立储后课程提升州政，月报呈现加成，不加拨经费", () => {
  const s = song();
  assert.equal(
    decree(
      s,
      { budget: 1200, policy: "兴商富民", auto: true, term: 1080 },
      true,
    ),
    "",
  );
  designate(s, elder);
  assert.equal(statecraft(s), 0);
  teach(s, elder, 0);
  advance(s, 30);
  assert.equal(statecraft(s), 4);
  assert.match(s.civil.reports[0].lines.join(""), /宗室助政，施政效力 \+4%/);
  assert.equal(s.civil.budget, 1200);
  reload(s);
});
test("未立储寿终由长子继位，交接后暂停而非战败，下一代可以继续传位", () => {
  const s = song();
  s.day = 30 * year - 1;
  s.house.health = 1;
  const before = forecastHeir(s, s.house.children[0]);
  advance(s, 10, () => 0.9);
  assert.equal(s.house.gen, 2);
  assert.equal(s.day, 30 * year);
  assert.equal(s.officers[0].name, elder);
  assert.equal(s.house.history[0].reason, "寿终");
  assert.equal(s.house.history[0].named, false);
  assert.equal(s.ending, "");
  assert.equal(s.glory, before.glory);
  assert.equal(s.house.children.length, 2);
  const g = reload(s),
    next = g.house.children[1].name;
  designate(g, next);
  teach(g, next, 2);
  // Foreign invitations can pause the clock before the lesson finishes.
  until(g, g.day + 30);
  assert.equal(abdicate(g, next), "");
  assert.equal(g.house.gen, 3);
  assert.equal(g.officers[0].name, next);
  assert.equal(g.house.history.length, 2);
  reload(g);
});
test("御驾亲征中禁止主动传位，寿终时新主接掌军团，保留武将兵力和军令", () => {
  const s = prepare();
  s.day = 30 * year - 1;
  s.house.health = 2;
  designate(s, young);
  assert.equal(
    assemble(
      s,
      1,
      stagingSites(s, 1)[0],
      0,
      { name: "御营军", deputies: [1], generals: [] },
      [{ source: CENTRAL, count: 8000 }],
    ),
    "",
  );
  const units = structuredClone(s.legions[0].units);
  assert.equal(imperialCommand(s), "御营军");
  assert.ok(abdicate(s, young));
  advance(s, 1, () => 0.9);
  assert.equal(s.officers[0].name, young);
  assert.equal(s.house.gen, 2);
  assert.equal(imperialCommand(s), "御营军");
  assert.deepEqual(s.legions[0].units, units);
  assert.deepEqual(s.legions[0].banner.deputies, [1]);
  reload(s);
});
test("调养有资金、政令与年限约束，体力预警仅在越过阈值时发出", () => {
  const s = song();
  s.day = 20 * year;
  s.house.health = 31;
  houseTurn(s);
  assert.equal(s.house.health, 30);
  assert.equal(s.house.unread, 1);
  const cash = s.money;
  assert.equal(treat(s), "");
  assert.equal(s.house.health, 34);
  assert.equal(s.money, cash - 1000);
  assert.ok(treat(s));
  s.day += year;
  s.points = 0;
  assert.ok(treat(s));
  s.points = 1;
  s.money = 999;
  assert.ok(treat(s));
  s.money = 1000;
  assert.equal(treat(s), "");
  reload(s);
});
test("新君年满二十与二十四时产生下一代，生日不重复，长期传承可往返存档", () => {
  const s = prepare();
  abdicate(s, elder);
  assert.equal(s.house.children.length, 0);
  for (const n of [20, 24]) {
    until(s, s.house.birth + n * year);
    assert.equal(s.house.children.length, n === 20 ? 1 : 2);
    reload(s);
  }
  // Stress the archive in isolation beyond the forty-reign display limit.
  s.world.relations = [];
  for (let i = 0; i < 45; i++) {
    s.day = s.house.birth + 60 * year;
    beginYear(s); // This test skips the daily loop, including New Year.
    s.house.health = 1;
    houseTurn(s);
    assert.equal(s.house.gen, i + 3);
    assert.ok(valid(s));
  }
  assert.equal(s.house.history.length, 40);
  assert.equal(s.house.news.length, 30);
  reload(s);
});
test("伪造姓名、继承人、课程、纪事与体力被拒绝", () => {
  for (const change of [
    (s: Game) => (s.house.heir = "虚构"),
    (s: Game) => (s.house.children[0].due = s.day + 60),
    (s: Game) => (s.house.children[0].grades[0] = -1),
    (s: Game) => (s.house.unread = 99),
    (s: Game) => (s.house.health = 0),
  ]) {
    const s = base();
    change(s);
    assert.equal(valid(s), false);
    assert.throws(() => decode(JSON.stringify(s)));
  }
  const s = prepare();
  abdicate(s, elder);
  s.officers[0].name = "假名";
  assert.equal(valid(s), false);
  assert.throws(() => decode(JSON.stringify(s)));
});
