import { withGovernors } from "./legacy-roster.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  zhouCampaign,
  advance,
  check,
  valid,
  buyGrain,
  rations,
  type Game,
} from "./game.ts";
import { appoint, decree, ministries, at } from "./civil.ts";
import { decode } from "./migration.ts";
import {
  appointCabinet,
  submitPapers,
  convene,
  resolve,
  rule,
  subject,
  due,
  topics,
  evaluate,
  meetingChanged,
  type Topic,
} from "./deliberation.ts";

function base() {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.nextRaid = 999;
  s.grain = 300000;
  return s;
}
function staffed() {
  const s = base();
  assert.equal(appointCabinet(s), "");
  return s;
}
function active() {
  const s = base();
  assert.equal(
    decree(
      s,
      { budget: 1200, auto: true, term: 1080, policy: "兴商富民" },
      true,
    ),
    "",
  );
  return s;
}
function reload(s: Game) {
  assert.ok(valid(s));
  const saved = decode(JSON.stringify(s));
  assert.deepEqual(saved, s);
  return saved;
}
function meet(s: Game, t: Topic, who = ministries, source = 0) {
  assert.equal(convene(s, t, who, source), "");
  return s.counsel.meeting!;
}
test("旧档只增加空的奏折与朝议，无补扣、无追奏，原有中枢次日可主动上奏", () => {
  const raw = readFileSync(
    new URL("./fixtures/v30-court.json", import.meta.url),
    "utf8",
  );
  const {
    version,
    counsel,
    economy,
    intel,
    house,
    chronicle,
    embassy,
    desk,
    fiscal,
    recovery,
    survey,
    rivals,
    arsenal,
    league,
    schisms,
    foreign,
    annals,
    authority,
    startDay,
    revenue,
    rescues,
    politics,
    patents,
    careers,
    arms,
    theaters,
    ...old
  } = decode(raw);
  assert.deepEqual({ ...old, version: 30 }, withGovernors(JSON.parse(raw)));
  assert.equal(version, 70);
  assert.equal(counsel.papers.length, 0);
  const s = decode(raw);
  advance(s, 1);
  assert.ok(due(s).length);
  reload(s);
});
test("开府一令，先议后行，任命本身不花州政经费", () => {
  const s = base(),
    before = s.money;
  advance(s, 5);
  assert.equal(due(s).length, 0);
  assert.equal(appointCabinet(s), "");
  assert.equal(s.civil.budget, 0);
  assert.equal(s.civil.posts.length, 5);
  assert.equal(s.points, 99);
  assert.equal(s.money, before - 5 * 106);
  assert.equal(due(s).length, 2);
  assert.deepEqual(
    due(s).map((p) => p.seat),
    ["宰相", "枢密使"],
  );
  const g = reload(s);
  assert.ok(appointCabinet(s));
  submitPapers(s);
  assert.deepEqual(s, g);
});
test("中枢五职及地方知州轮流上奏，未批不执行，待批有上限", () => {
  const s = active();
  advance(s, 30);
  assert.equal(due(s).length, 6);
  for (const seat of ministries) assert.ok(due(s).some((p) => p.seat === seat));
  const local = due(s).find((p) => !ministries.includes(p.seat))!;
  assert.equal(local.motion.city, local.seat);
  assert.equal(new Set(due(s).map((p) => subject(p.motion))).size, 6);
  assert.ok(s.cities.every((c) => c.works.every((n) => n === 0)));
  advance(s, 30);
  assert.equal(due(s).length, 6);
  reload(s);
});
test("留中十日不扣政令，批语随档保留，驳回不重复执行", () => {
  const s = staffed();
  const p = due(s)[0];
  assert.equal(rule(s, p.id, "留中", "十日再陈"), "");
  assert.ok(rule(s, p.id, "照准"));
  assert.equal(s.points, 99);
  advance(s, 9);
  const g = reload(s);
  assert.ok(!due(g).some((t) => t.id === p.id));
  advance(g, 1);
  assert.equal(due(g).find((q) => q.id === p.id)?.note, "十日再陈");
  assert.equal(rule(g, p.id, "驳回", "不允"), "");
  assert.equal(g.counsel.minutes[0].note, "不允");
  assert.equal(g.points, 100);
  assert.ok(rule(g, p.id, "驳回"));
  assert.equal(g.civil.budget, 0);
  reload(g);
});
test("原折交付廷议可另采一案，朝议中途离线续议，只执行并计费一次", () => {
  const s = staffed(),
    p = due(s)[0];
  assert.equal(
    convene(s, p.topic, ministries.slice(0, 4), p.id, "试行一年"),
    "",
  );
  assert.ok(rule(s, p.id, "照准"));
  assert.ok(convene(s, p.topic, ministries));
  assert.equal(s.civil.budget, 0);
  const g = reload(s),
    t = g.counsel.meeting!;
  assert.equal(t.voices.length, 4);
  assert.equal(t.voices[0].name, p.name);
  assert.equal(g.counsel.papers[0].note, "试行一年");
  const n = t.voices.findIndex((v) => v.motion.act === "试办州政");
  assert.ok(n > 0);
  assert.equal(resolve(g, t.id, n, "依议"), "");
  assert.equal(g.civil.budget, 600);
  assert.equal(g.civil.posts.length, 123);
  assert.equal(g.civil.until, 360);
  assert.equal(g.points, 98);
  assert.equal(g.counsel.meeting, null);
  assert.equal(g.counsel.minutes[0].lines.length, 5);
  assert.ok(!due(g).some((t) => t.id === p.id));
  assert.ok(resolve(g, t.id, n));
  assert.equal(g.points, 98);
  reload(g);
});
test("召见名单不可伪造，退朝未决保留原折，中枢更替须重议", () => {
  const s = staffed(),
    p = due(s)[0];
  for (const seats of [["宰相"], ["宰相", "宰相"], ["宰相", "洛阳"]])
    assert.ok(convene(s, p.topic, seats));
  const t = meet(s, p.topic, ministries, p.id);
  assert.equal(resolve(s, t.id, -1), "");
  assert.equal(due(s)[0].id, p.id);
  const t2 = meet(s, "边防军备");
  const points = s.points;
  assert.equal(appoint(s, "枢密使", ""), "");
  check(s);
  assert.ok(meetingChanged(s));
  assert.ok(resolve(s, t2.id, 0));
  assert.equal(s.points, points - 1);
  assert.equal(resolve(s, t2.id, -1), "");
  reload(s);
});
test("州城失守撤折，原地点不会自动换成另一州", () => {
  const s = staffed(),
    p = due(s).find((p) => p.motion.city)!;
  const c = s.cities.find((c) => c.id === p.motion.city)!;
  c.owner = 3;
  check(s);
  assert.equal(
    due(s).some((v) => p.id === v.id),
    false,
  );
  assert.equal(s.counsel.minutes[0].result, "撤回");
  assert.ok(rule(s, p.id, "照准"));
  reload(s);
});
test("粮危当日加急，钱粮不足或政令用尽时不执行，足额后按现价入仓", () => {
  const s = staffed();
  s.grain = 6 * rations(s);
  advance(s, 1);
  const p = due(s).find((p) => p.urgent)!;
  assert.equal(p.seat, "三司使");
  const cost = p.motion.act === "小额购粮" ? 500 : 1500;
  s.money = cost - 1;
  const before = reload(s);
  assert.ok(rule(s, p.id, "照准"));
  assert.deepEqual(s, before);
  s.money = cost;
  s.points = 0;
  assert.ok(rule(s, p.id, "照准"));
  s.points = 2;
  const g = structuredClone(s);
  buyGrain(g, cost);
  assert.equal(rule(s, p.id, "照准"), "");
  assert.equal(s.grain, g.grain);
  assert.equal(s.money, g.money);
  assert.equal(s.points, 1);
  reload(s);
});
test("知州调换案需原任仍在，照准后职务和地方方针随档保存", () => {
  const s = active();
  advance(s, 20);
  const p = due(s).find((p) => p.motion.act === "调换知州")!;
  assert.equal(at(s, p.motion.city)?.name, p.motion.before);
  const old = reload(s);
  appoint(old, p.motion.city, "");
  assert.ok(rule(old, p.id, "照准"));
  assert.equal(rule(s, p.id, "照准"), "");
  assert.equal(at(s, p.motion.city)?.name, p.motion.after);
  reload(s);
});
test("每类议题有可执行方案，廷议费用与执行结果相符", () => {
  for (const topic of topics) {
    const s = active();
    s.grain = 32000;
    const t = meet(s, topic);
    assert.equal(t.voices.length, 5);
    assert.ok(new Set(t.voices.map((v) => subject(v.motion))).size >= 2);
    for (const [i, v] of t.voices.entries()) {
      const g = reload(s),
        p = g.points;
      assert.equal(evaluate(g, v.motion).error, "");
      assert.equal(resolve(g, t.id, i), "");
      assert.equal(g.points, p - 1);
      reload(g);
    }
  }
});
test("朝议不能执行超出议题的政令，坏档被拒绝，超长批语未写入", () => {
  const s = staffed(),
    t = meet(s, "粮饷筹措");
  assert.ok(resolve(s, t.id, 0, "字".repeat(101)));
  for (const patch of [
    { id: s.counsel.next },
    { topic: "军令" },
    { source: 500 },
    { voices: [] },
  ]) {
    const g = structuredClone(s);
    Object.assign(g.counsel.meeting!, patch);
    assert.throws(() => decode(JSON.stringify(g)));
  }
  const bad = structuredClone(s);
  bad.counsel.meeting!.voices[0].motion.act = "调换知州";
  assert.equal(valid(bad), false);
  assert.ok(resolve(s, t.id, 7));
  assert.ok(resolve(s, t.id, -2));
  reload(s);
});
