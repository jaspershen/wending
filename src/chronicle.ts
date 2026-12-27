import { realmName } from "./foreign.ts";
import { record as inscribe } from "./annals.ts";
import { cash as postCash } from "./accounts.ts";
import { inactive } from "./careers.ts";
import { clamp, date, fmt, log, type Game } from "./game.ts";
import { captor, rejoin } from "./captivity.ts";
import { unemployed } from "./command.ts";
import { hasWater } from "./works.ts";
import { quote } from "./economy.ts";
import { danger } from "./loyalty.ts";

const categories = {
  沈伦献策: "人物",
  吕余庆入幕: "人物",
  曹彬来谒: "人物",
  义仓之议: "朝政",
  河堤告急: "灾情",
  久旱伤禾: "灾情",
  飞蝗过境: "灾情",
  灾后归田: "民生",
  杯酒论兵: "朝政",
  周廷问兵: "朝政",
  藩镇立约: "朝政",
  新主初政: "朝政",
  两线争饷: "军国",
  邻邦易帜: "军国",
  商旅请援: "民生",
  州民请命: "民生",
  边仓空虚: "军国",
} as const;
type Kind = keyof typeof categories;
type Episode = {
  kind: Kind;
  day: number;
  city: string;
  cause: string;
  gen: number;
  side: number;
};
type RecordEntry = Episode & { end: number; decision: string; result: string };
export const category = (e: Episode) => categories[e.kind];
export const duration = 30;
export const scholars = ["沈伦", "吕余庆"];
export function newChronicle() {
  return {
    pending: null as Episode | null,
    next: 0,
    seen: [] as Kind[],
    joined: [] as string[],
    follow: null as { city: string; due: number } | null,
    history: [] as RecordEntry[],
    lastRealm: 0,
    generation: 1,
  };
}
type City = Game["cities"][number];
const official = (s: Game, name: string) =>
  s.civil.posts.find((p) => p.name === name);
const current = (s: Game, e: Episode) =>
  s.cities.find((c) => c.id === e.city && c.owner === s.side);
const present = (s: Game, i: number) =>
  i > 0 && s.officers[i].hired && !inactive(s, i) && !captor(s, i);
const cao = (s: Game) => s.officers.findIndex((o) => o.id === "曹彬");
const wars = (s: Game) =>
  s.wars.flatMap((v, i) => (v ? [realmName(s, i)] : []));
const flooded = new Set("开封 郑州 滑州 澶州 卫州 郓州 曹州 濮州".split(" "));
const flood = (k: Kind) => categories[k] === "灾情";
const general = (s: Game) =>
  s.officers.findIndex((o, i) => o.id === "石守信" && present(s, i));
const activeRoute = (s: Game, city: string) =>
  s.economy.routes.some((r) => r.from === city && quote(s, r).reason);
const elevated = (s: Game) =>
  s.side === 7 && general(s) > 0 && s.house.gen === 1;
