import { changeThreat } from "./league.ts";
import {
  type Game,
  clamp,
  fmt,
  report,
  capital,
  factions,
  cityDefense,
} from "./game.ts";
import { at, profile, reserve } from "./civil.ts";
import { cash, room, ceilingError } from "./accounts.ts";
import { assessment } from "./finance.ts";
import { depot, district } from "./regions.ts";
import { seats } from "./prefectures.ts";
import { domestic } from "./command.ts";

export const ways = ["攻取", "割让", "受降", "纳土"] as const;
export const plans = [
  "因俗而治",
  "赈粮安置",
  "互市通译",
  "合办乡学",
  "修复市廛",
] as const;
export type Plan = (typeof plans)[number];
export const measures: Record<
  Plan,
  { money: number; grain: number; text: string }
> = {
  因俗而治: {
    money: 0,
    grain: 0,
    text: "留用乡老，按原有习俗调解邻里纠纷，免用钱粮。",
  },
  赈粮安置: {
    money: 20,
    grain: 300,
    text: "各族流民共同领粮安家。安定 +9，民心 +6，旧部声势 −9，安置至多 600 人。",
  },
  互市通译: {
    money: 40,
    grain: 0,
    text: "聘请通译、统一市秤。富裕 +2，交融 +6。当月有商路纳税时，交融加成升至 +10。",
  },
  合办乡学: {
    money: 35,
    grain: 0,
    text: "各族子弟同堂，乡师互教语言。交融 +9。",
  },
  修复市廛: {
    money: 55,
    grain: 0,
    text: "合力修市。富裕 +5，安置至多 300 人。",
  },
};
export const agreements = ["乡老共议", "市约互保", "双语乡塾"] as const;
type Pact = (typeof agreements)[number];
export const promises: Record<Pact, string> = {
  乡老共议: "各族推举乡老调解争端。每月安定再增 3，旧部声势再降 4。",
  市约互保: "各地商户共定行规。每月富裕再增 1，交融再增 2。",
  双语乡塾: "师生互教乡音。每月交融再增 4，民心再增 1。",
};
export type Town = {
  city: string;
  former: number;
  since: number;
  way: (typeof ways)[number];
  plan: Plan;
  pact: Pact | "";
  calm: number;
  ties: number;
  risk: number;
  warned: number;
  settled: number;
  aid: number;
  spent: number;
  food: number;
  returned: number;
  last: string;
};
export function newRecovery() {
  return {
    towns: [] as Town[],
    last: -1,
    peace: false,
    news: [] as { day: number; text: string }[],
  };
}
const ids = new Map(seats.map(([name], i) => [name, i]));
export const indexOfTown = (t: Town) => ids.get(t.city)!;
// Regional scenarios use the original map. Redrawing an army district cannot change a petition.
export function requestOf(t: Town): { pact: Pact; story: string } {
  const area = seats[district(indexOfTown(t)).hub][0];
  if (area === "丰州")
    return {
      pact: "市约互保",
      story:
        "沿河各部赶马赴市，渡口常因水草与船资起争执。牧户请立市约，划定牧道与饮马处。",
    };
  if (["胪朐河", "阴山北麓"].includes(area))
    return {
      pact: "市约互保",
      story:
        "牧户逐水草迁营，部族首领请议冬夏牧场与马市通道，免使往来行旅惊扰畜群。",
    };
  if (["辽阳府", "锦州", "黄龙府"].includes(area))
    return {
      pact: "市约互保",
      story:
        "渤海、契丹与汉人商旅共用渡口，村老请定市约，置通译，恢复沿河贸易。",
    };
  if (["幽州", "云州", "临潢府", "奚王帐"].includes(area))
    return {
      pact: "市约互保",
      story: "汉、契丹与奚人商户同市，乡老请推举通译，让交易契据人人能懂。",
    };
  if (["太原", "夏州", "秦州"].includes(area))
    return {
      pact: "市约互保",
      story: "汉、沙陀与党项人家往来贩马，愿合议水草与路引之约。",
    };
  if (["广州", "桂州", "琼州"].includes(area))
    return {
      pact: "双语乡塾",
      story: "山村与海港的各族居民往来频繁，盼乡师以乡音讲解市约。",
    };
  if (["成都", "渝州", "兴元"].includes(area))
    return {
      pact: "双语乡塾",
      story: "山道重开，各族茶商和脚夫想合办乡塾，教子弟读写两地契书。",
    };
  return {
    pact: "乡老共议",
    story: "各族流民与本乡居民共用渡口，愿同推乡老议定田界与市规。",
  };
}
export const recordFor = (s: Game, id: string) =>
  s.recovery.towns.find((t) => t.city === id);
