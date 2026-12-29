import { general, invasionEstimate } from "./ratings.ts";
import { freeVentures } from "./revenue.ts";
import { observe } from "./watch.ts";
import {
  type Game,
  type Battle,
  clamp,
  fmt,
  report,
  log,
  sum,
  buyGrain,
  rations,
  recruit,
  enact,
  totalArmy,
  links,
  fieldCounts,
  capital,
  postLegion,
  sortie,
  held,
} from "./game.ts";
import { at, profile } from "./civil.ts";
import { cash, room, fiscalYear, dueBy, ledger } from "./accounts.ts";
import { inService, change, link, remember } from "./careers.ts";
import { record } from "./annals.ts";
import { grainPrice, monthlyTax } from "./finance.ts";
import { customs } from "./economy.ts";
import { yieldOf } from "./revenue.ts";
import { payroll } from "./game.ts";
import { stipend } from "./patents.ts";
import { upkeep } from "./recovery.ts";
import { tribute } from "./embassy.ts";
import { member } from "./theaters.ts";
import { supplyOrder, demand } from "./supply.ts";
import { due, rule } from "./deliberation.ts";
import { realmName } from "./foreign.ts";
import { ordinary } from "./overview.ts";
import { pressure, suggestions } from "./blockade.ts";
import { type Invasion } from "./invasions.ts";