function invalidReason(s: Game, e: Episode) {
  if (!current(s, e)) return "该州已易主，原议作罢";
  if (e.side !== s.side || e.gen !== s.house.gen) return "朝局已变，旧议作罢";
  switch (e.kind) {
    case "曹彬来谒":
      return unemployed(s, cao(s)) ? "" : "曹彬已有去处";
    case "义仓之议":
      return official(s, "沈伦") ? "" : "沈伦已卸任";
    case "杯酒论兵":
      return elevated(s) ? "" : "石守信已不在朝";
    case "两线争饷":
      return wars(s).length < 2 ? "多线战事已经缓和" : "";
    case "商旅请援":
      return activeRoute(s, e.city) ? "" : "商路已复通或撤销";
    default:
      return "";
  }
}
// Draw only from the current realm. Reading the world seed never advances the diplomatic simulation.
function propose(s: Game, own: City[]): Episode {
  const z = s.chronicle,
    h = s.house;
  const unseen = (k: Kind) => !z.seen.includes(k);
  const first = (kind: Kind, cause: string, c = s.cities[s.hq]): Episode => ({
    kind,
    city: c.id,
    cause,
    day: s.day,
    gen: h.gen,
    side: s.side,
  });
  const weakest = own.reduce((a, b) => (a.love < b.love ? a : b));
  const last = z.history.slice(0, 2);
  const recent = (k: Kind) => last.some((v) => v.kind === k);
  if (h.gen > z.generation && s.day - h.since <= 120) {
    z.generation = h.gen;
    return first("新主初政", s.officers[0].name + "继位，百官请定新政。");
  }
  if (s.path && unseen("杯酒论兵") && elevated(s))
    return first("杯酒论兵", "大宋已立，石守信仍在麾下。");
  if (s.path && s.side === 0 && unseen("周廷问兵"))
    return first("周廷问兵", "陈桥之后，你选择继续效忠后周。");
  if (s.side === 8 && unseen("藩镇立约"))
    return first(
      "藩镇立约",
      "自立之后，辖下已有 " + own.length + " 州。",
      weakest,
    );
  const enemy = wars(s);
  if (enemy.length >= 2 && !recent("两线争饷"))
    return first(
      "两线争饷",
      "同时与" +
        enemy.slice(0, 3).join("、") +
        "等 " +
        enemy.length +
        " 方交战。",
    );
  const annexed = s.world.news.find(
    (n) => n.kind === "吞并" && n.day > z.lastRealm && s.day - n.day <= 120,
  );
  if (annexed && !recent("邻邦易帜")) {
    z.lastRealm = annexed.day;
    return first(
      "邻邦易帜",
      date(annexed.day) +
        "，" +
        realmName(s, annexed.a) +
        "吞并" +
        realmName(s, annexed.b) +
        "。",
    );
  }
  if (h.gen === 1 && s.day < 7200 && unseen("沈伦献策"))
    return first("沈伦献策", "幕府收到一册新编仓簿，请你过目。");
  if (official(s, "沈伦") && unseen("义仓之议"))
    return first("义仓之议", "沈伦在任，呈上各州粮价与仓储图。", weakest);
  const route = s.economy.routes.find(
    (r) => own.some((c) => c.id === r.from) && !!quote(s, r).reason,
  );
  if (route && !recent("商旅请援"))
    return first(
      "商旅请援",
      route.from +
        "至" +
        route.to +
        "商路因" +
        quote(s, route).reason +
        "停运。",
      own.find((c) => c.id === route.from)!,
    );
  if (weakest.love < 45 && !recent("州民请命"))
    return first(
      "州民请命",
      weakest.name + "民心降至 " + weakest.love + "，百姓联名上书。",
      weakest,
    );
  if ((last[0] && flood(last[0].kind)) || last[0]?.kind === "灾后归田") {
    if (s.day < 7200 && h.gen === 1 && unseen("吕余庆入幕"))
      return first("吕余庆入幕", "地方举荐吕余庆，愿来整肃州政。", weakest);
    if (
      h.gen === 1 &&
      s.day < 10800 &&
      unseen("曹彬来谒") &&
      unemployed(s, cao(s))
    )
      return first("曹彬来谒", "曹彬尚在野，投帖求见。");
    if (!recent("边仓空虚") && s.grain < 12000)
      return first(
        "边仓空虚",
        "军粮仅余 " + fmt(s.grain) + " 石，边军请拨粮。",
      );
    return first("州民请命", weakest.name + "百姓请求整修乡里。", weakest);
  }
  const month = ((Math.floor(s.day / 30) + 6) % 12) + 1;
  const basin = own.filter((c) => flooded.has(c.id));
  const wet =
    basin.length > 0 && month >= 6 && month <= 9 && !recent("河堤告急");
  const kind = wet
    ? "河堤告急"
    : !recent("飞蝗过境") && month >= 5 && month <= 10
      ? "飞蝗过境"
      : "久旱伤禾";
  const eligible = wet ? basin : own;
  const risk = (c: City) =>
    100 -
    c.love +
    Math.floor((100 - c.wealth) / 3) -
    (hasWater(c) ? 45 : 0) +
    (Math.abs(Math.imul(c.id.charCodeAt(0), s.world.seed ^ s.day)) % 31);
  const target = eligible.reduce((a, b) => (risk(a) > risk(b) ? a : b));
  return first(
    kind,
    target.name +
      "民心 " +
      target.love +
      "，富裕 " +
      target.wealth +
      "，" +
      (hasWater(target) ? "已有水利，灾损减轻。" : "尚无完工水利。"),
    target,
  );
}