export const pendingTowns = (s: Game) =>
  s.recovery.towns.filter((t) => t.settled < 0);
export const byNeed = (a: Town, b: Town) =>
  b.risk - a.risk ||
  a.calm - b.calm ||
  a.since - b.since ||
  indexOfTown(a) - indexOfTown(b);
export const upkeep = (s: Game) =>
  pendingTowns(s).reduce((n, t) => n + measures[t.plan].money, 0);
export function news(s: Game, text: string, urgent = false) {
  const history = s.recovery.news;
  history.unshift({ day: s.day, text });
  history.length = Math.min(history.length, 36);
  if (urgent) report(s, "战后治理 · " + text);
}
export function acquire(s: Game, i: number, way: Town["way"]) {
  const c = s.cities[i],
    former = c.owner;
  if (former === s.side) return;
  if (way !== "纳土")
    changeThreat(
      s,
      former,
      way === "攻取" ? 6 : way === "割让" ? 3 : 1,
      way + " · " + c.name,
    );
  c.owner = s.side;
  const [calm, ties, risk, loss] =
    way === "攻取"
      ? [36, 20, 48, 8]
      : way === "割让"
        ? [56, 35, 30, 2]
        : way === "纳土"
          ? [72, 60, 15, 0]
          : [64, 42, 24, 0];
  c.wealth = Math.max(1, c.wealth - loss);
  s.recovery.towns.unshift({
    city: c.id,
    former,
    since: s.day,
    way,
    plan: "因俗而治",
    pact: "",
    calm,
    ties,
    risk,
    warned: -1,
    settled: -1,
    aid: -1,
    spent: 0,
    food: 0,
    returned: 0,
    last: "新附待治，月初首次考评。",
  });
}
export function pruneTowns(s: Game) {
  const r = s.recovery;
  r.towns = r.towns.filter(
    (t) => s.cities[indexOfTown(t)].owner === s.side && t.former !== s.side,
  );
}
function blocked(s: Game) {
  return s.event || s.battle || s.ending
    ? "请先处理当前事务"
    : s.points < 1
      ? "本旬政令已用尽"
      : "";
}
export function mandate(s: Game, targets: string[], plan: Plan) {
  const e = blocked(s);
  if (e) return e;
  if (
    !plans.includes(plan) ||
    !Array.isArray(targets) ||
    !targets.length ||
    new Set(targets).size !== targets.length
  )
    return "请核对州府与方针";
  const towns = targets.map((id) => recordFor(s, id));
  if (
    towns.some(
      (t) => !t || t.settled >= 0 || s.cities[indexOfTown(t)].owner !== s.side,
    )
  )
    return "只可安排待治州府";
  const changed = towns.filter((t): t is Town => !!t && t.plan !== plan);
  if (!changed.length) return "方针未变";
  for (const t of changed) t.plan = plan;
  s.points--;
  news(
    s,
    changed[0].city +
      (changed.length > 1 ? "等 " + changed.length + " 州" : "") +
      "改行「" +
      plan +
      "」，下月初执行。",
  );
  return "";
}
export function agree(s: Game, id: string, pact: Pact) {
  const e = blocked(s);
  if (e) return e;
  const t = recordFor(s, id);
  if (
    !t ||
    t.settled >= 0 ||
    t.pact ||
    t.ties < 40 ||
    !agreements.includes(pact)
  )
    return "交融达 40 可共立一次乡约";
  t.pact = pact;
  s.points--;
  news(s, id + "各族代表共立乡约「" + pact + "」。");
  return "";
}
export function aidError(s: Game, t: Town) {
  return (
    blocked(s) ||
    (t.settled >= 0
      ? "已转常治"
      : t.aid >= 0 && s.day - t.aid < 30
        ? "赈济后须隔 30 日"
        : s.money < 120 || s.grain < 600
          ? "需 120 两与 600 石常用粮"
          : ceilingError(s, "州政", 120))
  );
}
function settlePeople(s: Game, t: Town, count: number) {
  const c = s.cities[indexOfTown(t)],
    n = Math.min(c.refugees, count);
  c.refugees -= n;
  c.pop += n;
  t.returned += n;
}
function spend(s: Game, t: Town, money: number, grain: number) {
  cash(s, "州政", money);
  s.grain -= grain;
  t.spent += money;
  t.food += grain;
}
export function relief(s: Game, id: string) {
  const t = recordFor(s, id);
  if (!t) return "该州未接管";
  const err = aidError(s, t);
  if (err) return err;
  const c = s.cities[indexOfTown(t)];
  spend(s, t, 120, 600);
  s.points--;
  t.aid = s.day;
  t.calm = clamp(t.calm + 18);
  t.risk = clamp(t.risk - 35);
  t.warned = -1;
  c.love = clamp(c.love + 12);
  settlePeople(s, t, 500);
  news(s, id + "发放赈济，安定 +18，民心 +12，旧部声势 −35。");
  return "";
}
// A temporary levy expires during collection. Preserve its effective rate for this month's review.
export function levies(s: Game) {
  const rates = new Map<string, number>();
  if (s.day % 30 === 0)
    for (const t of pendingTowns(s))
      rates.set(t.city, assessment(s.cities[indexOfTown(t)]).percent);
  return rates;
}
export function conditions(s: Game, t: Town) {
  const i = indexOfTown(t),
    c = s.cities[i],
    post = at(s, c.id),
    base = depot(s, i);
  const governor = post ? profile(s, post.name) : null;
  const help = governor
    ? 1 + Math.floor((governor.civic * governor.loyal) / 3500)
    : 0;
  const guard = base >= 0 && (cityDefense(s, base) >= 3000 || s.hq === i);
  const market = s.economy.reports[0];
  const trade =
    market?.day === s.day - (s.day % 30) &&
    market.receipts.some(
      (r) => r.duty > 0 && (r.to === t.city || r.from === t.city),
    );
  return {
    help,
    governor: post?.name,
    guard,
    trade,
    rate: assessment(c).percent,
  };
}
// Monthly grants follow ordinary civil government. The same governor and
// tax rules apply to all communities, regardless of which court held the city.
function review(s: Game, t: Town, rate: number) {
  const c = s.cities[indexOfTown(t)],
    { guard, help, trade } = conditions(s, t);
  const { money, grain } = measures[t.plan];
  const funded =
    money <= room(s, "州政") &&
    (!money || s.money - money >= reserve) &&
    s.grain >= grain;
  const plan = funded ? t.plan : "因俗而治";
  if (funded) spend(s, t, money, grain);
  const food = plan === "赈粮安置",
    school = plan === "合办乡学",
    fair = plan === "互市通译",
    repair = plan === "修复市廛";
  const high = rate > 40,
    light = rate <= 20;
  const unrest = (s.arrears ? 1 : 0) + (!s.grain ? 1 : 0);
  const elders = t.pact === "乡老共议",
    market = t.pact === "市约互保",
    bilingual = t.pact === "双语乡塾";
  const old = t.ties,
    oldCalm = t.calm,
    oldRisk = t.risk;
  const social =
    3 +
    help +
    (trade ? 2 : 0) +
    (fair ? (trade ? 10 : 6) : school ? 9 : 0) +
    (market ? 2 : bilingual ? 4 : 0) +
    (t.pact && t.pact === requestOf(t).pact ? 2 : 0);
  t.ties = clamp(t.ties + social - (high ? 5 : 0) - unrest);
  t.calm = clamp(
    t.calm +
      3 +
      help +
      (light ? 3 : high ? -14 : 0) +
      (food ? 9 : 0) +
      (guard ? 2 : 0) +
      (elders ? 3 : 0) -
      unrest * 4,
  );
  t.risk = clamp(
    t.risk +
      (high ? 26 : light ? -7 : -2) +
      (c.love < 35 ? 8 : 0) +
      (t.calm < 25 ? 8 : 0) +
      unrest * 7 -
      help -
      (guard ? 3 : 0) -
      (elders ? 4 : 0) -
      (food ? 9 : 0),
  );
  c.love = clamp(
    c.love + (food ? 6 : 0) + (bilingual ? 1 : 0) - (high ? 5 : 0),
  );
  c.wealth = clamp(
    c.wealth + (repair ? 5 : fair ? 2 : 0) + (market ? 1 : 0) - (high ? 2 : 0),
    1,
  );
  settlePeople(s, t, food ? 600 : repair ? 300 : high ? 0 : 80);
  const delta = (n: number) => (n > 0 ? "+" : "") + n;
  t.last =
    (funded ? plan : "钱粮或州政额度不足，暂行因俗而治") +
    " · 实征 " +
    rate +
    "%" +
    (trade ? " · 商路通畅" : "") +
    "。安定 " +
    delta(t.calm - oldCalm) +
    "，交融 " +
    delta(t.ties - old) +
    "，旧部声势 " +
    delta(t.risk - oldRisk) +
    "。";
  return { funded, newPact: old < 40 && t.ties >= 40 && !t.pact };
}
export const ready = (t: Town) => t.calm >= 80 && t.ties >= 80 && t.risk <= 20;
export function restoration(s: Game, t: Town) {
  const i = indexOfTown(t);
  return (
    s.cities[i].pop >= 1000 &&
    !domestic(t.former) &&
    s.truce[t.former] <= s.day &&
    (s.wars[t.former] || !s.cities.some((c) => c.owner === t.former)) &&
    i !== capital(s) &&
    i !== s.hq &&
    !s.invasions.some((x) => x.target === i) &&
    !s.fronts.some((x) => x.target === i)
  );
}
export function recoveryTurn(s: Game, rates: Map<string, number>) {
  const r = s.recovery;
  if (!s.day || s.day % 30 || r.last === s.day) return;
  const queue = pendingTowns(s).sort(byNeed);
  if (!queue.length) return;
  r.last = s.day;
  let cost = 0,
    grain = 0,
    resumed = 0,
    missed = 0,
    pacts = 0,
    returned = 0,
    rising: Town | undefined;
  for (const t of queue) {
    const c = s.cities[indexOfTown(t)],
      before = t.spent,
      food = t.food,
      people = t.returned;
    const { funded, newPact } = review(
      s,
      t,
      rates.get(t.city) ?? assessment(c).percent,
    );
    cost += t.spent - before;
    grain += t.food - food;
    returned += t.returned - people;
    if (!funded) missed++;
    if (ready(t)) {
      t.settled = s.day;
      t.last = "转入常治，专项拨款已停。";
      resumed++;
    } else if (t.risk >= 75) {
      if (t.warned < 0) {
        t.warned = s.day;
        news(
          s,
          t.city +
            "旧部集结，声势 " +
            t.risk +
            "。最早下月声势达 90 可能举事，请减税或赈济。",
          true,
        );
      } else if (t.risk >= 90 && s.day - t.warned >= 30) {
        if (restoration(s, t)) rising ??= t;
        else {
          c.wealth = clamp(c.wealth - 8, 1);
          c.love = clamp(c.love - 8);
          t.calm = clamp(t.calm - 10);
          t.risk = 60;
          t.warned = -1;
          t.last = "旧部扰市，富裕与民心各降 8。";
          news(s, t.city + t.last, true);
        }
      }
    } else t.warned = -1;
    if (newPact && t.settled < 0) pacts++;
  }
  const text =
    queue.length +
    " 州治报 · 支出 " +
    fmt(cost) +
    " 两、" +
    fmt(grain) +
    " 石，安置 " +
    fmt(returned) +
    " 人。" +
    (resumed ? resumed + " 州转常治。" : "") +
    (pacts ? pacts + " 州可议乡约。" : "") +
    (missed ? missed + " 州钱粮或预算不足，暂行因俗而治。" : "");
  news(s, text, !!(resumed || pacts || missed) || s.day % 90 === 0);
  return rising;
}
export function validRecovery(s: Game) {
  const r = s.recovery;
  const nat = (n: number, max = 1e10 - 1, min = 0) =>
    Number.isSafeInteger(n) && n >= min && n <= max;
  if (
    !r ||
    typeof r.peace !== "boolean" ||
    (r.peace && !s.extended) ||
    !nat(r.last, s.day, -1) ||
    (r.last !== -1 && (r.last === 0 || r.last % 30)) ||
    !Array.isArray(r.news) ||
    r.news.length > 36 ||
    !r.news.every(
      (e) =>
        e &&
        nat(e.day, s.day) &&
        typeof e.text === "string" &&
        e.text.length > 0 &&
        e.text.length <= 200,
    ) ||
    !Array.isArray(r.towns) ||
    r.towns.length > s.cities.length
  )
    return false;
  const seen = new Set<string>();
  for (const t of r.towns) {
    if (
      !t ||
      !ids.has(t.city) ||
      seen.has(t.city) ||
      s.cities[indexOfTown(t)].owner !== s.side ||
      !nat(t.former, factions.length - 1) ||
      t.former === s.side ||
      !ways.includes(t.way) ||
      !plans.includes(t.plan) ||
      (t.pact !== "" && !agreements.includes(t.pact)) ||
      !nat(t.since, s.day) ||
      ![t.calm, t.ties, t.risk].every((n) => nat(n, 100)) ||
      ![t.spent, t.food, t.returned].every((n) => nat(n)) ||
      ![t.aid, t.warned, t.settled].every(
        (n) => n === -1 || nat(n, s.day, t.since),
      ) ||
      t.warned >= 0 !== t.risk >= 75 ||
      (t.settled >= 0 && !ready(t)) ||
      [t.warned, t.settled].some(
        (d) => d >= 0 && (d % 30 !== 0 || d <= t.since || d > r.last),
      ) ||
      typeof t.last !== "string" ||
      t.last.length > 160
    )
      return false;
    seen.add(t.city);
  }
  return true;
}