export const seatsOfPower = ["宰相", "枢密使", "三司使", "战区统帅"];
export const mandates = [
  "批复民正常奏，余力兴业",
  "整训或招募城防军",
  "补足三十日常粮",
  "军团缺粮时就近急运",
];
export const palaces = ["不偏立", "皇后 · 崇文", "贵妃 · 尚武", "贤妃 · 仁德"];
export const services = ["主持讲学", "校阅禁旅", "抚恤军属"];
type Entry = { day: number; text: string };
type Year = {
  day: number;
  name: string;
  towns: number;
  people: number;
  army: number;
  money: number;
  grain: number;
  glory: number;
  love: number;
  score: number;
  wins: number;
};
type Charter = {
  cap: number;
  spent: number;
  men: number;
  raised: number;
  enabled: boolean;
  ask: string;
};
export const charter = (): Charter => ({
  cap: 6000,
  spent: 0,
  men: 3000,
  raised: 0,
  enabled: false,
  ask: "",
});
export function newBook() {
  return {
    year: 0,
    grants: seatsOfPower.map(charter),
    news: [] as Entry[],
    works: [] as number[],
    history: [] as Year[],
    palace: 0,
    ward: "",
    audience: -1,
    pair: null as null | { i: number; j: number; due: number; merit: number },
    minutes: [] as Entry[],
    surveys: [] as Entry[],
  };
}
export type CourtBook = ReturnType<typeof newBook>;
export const readBook = (s: Game) => s.courtBook ?? newBook();
const book = (s: Game) => (s.courtBook ??= newBook());
const nat = (x: number, m = 1e9) => Number.isSafeInteger(x) && x >= 0 && x <= m;
export function sound(s: Game) {
  const z = s.courtBook;
  if (z === undefined) return true;
  const str = (x: string) => typeof x === "string" && x.length <= 500;
  return (
    !!z &&
    nat(z.year, fiscalYear(s.day)) &&
    Array.isArray(z.grants) &&
    z.grants.length === 4 &&
    z.grants.every(
      (p) =>
        p &&
        nat(p.cap) &&
        nat(p.men) &&
        nat(p.spent, p.cap) &&
        nat(p.raised, p.men) &&
        typeof p.enabled === "boolean" &&
        str(p.ask),
    ) &&
    [z.news, z.minutes, z.surveys].every(
      (a) =>
        Array.isArray(a) &&
        a.length <= 36 &&
        a.every((x) => x && nat(x.day, s.day) && str(x.text)),
    ) &&
    Array.isArray(z.history) &&
    z.history.length <= 100 &&
    z.history.every(
      (x, i) =>
        x &&
        x.day % 360 === 180 &&
        (!i || z.history[i - 1].day > x.day) &&
        str(x.name) &&
        nat(x.day, s.day) &&
        nat(x.towns, s.cities.length) &&
        [x.army, x.people, x.money, x.grain, x.wins].every((n) =>
          nat(n, Number.MAX_SAFE_INTEGER),
        ) &&
        [x.glory, x.love, x.score].every((n) => nat(n, 100)),
    ) &&
    Array.isArray(z.works) &&
    z.works.length <= s.cities.length &&
    new Set(z.works).size === z.works.length &&
    z.works.every((i) => nat(i, s.cities.length - 1)) &&
    nat(z.palace, 3) &&
    str(z.ward) &&
    Boolean(z.ward) === Boolean(z.palace) &&
    (!z.ward || s.house?.children?.some((c) => c?.name === z.ward)) &&
    (z.pair === null ||
      (!!z.pair &&
        nat(z.pair.i, s.officers.length - 1) &&
        nat(z.pair.j, s.officers.length - 1) &&
        z.pair.i > 0 &&
        z.pair.j > 0 &&
        z.pair.i !== z.pair.j &&
        nat(z.pair.due, s.day + 90) &&
        nat(z.pair.merit))) &&
    [z.audience].every((x) => x === -1 || nat(x, s.day))
  );
}
function note(
  s: Game,
  text: string,
  k: "news" | "minutes" | "surveys" = "news",
) {
  const a = book(s)[k];
  a.unshift({ day: s.day, text });
  a.splice(36);
}
function renew(s: Game) {
  const z = book(s);
  if (z.year !== fiscalYear(s.day)) {
    z.year = fiscalYear(s.day);
    for (const p of z.grants) {
      p.spent = p.raised = 0;
      p.ask = "";
    }
  }
  return z;
}
export function empower(
  s: Game,
  i: number,
  enabled: boolean,
  cap: number,
  men: number,
) {
  if (!nat(i, 3) || !nat(cap) || !nat(men) || typeof enabled !== "boolean")
    return "请核对授权数额";
  const a = renew(s).grants[i];
  if (cap < a.spent || men < a.raised) return "不可低于年内已用数";
  Object.assign(a, { enabled, cap, men, ask: "" });
  note(
    s,
    seatsOfPower[i] +
      (enabled ? "奉诏代办，年限银 " + fmt(cap) + " 两" : "交回授权"),
  );
  return "";
}
function delegate(s: Game, i: number) {
  const a = book(s).grants[i];
  if (!a.enabled) return;
  const seat = seatsOfPower[i],
    post = at(s, seat);
  function ask(text: string) {
    if (a.ask !== text) {
      a.ask = text;
      note(s, seat + "请旨 · " + text);
      report(s, seat + "请旨 · " + text);
    }
  }
  if (i !== 3 && !post) return ask("职位空缺，请先补任");
  const p = post ? profile(s, post.name) : undefined;
  if (p && p.loyal < 50) return ask("忠诚不足五十，暂停代办");
  const ok = p
    ? clamp(
        Math.floor(
          ((i === 2 ? p.finance : p.politics) +
            p.honest +
            p.loyal -
            p.ambition / 3) /
            3,
        ),
        30,
        100,
      )
    : 80;
  const remaining = a.cap - a.spent;
  let desc = "",
    n = 0;
  let work: (g: Game) => string | void;
  if (i === 0) {
    const paper = due(s).find(
      (t) =>
        ordinary(s, t) &&
        !["整训三军", "小额购粮", "加固城防"].includes(t.motion.act),
    );
    if (paper) {
      desc = paper.motion.act;
      work = (g) => rule(g, paper.id, "照准", paper.note);
    } else {
      desc = "兴业";
      work = (g) =>
        enact(g, { kind: 1, tier: 2, scope: "全国", limit: ok >= 80 ? 2 : 1 });
    }
  } else if (i === 1) {
    if (s.drill < 90) {
      desc = "整训";
      work = (g) => enact(g, { kind: 4, tier: 2, scope: "全国", limit: 1 });
    } else {
      n = Math.min(a.men - a.raised, ok * 10);
      if (!n) {
        a.ask = "";
        return;
      }
      desc = "征募 " + fmt(n) + " 人";
      work = (g) => recruit(g, { tier: 2, area: -1, count: n });
    }
  } else if (i === 2) {
    const needed = Math.ceil((30 * rations(s) - s.grain) / grainPrice);
    if (needed <= 0) {
      a.ask = "";
      return;
    }
    const spend = Math.min(needed, remaining, ok * 40);
    if (spend <= 0) return ask("购粮年额用尽");
    desc = "购粮 " + fmt(spend * grainPrice) + " 石";
    work = (g) => buyGrain(g, spend);
  } else {
    const b = s.fronts.find(
      (b) =>
        b.train &&
        !b.train.convoy &&
        b.train.stock < demand(b) * 5 &&
        b.banner &&
        member(s, b.banner.id)?.state === "执行中" &&
        !s.conflicts.find(
          (w) => !w.result && w.enemy === s.cities[b.target].owner,
        )?.budget?.hold,
    );
    if (!b) {
      a.ask = "";
      return;
    }
    const load = Math.min(demand(b) * 10, remaining * 5, 100000);
    if (load < 1) return ask("急运年额用尽");
    desc = s.cities[b.target].name + "急运 " + fmt(load) + " 石";
    work = (g) => {
      const plan = member(g, b.banner!.id)!;
      const msg = supplyOrder(g, b.target, { type: "运粮", local: true, load });
      if (msg) return msg;
      plan.funds += s.money - g.money;
      plan.grain += s.grain - g.grain;
      if (plan.funds > plan.money || plan.grain > plan.budget)
        return "战区授权不足，请核定军费与粮额";
      return "";
    };
  }
  // Only commit an authorized action after the standard order and fiscal checks.
  const g = structuredClone(s),
    err = work(g);
  if (err) return ask(err);
  const cost = s.money - g.money;
  if (cost < 0 || cost > remaining) return ask("超出年度授权");
  if (
    (cost > 0 && g.money < s.fiscal.plan.floor) ||
    (g.grain < 7 * rations(g) && g.grain <= s.grain)
  )
    return ask("将低于留银或七日口粮底线");
  const grant = book(g).grants[i];
  grant.ask = "";
  grant.spent += cost;
  grant.raised += n;
  const text =
    (post?.name ?? seat) + " · " + desc + "，用银 " + fmt(cost) + " 两";
  note(g, text);
  log(g, text);
  Object.assign(s, g);
}
export function verdict(s: Game): Year {
  const a = held(s),
    love = Math.round(sum(a.map((c) => c.love)) / Math.max(1, a.length));
  const score = clamp(
    Math.round(
      love * 0.3 +
        s.glory * 0.25 +
        s.trust * 0.15 +
        Math.min(15, (15 * a.length) / Math.max(1, s.cities.length)) +
        Math.min(10, s.grain / Math.max(1, rations(s) * 3)) +
        (s.arrears ? 0 : 5),
    ),
  );
  return {
    day: s.day,
    name: s.officers[0].name,
    glory: s.glory,
    army: totalArmy(s),
    people: sum(a.map((c) => c.pop)),
    wins: s.wins,
    towns: a.length,
    money: s.money,
    grain: s.grain,
    love,
    score,
  };
}
export function governingDay(s: Game) {
  if (!s.regional || s.ending || s.event || s.battle) return;
  if (s.day % 90 === 0) allyRelief(s);
  if (s.day % 360 === 180) {
    const z = renew(s);
    if (z.history[0]?.day !== s.day) {
      z.history.unshift(verdict(s));
      z.history.splice(100);
    }
  }
  if (!s.courtBook) return;
  renew(s);
  if (s.courtBook.pair && s.courtBook.pair.due <= s.day) settlePair(s);
  if (s.day % 30 === 0) for (let i = 0; i < 3; i++) delegate(s, i);
  if (s.day % 5 === 0) delegate(s, 3);
}
export function patron(s: Game, k: number, name: string) {
  const c = s.house.children.find((p) => p.name === name),
    z = book(s);
  if (s.side !== 7 || !nat(k, 3) || (k && !c)) return "请选皇子与宫中教养方针";
  if (!s.points || (z.audience >= 0 && s.day - z.audience < 90))
    return "每季可议一次，需一令";
  if (
    k &&
    (s.money < 600 ||
      !c ||
      sum(c.grades) >= 6 ||
      c.grades[k - 1] >= 5 ||
      c.course >= 0)
  )
    return "需银六百两，且皇子未在读、该课尚未修满";
  z.audience = s.day;
  z.palace = k;
  z.ward = k ? name : "";
  s.points--;
  if (k && c) {
    cash(s, "朝廷赏赐", 600);
    c.grades[k - 1]++;
    record(
      s,
      "朝政",
      palaces[k].slice(0, 2) +
        "为" +
        name +
        services[k - 1] +
        "，储位声望渐隆。",
    );
  }
  return "";
}
export function successionFavor(s: Game, name: string) {
  const z = s.courtBook;
  return !z?.ward ? 0 : z.ward === name ? 2 : -2;
}
export function sponsor(s: Game, i: number, j: number) {
  const z = book(s);
  if (
    !nat(i, s.officers.length - 1) ||
    !nat(j, s.officers.length - 1) ||
    z.pair ||
    !inService(s, i) ||
    !inService(s, j) ||
    i === j ||
    !s.points
  )
    return "每季限一对在朝将领，需一令";
  const a = s.officers[i],
    b = s.officers[j];
  if ((link(s, i, j)?.score ?? 0) < 12) return "二人须相契，交情至少十二";
  z.pair = { i, j, due: s.day + 90, merit: b.merit };
  s.points--;
  const text = a.name + "保举" + b.name + "，以一季军功为验。";
  record(s, "人物", text);
  remember(s, j, text);
  return "";
}
function settlePair(s: Game) {
  const z = book(s),
    p = z.pair!;
  const a = s.officers[p.i],
    b = s.officers[p.j],
    serving = inService(s, p.i) && inService(s, p.j),
    win = b.merit > p.merit;
  const text =
    a.name +
    "保举" +
    b.name +
    (serving
      ? win
        ? "立功有验，君臣相得。"
        : "未见新功，举主失望。"
      : "因离任而止。");
  if (serving) {
    change(s, p.i, p.j, win ? 10 : -5, text);
    a.loyal = clamp(a.loyal + (win ? 3 : -2));
    if (win) b.loyal = clamp(b.loyal + 4);
  }
  remember(s, p.i, text);
  remember(s, p.j, text);
  record(s, "人物", text);
  report(s, text);
  z.pair = null;
}
export function pave(s: Game, id: number) {
  if (
    !nat(id, s.cities.length - 1) ||
    s.cities[id].owner !== s.side ||
    s.invasions.some((r) => r.target === id) ||
    book(s).works.includes(id)
  )
    return "须选未建驿且未受袭的本国州";
  if (!s.points || Math.min(s.money, room(s, "兴业")) < 1200)
    return "需一令与兴业经费一千二百两";
  s.points--;
  cash(s, "兴业", 1200);
  book(s).works.push(id);
  log(s, s.cities[id].name + "设驿，商旅与转运受益。");
  return "";
}
export const relay = (s: Game, id: number) =>
  s.cities[id]?.owner === s.side && !!s.courtBook?.works.includes(id);
