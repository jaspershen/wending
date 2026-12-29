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
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advance,
  choose,
  declareWar,
  zhouCampaign,
  type Game,
} from "./game.ts";
import { decode } from "./migration.ts";
import { appoint, candidates } from "./civil.ts";
import {
  briefing,
  chronicleTurn,
  decideStory,
  newChronicle,
  validChronicle,
} from "./chronicle.ts";

function base() {
  const s = zhouCampaign(1, 959);
  s.story = 3;
  s.extended = true;
  s.nextRaid = 99999;
  s.grain = 500000;
  s.money = 30000;
  return s;
}
const fixture = (file: string) =>
  readFileSync(
    new URL("./fixtures/" + file + ".json", import.meta.url),
    "utf8",
  );
const flood = () => decode(fixture("v35-chronicle"));
const reload = (s: Game) => decode(JSON.stringify(s));
function story(s: Game, d: number) {
  s.day = d;
  assert.ok(chronicleTurn(s));
  return s.chronicle.pending!.kind;
}
test("V34 继承档只增纪事，开局不会补扣旧灾损，新君收到初政之议", () => {
  const raw = fixture("v34-succession"),
    s = decode(raw);
  assert.deepEqual(s, {
    ...withGovernors(JSON.parse(raw)),
    version: 69,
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
  });
  assert.equal(story(s, 230), "新主初政");
  assert.match(s.chronicle.pending!.cause, /赵德昭/);
  assert.equal(decideStory(s, 230, 2), "");
  assert.notEqual(story(s, 320), "新主初政");
});
test("原有剧情优先，推进停在新事，暂缓读档后只可延揽一次，任职触发义仓", () => {
  const s = base();
  s.story = 0;
  advance(s, 30, () => 0.9, true);
  assert.equal(s.event, "河朔流民");
  assert.equal(s.chronicle.pending, null);
  assert.equal(choose(s, 0), "");
  advance(s, 30, () => 0.9, true);
  assert.equal(s.day, 20);
  const g = reload(s),
    money = g.money;
  assert.equal(g.chronicle.pending!.kind, "沈伦献策");
  assert.ok(appoint(g, "三司使", "沈伦"));
  assert.ok(!candidates(g, "三司使").some((p) => p.name === "沈伦"));
  assert.ok(decideStory(g, 19, 0));
  assert.equal(decideStory(g, 20, 0), "");
  assert.ok(decideStory(g, 20, 0));
  assert.equal(g.money, money - 300);
  assert.equal(appoint(g, "三司使", "沈伦"), "");
  const r = reload(g);
  assert.equal(story(r, 80), "义仓之议");
  const food = r.grain;
  assert.equal(decideStory(r, 80, 0), "");
  assert.equal(r.grain, food - 1500);
});
test("预览不动账，钱粮不足不能裁定，水利完工即减费，复耕跟随原州跨存档", () => {
  const s = flood(),
    e = s.chronicle.pending!,
    city = s.cities.find((c) => c.id === e.city)!;
  assert.equal(e.kind, "河堤告急");
  const copy = structuredClone(s);
  assert.match(briefing(s, e).options[0].preview, /500 两/);
  assert.deepEqual(s, copy);
  s.money = 250;
  s.grain = 0;
  assert.equal(decideStory(s, 80, 0), "库银不足");
  assert.equal(decideStory(s, 80, 1), "军粮不足");
  city.works[2] = -1;
  const preview = briefing(s, e).options[0].preview;
  assert.match(preview, /250 两/);
  assert.equal(decideStory(s, 80, 0), "");
  assert.equal(s.money, 0);
  assert.equal(s.chronicle.history[0].result, preview);
  const g = reload(s);
  g.day = 109;
  assert.equal(chronicleTurn(g), false);
  assert.equal(story(g, 110), "灾后归田");
  assert.equal(g.chronicle.pending!.city, e.city);
  assert.equal(g.chronicle.follow, null);
  assert.equal(decideStory(g, 110, 2), "");
  assert.ok(validChronicle(g));
});
test("逾期与急报同日仍只结算一次，州府自救不扣钱粮", () => {
  const s = flood(),
    c = s.cities.find((c) => c.id === s.chronicle.pending!.city)!;
  const before = [s.money, s.grain, c.wealth - 3, c.love - 5];
  s.day = 110;
  s.event = "边关急报";
  assert.equal(chronicleTurn(s), false);
  assert.equal(s.chronicle.pending, null);
  assert.match(s.chronicle.history[0].decision, /逾期.*州府自救/);
  s.event = "";
  assert.ok(decideStory(s, 80, 0));
  assert.deepEqual([s.money, s.grain, c.wealth, c.love], before);
});
test("待裁定或已修堤的州失守后不再拨款、复耕", () => {
  for (const paid of [true, false]) {
    const s = flood(),
      city = s.cities.find((c) => c.id === s.chronicle.pending!.city)!;
    if (paid) assert.equal(decideStory(s, 80, 0), "");
    const money = s.money;
    city.owner = 1;
    s.day = 110;
    assert.equal(chronicleTurn(s), false);
    assert.equal(s.money, money);
    assert.equal(s.chronicle.pending, null);
    assert.equal(s.chronicle.follow, null);
    if (!paid) assert.match(s.chronicle.history[0].result, /易主/);
  }
});
test("陈桥三路各有朝议，杯酒论兵实际影响石守信忠诚", () => {
  ["周廷问兵", "杯酒论兵", "藩镇立约"].forEach((kind, i) => {
    const s = base();
    s.day = 180;
    s.trust = 95;
    s.event = "陈桥驿变";
    assert.equal(choose(s, i), "");
    assert.equal(story(s, 200), kind);
    const o = s.officers.find((o) => o.id === "石守信")!,
      loyal = o.loyal;
    assert.equal(decideStory(s, 200, 1), "");
    if (i === 1) assert.equal(o.loyal, loyal - 8);
  });
});
test("多线交战与邻国吞并改变来报，不消耗列国随机种子", () => {
  const s = base(),
    seed = s.world.seed;
  for (const i of [1, 3]) assert.equal(declareWar(s, i), "");
  assert.equal(story(s, 20), "两线争饷");
  s.wars[1] = false;
  assert.equal(decideStory(s, 20, 0), "");
  assert.equal(s.chronicle.history[0].decision, "事过境迁");
  s.world.news.unshift({
    kind: "吞并",
    day: 60,
    a: 4,
    b: 5,
    city: 0,
    detail: "吴越失守",
  });
  assert.equal(story(s, 80), "邻邦易帜");
  assert.match(s.chronicle.pending!.cause, /后蜀吞并吴越/);
  assert.equal(s.world.seed, seed);
});
test("吕余庆可任知州，曹彬只在在野时来谒，沿用原将领名册", () => {
  const s = base(),
    size = s.officers.length;
  for (const d of [20, 80]) {
    story(s, d);
    decideStory(s, d, 2);
  }
  assert.equal(story(s, 140), "吕余庆入幕");
  assert.equal(decideStory(s, 140, 0), "");
  assert.equal(appoint(s, "开封", "吕余庆"), "");
  assert.equal(story(s, 200), "久旱伤禾");
  decideStory(s, 200, 2);
  const hired = structuredClone(s);
  hired.officers.find((o) => o.id === "曹彬")!.hired = true;
  assert.notEqual(story(hired, 290), "曹彬来谒");
  assert.equal(story(s, 290), "曹彬来谒");
  assert.equal(decideStory(s, 290, 0), "");
  assert.equal(s.officers.length, size);
  assert.ok(s.officers.find((o) => o.id === "曹彬")!.hired);
});
test("长局纪事只保留最近三十六件，拒收非法州、重复人选和冲突后续", () => {
  const s = base();
  for (let i = 0; i < 45; i++) {
    const d = 20 + i * 90;
    story(s, d);
    decideStory(s, d, 2);
    assert.ok(validChronicle(s));
  }
  assert.equal(s.chronicle.history.length, 36);
  assert.equal(s.chronicle.history.at(-1)!.day, 20 + 9 * 90);
  const t = flood();
  t.chronicle.pending!.city = "无此州";
  assert.throws(() => reload(t));
  const u = flood();
  u.chronicle.joined.push("沈伦");
  assert.throws(() => reload(u));
  const v = flood();
  v.chronicle.follow = { city: "开封", due: 90 };
  assert.throws(() => reload(v));
});
