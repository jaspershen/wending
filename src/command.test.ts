import assert from "node:assert/strict";
import test from "node:test";
import {
  start,
  choose,
  council,
  valid,
  tick,
  finish,
  zhouCampaign,
  settleWar,
  issueZone,
  available,
  declareWar,
  disposeOfficer,
  type Game,
} from "./game.ts";
import {
  detained,
  foreignStaff,
  rivalFor,
  service,
  unemployed,
  onParole,
  historical,
} from "./command.ts";
import { district } from "./regions.ts";
import { posting } from "./people.ts";
import { proposal } from "./war.ts";
import { migrate } from "./migration.ts";

function verify(s: Game) {
  assert.ok(valid(s));
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(s))), s);
}

function appoint(s: Game, chief: number, deputy = -1) {
  return issueZone(s, { ...district(0, s), chief, deputy, giveTo: -1 });
}
function take(s: Game, city = 4) {
  assert.equal(start(s, city, 1, 8500, 3), "");
  finish(s, "大捷", s.fronts[0]);
}
test("开局八国各自任将，敌方在职人员不可直接招揽。后周在野将领可招募", () => {
  const s = zhouCampaign();
  s.glory = 100;
  for (const enemy of [1, 2, 3, 4, 5, 6, 9, 10]) {
    const posts = foreignStaff(s, enemy);
    assert.deepEqual(
      posts.map((p) => s.officers[p.id].name),
      historical[enemy].split(" "),
    );
    for (const { id, role, zone } of posts) {
      assert.equal(posting(s, id), zone.name + role);
      assert.equal(service(s, id), enemy);
      assert.ok(!unemployed(s, id));
      assert.ok(council(s, "招揽", id));
      assert.ok(appoint(s, id));
      assert.ok(!available(s, id));
    }
  }
  assert.equal(s.points, 100);
  for (const name of ["钱俶", "孟昶"])
    assert.ok(
      !unemployed(
        s,
        s.officers.findIndex((o) => o.name === name),
      ),
    );
  assert.equal(council(s, "招揽", 30), "");
  assert.equal(appoint(s, 30), "");
  verify(s);
});
test("同国三路不重复领兵，按实际对手俘虏副将，空缺由偏将率领", () => {
  const s = zhouCampaign();
  for (const [city, leader] of [
    [4, 1],
    [126, 2],
    [127, 3],
  ])
    assert.equal(start(s, city, leader, 5000, 3), "");
  assert.deepEqual(
    s.fronts.map((b) => b.rival),
    ["杨业", "郭无为", ""],
  );
  assert.equal(posting(s, 24), "代州迎战中");
  verify(s);
  const clone = structuredClone(s);
  clone.fronts[1].rival = "杨业";
  assert.ok(!valid(clone));
  clone.fronts[1].rival = "萧思温";
  assert.ok(!valid(clone));
  finish(s, "大捷", s.fronts[2]);
  assert.equal(s.conflicts[0].generals.length, 0);
  finish(s, "大捷", s.fronts[1]);
  assert.ok(detained(s, 24) && !detained(s, 23));
  assert.equal(
    disposeOfficer(s, 0, 24, true, () => 0),
    "",
  );
  assert.equal(appoint(s, 24), "");
  assert.ok(disposeOfficer(s, 0, 24, false));
  verify(s);
});
test("灭国前即可招降新将，能任军区主副将、卸任再出征，不能兼任两职", () => {
  const s = zhouCampaign();
  take(s, 225);
  const id = s.officers.findIndex((o) => o.name === "梁延嗣");
  assert.equal(posting(s, id), "被俘待处置");
  assert.equal(posting(s, id + 1), "荆南军区主将");
  assert.ok(appoint(s, id));
  assert.equal(
    disposeOfficer(s, 0, id, true, () => 0),
    "",
  );
  assert.equal(s.officers[id].loyal, 55);
  assert.equal(service(s, id), s.side);
  assert.equal(appoint(s, 2, id), "");
  assert.equal(posting(s, id), "京畿军区副将");
  assert.equal(appoint(s, id), "");
  assert.equal(posting(s, id), "京畿军区主将");
  assert.ok(start(s, 4, id, 3000, 3));
  assert.equal(appoint(s, -1), "");
  assert.equal(start(s, 4, id, 3000, 3), "");
  assert.ok(appoint(s, id));
  assert.equal(s.fronts[0].leader, id);
  assert.equal(s.fronts[0].rival, "杨业");
  verify(s);
});
test("释放后本战不再领兵，议和后重回原军，下一战可再次被俘", () => {
  const s = zhouCampaign();
  take(s);
  assert.equal(disposeOfficer(s, 0, 23, false), "");
  assert.ok(onParole(s, 23));
  assert.ok(!unemployed(s, 23));
  assert.equal(rivalFor(s, 1, 3), "郭无为");
  verify(s);
  assert.equal(settleWar(s, 1, proposal(s, s.conflicts[0])), "");
  assert.equal(rivalFor(s, 1, 3), "杨业");
  s.truce[1] = 0;
  assert.equal(start(s, 3, 2, 8500, 3), "");
  finish(s, "大捷", s.fronts[0]);
  assert.ok(detained(s, 23));
  assert.equal(s.conflicts[0].generals[0].action, "释放");
  assert.equal(
    disposeOfficer(s, 1, 23, true, () => 0),
    "",
  );
  verify(s);
});
test("敌人发动进攻时分派未出战的将领，守城大捷能俘将", () => {
  const s = zhouCampaign();
  assert.equal(start(s, 4, 1, 3500, 3), "");
  s.raidOwner = 1;
  s.event = "边关急报";
  s.ambush = 2;
  assert.equal(choose(s, 0), "");
  assert.equal(s.battle!.rival, "郭无为");
  assert.equal(posting(s, 24), "潞州出征中");
  verify(s);
  finish(s, "大捷");
  assert.ok(detained(s, 24) && !detained(s, 23));
  verify(s);
});
test("敌将统率参与伤害结算，败退不俘敌将，敌将胜后记功", () => {
  const s = zhouCampaign();
  start(s, 4, 1, 5000, 3);
  const other = structuredClone(s);
  other.officers[23].skill = 45;
  tick(s, s.fronts[0]);
  tick(other, other.fronts[0]);
  const left = (g: Game) => g.fronts[0].ours.reduce((a, b) => a + b);
  assert.ok(left(s) < left(other));
  finish(s, "败退", s.fronts[0]);
  assert.equal(s.officers[23].merit, 1);
  assert.ok(!detained(s, 23));
  verify(s);
});
test("陈桥易帜时低忠诚降将离任，原战事不重复抓取，自立后周将可迎战", () => {
  const s = zhouCampaign();
  take(s);
  disposeOfficer(s, 0, 23, true, () => 0);
  appoint(s, 23);
  s.event = "陈桥驿变";
  assert.equal(choose(s, 2), "");
  assert.ok(!s.officers[23].hired);
  assert.notEqual(rivalFor(s, 1, 3), "杨业");
  assert.equal(declareWar(s, 0), "");
  assert.ok(foreignStaff(s, 0).length);
  assert.ok(foreignStaff(s, 0).every(({ id }) => !s.officers[id].hired));
  verify(s);
});
test("第14版旧档保留旧有招募和俘册，给进行中的战场补上可用敌将，新档拒绝丢将", () => {
  const s = zhouCampaign();
  s.officers[23].hired = true;
  assert.equal(start(s, 4, 1, 3500, 3), "");
  const raw = JSON.parse(JSON.stringify(s));
  raw.version = 14;
  raw.points = 4;
  raw.wars.length = raw.truce.length = 11;
  raw.officers = raw.officers.slice(0, 30);
  delete raw.fronts[0].rival;
  raw.conflicts[0].generals.push({ id: 24, action: "待处置" });
  const g = migrate(raw);
  assert.equal(g.fronts[0].rival, "");
  assert.ok(detained(g, 24) && g.officers[23].hired);
  assert.ok(g.officers.some((o) => o.name === "梁延嗣"));
  verify(g);
  g.officers.pop();
  assert.throws(() => migrate(g));
});
test("八国守将与来犯将领均可被俘招降并任命，原国君不列入将领名册", () => {
  for (const enemy of [1, 2, 3, 4, 5, 6, 9, 10]) {
    const s = zhouCampaign();
    declareWar(s, enemy);
    const staff = foreignStaff(s, enemy);
    for (const { id } of staff) {
      s.raidOwner = enemy;
      s.event = "边关急报";
      s.ambush = 2;
      assert.equal(choose(s, 0), "");
      assert.equal(s.battle!.rival, s.officers[id].id);
      finish(s, "大捷");
      s.battle = null;
      assert.equal(
        disposeOfficer(s, 0, id, true, () => 0),
        "",
      );
    }
    assert.equal(appoint(s, staff[0].id, staff[1].id), "");
    assert.deepEqual(foreignStaff(s, enemy), []);
    assert.equal(rivalFor(s, enemy, 2), "");
    verify(s);
  }
});