export const freightLoss = (s: Game, path: number[], days: number) =>
  Math.max(
    0,
    Math.min(20, days * 2) - 2 * path.filter((i) => relay(s, i)).length,
  );
export function dispatchGroup(s: Game, ids: number[], city: number) {
  if (
    !ids.length ||
    new Set(ids).size !== ids.length ||
    !nat(city, s.cities.length - 1)
  )
    return "请先选定军团和目标";
  const g = structuredClone(s),
    own = g.cities[city].owner === g.side;
  if (!own && ids.length > 1)
    return "同城合击请设会战战区，可多军移驻同一集结地";
  for (const id of ids) {
    const a = g.legions.find((x) => x.banner.id === id);
    if (!a || a.wing || a.ready > g.day || a.retreat || member(g, id))
      return "请选已会齐且未编入战区的军团";
    const err = own
      ? postLegion(g, id, city)
      : sortie(g, id, city, a.leader === 0 ? 0 : 3);
    if (err) return err;
  }
  Object.assign(s, g);
  return "";
}
export function balance(s: Game, extra = 0, provisions = 0) {
  const added = yieldOf(s, 1),
    income =
      monthlyTax(s) +
      customs(s) +
      added.money +
      sum(
        s.embassy.pacts
          .filter(
            (p) => p.kind === "附庸" && p.until >= s.day + 30 - (s.day % 30),
          )
          .map((p) => tribute(s, p.realm)),
      );
  const fixed =
    payroll(s) * 30 +
    stipend(s).total +
    upkeep(s) +
    (at(s, "宰相") &&
    (!s.civil.until || s.civil.until >= s.day + 30 - (s.day % 30))
      ? s.civil.budget
      : 0);
  const b = ledger(s),
    war = Math.round((b.amounts.军需 * 30) / Math.max(30, s.day - b.start + 1));
  const food = Math.ceil(
    Math.max(0, rations(s) * 30 - added.grain) / grainPrice,
  );
  const obligations = dueBy(s, s.day + 30) + s.arrears;
  const net = income - fixed - war - food;
  const start =
    s.money -
    extra -
    obligations -
    Math.ceil(Math.max(0, provisions - s.grain) / grainPrice);
  return {
    fixed,
    income,
    war,
    food,
    obligations,
    net,
    start,
    months: start < 0 ? 0 : net < 0 ? Math.floor(start / -net) : null,
  };
}
export function compareIncome(s: Game) {
  const free = freeVentures(s);
  if (!free.length) return null;
  const net = balance({
    ...s,
    revenue: { ...s.revenue, opened: [...s.revenue.opened, ...free] },
  }).net;
  return { free, net };
}
export function odds(s: Game, r: Invasion, force: number, leader: number) {
  const p = pressure(s, r);
  const command =
    leader >= 0 && s.officers[leader] ? general(s, leader).attack : 60;
  const power = force * (0.65 + command / 180) + p.garrison + p.fort * 60;
  return clamp(
    Math.round(
      (100 * power) / Math.max(1, power + invasionEstimate(s, r).power),
    ),
    5,
    95,
  );
}
export function reliefOdds(s: Game, r: Invasion, leader = -1) {
  const p = pressure(s, r);
  return suggestions(s, r).map((x) => {
    const chief =
      s.legions.find((a) => a.banner.id === x.key)?.leader ?? leader;
    return { ...x, rate: x.days >= p.days ? 0 : odds(s, r, x.power, chief) };
  });
}
export function battleReview(s: Game, b: Battle, result: string) {
  const a = "units" in b ? (b as import("./game.ts").Front) : undefined;
  const ours = sum(b.ours) + (a?.allied ?? 0),
    enemy = sum(b.enemy);
  const lost = a ? observe(s, a).lost : Math.max(0, b.start - ours);
  const reasons = [
    b.morale < 45 ? "我军士气低迷" : b.will < 45 ? "敌军士气低迷" : "",
    a?.train?.hungry ? "营粮短缺" : "",
    b.wall > 0 && !b.clash ? "城防尚余 " + b.wall : "",
    ours >= enemy * 2 && ours
      ? "我军余部占优"
      : enemy >= ours * 2 && enemy
        ? "敌军余部占优"
        : "",
  ].filter(Boolean);
  const text =
    s.cities[b.target].name +
    " · " +
    (b.defense ? "守" : "攻") +
    " · " +
    result +
    " · " +
    (s.officers[b.leader]?.name ?? "守军") +
    " · 我军折损 " +
    fmt(lost) +
    " 人，敌我余兵 " +
    fmt(enemy) +
    " / " +
    fmt(ours) +
    "。" +
    (reasons.join("，") || "双方势均力敌") +
    "。" +
    (result === "大捷"
      ? ""
      : a?.train?.hungry
        ? "下次可提前运粮。"
        : b.wall && !b.defense
          ? "可先围城或配备攻具。"
          : b.morale < 45
            ? "先休整再战。"
            : "可等援军会齐再战。");
  note(s, text, "minutes");
}
// Foreign allies can reinforce a common border from actual reserves only.
export function allyRelief(s: Game) {
  if (s.side !== 7 || !s.difficulty || s.day < 270) return;
  for (const p of s.world.relations) {
    if (p.kind !== "结盟" || p.until <= s.day || s.wars[p.a] === s.wars[p.b])
      continue;
    const [to, from] = s.wars[p.a] ? [p.a, p.b] : [p.b, p.a];
    if (
      s.world.relations.some(
        (q) => q.kind === "交战" && (q.a === from || q.b === from),
      ) ||
      s.embassy.pacts.some((q) => q.realm === from && q.until > s.day)
    )
      continue;
    const occupied = new Set(s.fronts.map((b) => b.target));
    const border = s.cities.flatMap((c, i) =>
      c.owner !== from || c.guards < 3500 || occupied.has(i)
        ? []
        : links[i]
            .filter(
              (j) =>
                s.cities[j].owner === to &&
                !occupied.has(j) &&
                s.cities[j].guards < 5000,
            )
            .map((j) => ({ i, j })),
    );
    const pair = border.sort(
      (a, b) => s.cities[b.i].guards - s.cities[a.i].guards,
    )[0];
    if (!pair) continue;
    const a = s.cities[pair.i],
      b = s.cities[pair.j],
      n = Math.floor(a.guards * (s.difficulty === 2 ? 0.2 : 0.1));
    a.guards -= n;
    b.guards += n;
    const text =
      realmName(s, from) +
      "从" +
      a.name +
      "抽调 " +
      fmt(n) +
      " 人援助" +
      realmName(s, to) +
      "，进驻" +
      b.name +
      "。";
    note(s, text, "surveys");
    log(s, text);
    record(s, "列国", text);
  }
}
export function strategicPressure(s: Game, id: number) {
  if (!s.difficulty || s.side !== 7 || s.day < 210) return 0;
  const a = s.cities.filter((c) => c.owner === id),
    army = sum(a.map((c) => c.guards)),
    tax = sum(a.map((c) => (c.pop * c.wealth) / 1e5));
  const active = s.world.relations.filter(
    (p) => p.kind === "交战" && (p.a === id || p.b === id),
  ).length;
  const overextended =
    sum(
      s.fronts
        .filter((b) => s.cities[b.target].owner !== id)
        .map((b) => sum(b.ours)),
    ) > 50000;
  return (
    (overextended ? 3 : 0) +
    (s.wars[id] ? 1 : 0) -
    (active ? 3 : 0) -
    (army < 12000 || tax < 100 ? 2 : 0)
  );
}
export function exposed(s: Game, target: number) {
  if (!s.difficulty || s.side !== 7 || s.day < 210) return 0;
  const stationed = sum(
    s.legions
      .filter((a) => a.city === target && a.ready <= s.day)
      .map((a) => sum(fieldCounts(a))),
  );
  const supply = s.fronts.some((b) => b.train?.convoy?.path.includes(target));
  return (
    (supply ? 10000 : 0) +
    (relay(s, target) ? 2500 : 0) -
    Math.min(30000, stationed)
  );
}
export function readiness(s: Game, city: number) {
  const neighbors = links[city].filter((i) => s.cities[i].owner !== s.side);

  return { neighbors, capital: capital(s) };
}