type Effect = {
  cash?: number;
  food?: number;
  love?: number;
  wealth?: number;
  wall?: number;
  glory?: number;
  trust?: number;
  fear?: number;
  drill?: number;
  loyal?: number;
  invite?: string;
  repair?: boolean;
};
type Choice = { title: string; effect: Effect };
const option = (title: string, effect: Effect): Choice => ({ title, effect });
export function sceneFor(s: Game, e: Episode) {
  const c = current(s, e);
  const story = (body: string, choices: Choice[], source = "") => ({
    body,
    choices,
    source,
  });
  const pass = option("暂不采纳", {});
  switch (e.kind) {
    case "沈伦献策":
      return story(
        "沈伦将军仓和民仓分列两页。若留他掌账，日后可再议借粮济民。眼下，也可只取他的赈济之策。",
        [
          option("延揽沈伦", { cash: 300, invite: "沈伦" }),
          option("依策赈济", { food: 800, love: 9, glory: 2 }),
          pass,
        ],
        "《宋史》卷二六四记沈伦在赵匡胤幕府理财，曾为饥民请贷军粮。",
      );
    case "吕余庆入幕":
      return story(
        "军市散后，铺户纷纷来告军卒赊取货物。吕余庆愿查清旧账，追究扰民之责。",
        [
          option("延揽吕余庆", { cash: 300, invite: "吕余庆" }),
          option("当庭整饬军纪", { drill: 4, trust: -3, love: 8 }),
          pass,
        ],
        "《宋史》卷二六三载吕余庆曾在蜀地惩治侵扰商贩的军校。",
      );
    case "曹彬来谒":
      return story(
        "曹彬带来一幅行军图。几处可夜渡的浅滩、各营换马的驿站，都用朱笔圈了出来。",
        [
          option("授以军职，听候调遣", { cash: 600, invite: "曹彬" }),
          option("采纳练兵之法", { food: 600, drill: 5 }),
          pass,
        ],
      );
    case "义仓之议":
      return story(
        "沈伦把上次的仓簿摊在案前。青黄不接，借出军粮能保住春耕，也会减薄行军储备。",
        [
          option("开仓贷谷", { food: 1500, love: 12, wealth: 5, glory: 3 }),
          option("出钱雇工修仓", { cash: 360, wealth: 4, wall: 4 }),
          option("留粮备战", { trust: 2, love: -2 }),
        ],
      );
    case "河堤告急":
    case "久旱伤禾":
    case "飞蝗过境": {
      const protectedCity = c && hasWater(c);
      const body =
        e.kind === "河堤告急"
          ? "河水漫过堤脚，堤上火把连成一线。县吏催请先救堤，乡老求先救人。"
          : e.kind === "久旱伤禾"
            ? "数旬不雨，旧渠露底。农户正拆下水车，准备举家迁走。"
            : "蝗群落在初熟的田里。乡民要连夜驱蝗，州仓却已挤满求粮的人。";
      return story(body, [
        option(
          e.kind === "河堤告急"
            ? "拨款抢修河堤"
            : e.kind === "久旱伤禾"
              ? "雇工引水"
              : "雇民扑蝗",
          { cash: protectedCity ? 250 : 500, love: 6, repair: true },
        ),
        option("开仓救急", {
          food: protectedCity ? 500 : 1000,
          love: 8,
          wealth: protectedCity ? -1 : -2,
        }),
        option("交州府自救", {
          love: protectedCity ? -2 : -5,
          wealth: protectedCity ? -1 : -3,
        }),
      ]);
    }
    case "灾后归田":
      return story(
        "上回拨款救灾后，流离的农户陆续回乡。田契散失，州府请示如何复耕。",
        [
          option("给种重耕", { food: 600, wealth: 9, love: 5 }),
          option("重核地籍", { cash: 200, wealth: 6, glory: 2 }),
          option("准民自行复业", { wealth: 2 }),
        ],
      );
    case "杯酒论兵":
      return story(
        "酒过三巡，石守信放下酒盏，问起宿将去留。是厚待旧人以安军心，还是申明军令、收拢兵权？各营主将暂留原职。",
        [
          option("厚赐宿将", { cash: 800, trust: 6, loyal: 12 }),
          option("严明中枢军令", { drill: 7, glory: 4, loyal: -8 }),
          option("维持旧制", {}),
        ],
        "《宋史纪事本末》卷一记宋初君臣饮宴议兵权。此处结局由你决定。",
      );
    case "周廷问兵":
      return story(
        "朝中有人问，你既已奉诏，何以仍握重兵？亲信劝你公开军籍，也有人主张关起营门专心操练。",
        [
          option("呈送军籍", { fear: -15, trust: -3 }),
          option("犒军示信", { cash: 500, trust: 7, fear: 3 }),
          pass,
        ],
      );
    case "藩镇立约":
      return story("诸州来使请你立下约书，定下军民两事孰先。", [
        option("出资安民", { cash: 400, love: 10, glory: 4 }),
        option("集中修城", { love: -4, wall: 12, drill: 3 }),
        pass,
      ]);
    case "新主初政":
      return story("新君临朝，百官等候第一道诏令。将领盼犒赏，百姓盼宽政。", [
        option("颁赦安民", { cash: 450, glory: 6, love: 10 }),
        option("赐宴诸军", { food: 1200, trust: 7, drill: 3 }),
        option("奉行旧政", {}),
      ]);
    case "两线争饷":
      return story("两路催饷的使者同抵驿馆。军粮有限，如何稳住各军？", [
        option("加发军饷", { cash: 750, trust: 9 }),
        option("合营轮训", { food: 700, drill: 6, trust: 2 }),
        option("严令就地节用", { trust: -3 }),
      ]);
    case "邻邦易帜":
      return story("邻国旧臣携家眷叩关，边将请示是开门安置，还是加固门户。", [
        option("拨粮接济", { food: 900, love: 6, glory: 4 }),
        option("加固关防", { cash: 400, wall: 10, trust: 3 }),
        pass,
      ]);
    case "商旅请援":
      return story(
        "商队困在驿舍，货物眼看就要霉坏。商户请求朝廷接济，商路仍需等沿途恢复通行。",
        [
          option("出钱收储货物", { cash: 350, wealth: 6, love: 4 }),
          option("开仓接济商队", { food: 500, love: 6 }),
          option("听商户自筹", { wealth: -2 }),
        ],
      );
    case "州民请命":
      return story("耆老呈上联名状，请修桥市。军吏想把这笔钱留给军营。", [
        option("修桥兴市", { cash: 360, wealth: 6, love: 6 }),
        option("施粥安民", { food: 600, love: 7 }),
        option("维持现状", {}),
      ]);
    case "边仓空虚":
      return story(
        "军需官请求拨给最后一批车马，先把现粮送往军营。此议不增加军粮，缺粮仍须购入。",
        [
          option("雇车转运", { cash: 260, trust: 5 }),
          option("令士卒自运", { drill: -2, trust: 2 }),
          pass,
        ],
      );
  }
}

function effects(s: Game, e: Episode, choice: Choice, apply: boolean) {
  const f = choice.effect,
    c = current(s, e)!;
  const changes: string[] = [];
  if (
    e.kind === "杯酒论兵" &&
    s.authority.marches.length &&
    choice.title !== "维持旧制"
  ) {
    const soft = choice.title === "厚赐宿将";
    changes.push(soft ? "各镇戒备 −12" : "各镇控制 +5（至多 99），戒备 +10");
    if (apply)
      for (const m of s.authority.marches) {
        m.tension = Math.min(100, Math.max(0, m.tension + (soft ? -12 : 10)));
        if (!soft) m.control = Math.min(99, m.control + 5);
      }
  }
  function change(
    label: string,
    before: number,
    delta: number | undefined,
    set: (n: number) => void,
    min = 0,
  ) {
    if (!delta) return;
    const after = clamp(before + delta, min);
    if (apply) set(after);
    changes.push(label + " " + before + " → " + after);
  }
  if (f.cash) {
    changes.push("支出 " + fmt(f.cash) + " 贯");
    if (apply) postCash(s, "赈济杂支", f.cash);
  }
  if (f.food) {
    changes.push("耗粮 " + fmt(f.food) + " 石");
    if (apply) s.grain -= f.food;
  }
  change(c.name + "民心", c.love, f.love, (n) => (c.love = n));
  change(c.name + "富裕", c.wealth, f.wealth, (n) => (c.wealth = n), 1);
  change(c.name + "城防", c.wall, f.wall, (n) => (c.wall = n));
  change("军心", s.trust, f.trust, (n) => (s.trust = n));
  change("训练", s.drill, f.drill, (n) => (s.drill = n), 20);
  change("声望", s.glory, f.glory, (n) => (s.glory = n));
  change("猜忌", s.fear, f.fear, (n) => (s.fear = n));
  if (f.loyal) {
    const o = s.officers[general(s)];
    change(o.name + "忠诚", o.loyal, f.loyal, (n) => {
      o.loyal = n;
      if (n > danger) o.honors.warned = -1;
    });
  }
  if (f.invite) {
    if (f.invite === "曹彬") {
      if (apply) {
        const i = cao(s);
        rejoin(s, i);
        s.officers[i].hired = true;
        s.officers[i].loyal = 65;
      }
      changes.push("曹彬归队，忠诚 65，可任命领军");
    } else {
      if (apply) s.chronicle.joined.push(f.invite);
      changes.push(f.invite + "列入文官人选，可任中枢或知州");
    }
  }
  if (f.repair) {
    if (apply) s.chronicle.follow = { city: e.city, due: s.day + 30 };
    changes.push("30 日后复议灾后归田");
  }
  return changes.join("，") || "不动用钱粮，维持现状";
}
function archive(s: Game, e: Episode, decision: string, result: string) {
  const z = s.chronicle;
  inscribe(s, "朝政", e.kind + "，" + decision + "。" + result);
  z.history.unshift({ ...e, end: s.day, decision, result });
  z.history.length = Math.min(z.history.length, 36);
  z.pending = null;
  log(s, "天下纪事 · " + e.kind + " · " + decision + "。" + result);
}
export function briefing(s: Game, e: Episode) {
  const { body, choices, source } = sceneFor(s, e);
  const stale = invalidReason(s, e);
  return {
    body,
    source,
    stale,
    options: choices.map((o) => ({
      title: o.title,
      preview: stale || effects(s, e, o, false),
      error:
        stale ||
        (s.money < (o.effect.cash ?? 0)
          ? "库钱不足"
          : s.grain < (o.effect.food ?? 0)
            ? "军粮不足"
            : ""),
    })),
  };
}
export function decideStory(s: Game, day: number, index: number) {
  const e = s.chronicle.pending;
  if (!e || e.day !== day || !Number.isInteger(index) || index < 0 || index > 2)
    return "此事已变，请重新核对";
  if (s.event || s.battle || s.ending) return "请先处理当前事务";
  reconcileStory(s);
  if (!s.chronicle.pending) return "";
  const { options } = briefing(s, e);
  if (options[index].error) return options[index].error;
  const pick = sceneFor(s, e).choices[index];
  archive(s, e, pick.title, effects(s, e, pick, true));
  return "";
}
export function reconcileStory(s: Game) {
  const e = s.chronicle.pending;
  if (!e) return;
  const reason = invalidReason(s, e);
  if (reason) archive(s, e, "事过境迁", reason);
  else if (s.day >= e.day + duration) {
    const fallback = sceneFor(s, e).choices[2];
    archive(s, e, "逾期 · " + fallback.title, effects(s, e, fallback, true));
  }
}
export function chronicleTurn(s: Game) {
  const z = s.chronicle;
  reconcileStory(s);
  if (s.event || s.battle || s.ending || z.pending) return false;
  if (z.follow && z.follow.due <= s.day) {
    const { city } = z.follow;
    z.follow = null;
    if (s.cities.some((c) => c.owner === s.side && c.id === city)) {
      z.pending = {
        kind: "灾后归田",
        city,
        day: s.day,
        gen: s.house.gen,
        side: s.side,
        cause: city + "上次获拨赈灾款，州府送达复耕名册。",
      };
    } else log(s, city + "已失守，灾后复耕之议暂停。");
  }
  if (!z.pending) {
    if (s.day < z.next || s.day % 30 !== 20) return false;
    const own = s.cities.filter((c) => c.owner === s.side);
    if (!own.length) return false;
    z.pending = propose(s, own);
  }
  if (!z.seen.includes(z.pending.kind)) z.seen.push(z.pending.kind);
  z.next = s.day + (s.day - s.startDay < 180 ? 60 : 90);
  log(
    s,
    "天下纪事 · " +
      z.pending.kind +
      "，请于" +
      date(s.day + duration) +
      "前裁定。",
  );
  return true;
}
export function validChronicle(s: Game) {
  const z = s.chronicle,
    day = (n: number) => Number.isSafeInteger(n) && n >= 0 && n <= s.day,
    kind = (k: Kind) => typeof k === "string" && Object.hasOwn(categories, k),
    text = (t: string) =>
      typeof t === "string" && t.length > 0 && t.length <= 300,
    city = (id: string) => s.cities.some((c) => c.id === id),
    episode = (e: Episode) =>
      e &&
      kind(e.kind) &&
      z.seen.includes(e.kind) &&
      day(e.day) &&
      city(e.city) &&
      text(e.cause) &&
      [0, 7, 8].includes(e.side) &&
      Number.isInteger(e.gen) &&
      e.gen >= 1 &&
      e.gen <= s.house.gen;
  return (
    !!z &&
    Number.isSafeInteger(z.next) &&
    z.next >= 0 &&
    z.next <= s.day + 90 &&
    day(z.lastRealm) &&
    Number.isInteger(z.generation) &&
    z.generation >= 1 &&
    z.generation <= s.house.gen &&
    Array.isArray(z.seen) &&
    z.seen.length <= Object.keys(categories).length &&
    z.seen.every(kind) &&
    new Set(z.seen).size === z.seen.length &&
    Array.isArray(z.joined) &&
    z.joined.length <= scholars.length &&
    z.joined.every(
      (n) =>
        scholars.includes(n) &&
        z.seen.includes(n === "沈伦" ? "沈伦献策" : "吕余庆入幕"),
    ) &&
    new Set(z.joined).size === z.joined.length &&
    (z.pending === null ||
      (episode(z.pending) &&
        z.follow === null &&
        !(z.pending.kind === "沈伦献策" && z.joined.includes("沈伦")) &&
        !(z.pending.kind === "吕余庆入幕" && z.joined.includes("吕余庆")))) &&
    (z.follow === null ||
      (!!z.follow &&
        city(z.follow.city) &&
        Number.isSafeInteger(z.follow.due) &&
        z.follow.due > 0 &&
        z.follow.due <= s.day + 30)) &&
    Array.isArray(z.history) &&
    z.history.length <= 36 &&
    z.history.every(
      (e, i) =>
        episode(e) &&
        day(e.end) &&
        e.end >= e.day &&
        text(e.decision) &&
        text(e.result) &&
        e.end <= (i ? z.history[i - 1].day : (z.pending?.day ?? s.day)),
    )
  );
}
