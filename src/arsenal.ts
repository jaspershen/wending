import { isFront } from "./game.ts";
import { carried, settleCorps } from "./service-roll.ts";
import { type Game, type Battle, date, fmt, log, report } from "./game.ts";
import { deployed, terrain } from "./arms.ts";
import { cash } from "./accounts.ts";
import { realmName } from "./foreign.ts";
import { court } from "./foreign-state.ts";
import { conflict } from "./schism-state.ts";
import { rulerHeld } from "./captivity.ts";

// The order is part of the save format. This stock supplements standard equipment.
export const designs = [
  {
    name: "精甲",
    unit: "领",
    study: "精铁锻造",
    use: "重步、重骑",
    lot: 1000,
    cost: 460,
    days: 6,
    base: 18,
    step: 4,
  },
  {
    name: "强弩",
    unit: "具",
    study: "弩机改良",
    use: "弓弩兵",
    lot: 1000,
    cost: 360,
    days: 5,
    base: 24,
    step: 6,
  },
  {
    name: "云梯",
    unit: "架",
    study: "攻城机巧",
    use: "每百名工程兵配一架",
    lot: 10,
    cost: 500,
    days: 8,
    base: 80,
    step: 20,
  },
  {
    name: "良马",
    unit: "匹",
    study: "选育良驹",
    use: "轻骑、重骑",
    lot: 500,
    cost: 0,
    days: 0,
    base: 25,
    step: 5,
  },
] as const;
export const levels = ["常制", "初成", "精进", "大成"];
const fees = [900, 1600, 2400],
  periods = [20, 35, 50];
export const batches = [1, 2, 5];
export const markets = [
  { id: 2, name: "辽", price: 60, limit: 5000, days: 12 },
  { id: 1, name: "北汉", price: 70, limit: 3000, days: 8 },
  { id: 4, name: "后蜀", price: 80, limit: 2000, days: 15 },
  { id: -1, name: "京畿官牧", price: 95, limit: 1000, days: 6 },
] as const;
export const lots = [500, 1000, 1500, 2000, 3000, 5000];
type Project = { i: number; start: number; due: number };
type Batch = Project & { lots: number; speed: number };
type Caravan = { market: number; count: number; sent: number; due: number };
export type Equipment = {
  issued: number[];
  tech: number[];
  required: number[];
};
export function newArsenal() {
  return {
    tech: [0, 0, 0, 0],
    stock: [0, 0, 0, 0],
    rates: [100, 100, 100, 100],
    project: null as Project | null,
    queue: [] as Batch[],
    caravans: [] as Caravan[],
    month: -1,
    used: [0, 0, 0, 0],
    news: [] as { day: number; text: string }[],
  };
}
const enabled = (s: Game) =>
  s.battle || s.event || s.ending
    ? "请先处理当前事务"
    : s.points < 1
      ? "本旬政令已用尽"
      : "";
function news(s: Game, text: string, urgent = false) {
  const z = s.arsenal;
  z.news.unshift({ day: s.day, text });
  z.news.length = Math.min(50, z.news.length);
  (urgent ? report : log)(s, "军器监 · " + text);
}
export function research(s: Game, i: number) {
  const z = s.arsenal,
    v = z.tech[i];
  const cost = fees[v] ?? 0,
    days = periods[v] ?? 0;
  const error =
    enabled(s) ||
    (!Number.isInteger(i) || !designs[i]
      ? "请核对项目"
      : v >= 3
        ? "已达大成"
        : z.project
          ? "已有研制项目"
          : s.money < cost
            ? "库钱不足"
            : "");
  return { cost, days, error };
}
export function study(s: Game, i: number) {
  const q = research(s, i);
  if (q.error) return q.error;
  cash(s, "军需", q.cost);
  s.points--;
  s.arsenal.project = { i, start: s.day, due: s.day + q.days };
  news(
    s,
    "研制" +
      designs[i].study +
      "，支出 " +
      fmt(q.cost) +
      " 贯，预计" +
      date(s.day + q.days) +
      "完成。",
  );
  return "";
}
export const workshops = (s: Game) =>
  s.cities.filter((c) => c.owner === s.side && c.works[1] === -1).length;
function workDays(i: number, lots: number, speed: number) {
  return Math.ceil((designs[i].days * lots * (100 - speed)) / 100);
}
export function pattern(s: Game, i: number, lots: number) {
  const z = s.arsenal,
    ok = Number.isInteger(i) && i >= 0 && i < 3 && batches.includes(lots);
  const start = z.queue.at(-1)?.due ?? s.day;
  const speed = ok ? Math.min(30, workshops(s) * 3) + 5 * z.tech[i] : 0;
  const days = ok ? workDays(i, lots, speed) : 0,
    cost = ok ? designs[i].cost * lots : 0;
  const error =
    enabled(s) ||
    (!ok
      ? "请核对制式和批数"
      : z.queue.length >= 3
        ? "工坊已排满三单"
        : s.money < cost
          ? "库钱不足"
          : "");
  return {
    order: { i, lots, start, speed, due: start + days },
    cost,
    days,
    error,
  };
}
export function forge(s: Game, i: number, lots: number) {
  const q = pattern(s, i, lots);
  if (q.error) return q.error;
  cash(s, "军需", q.cost);
  s.points--;
  s.arsenal.queue.push(q.order);
  news(
    s,
    "下制" +
      describe(i, designs[i].lot * lots) +
      "，支出 " +
      fmt(q.cost) +
      " 贯，预计" +
      date(q.order.due) +
      "入库。",
  );
  return "";
}
export function describe(i: number, n: number) {
  const d = designs[i];
  return d.name + " " + fmt(n) + " " + d.unit;
}
export function offer(s: Game, index: number, count: number, sell = false) {
  const z = s.arsenal,
    m = markets[index];
  if (
    !m ||
    !Number.isInteger(index) ||
    typeof sell !== "boolean" ||
    !lots.includes(count)
  )
    return {
      error: "请核对马市与匹数",
      price: 0,
      cost: 0,
      room: 0,
      days: 0,
      name: "",
      terms: "",
    };
  const id = m.id,
    local = id === -1;
  const name = local ? m.name : realmName(s, id);
  const pact =
    !local && s.embassy.pacts.find((p) => p.realm === id && p.until > s.day);
  const discount = pact ? (pact.kind === "附庸" ? 15 : 10) : 0;
  const month = Math.floor(s.day / 30);
  const room = m.limit - (z.month === month ? z.used[index] : 0);
  const season = [5, 0, -5, 10][Math.floor(month / 3) % 4];
  const price = sell
    ? 35
    : Math.ceil(((m.price + season) * (100 - discount)) / 100);
  const cost = (price * count) / 100,
    days = m.days;
  const closed = local
    ? ""
    : !s.cities.some((c) => c.owner === id)
      ? "该国已灭"
      : s.wars[id]
        ? "交战封市"
        : conflict(s, id) || court(s, id)?.crisis || rulerHeld(s, id)
          ? "朝局动荡，暂停互市"
          : "";
  const terms = discount
    ? pact && pact.kind === "附庸"
      ? "附庸减价 15%"
      : "盟约减价 10%"
    : local
      ? "境内调购"
      : "常价";
  const error =
    closed ||
    enabled(s) ||
    (count > room
      ? "本月余量不足"
      : sell && local
        ? "官牧仅供调购"
        : sell && count > z.stock[3]
          ? "在库良马不足"
          : !sell && cost > s.money
            ? "库钱不足"
            : "");
  return { name, room, price, cost, days, terms, error };
}
export function trade(s: Game, index: number, count: number, sell = false) {
  const q = offer(s, index, count, sell);
  if (q.error) return q.error;
  const z = s.arsenal,
    month = Math.floor(s.day / 30);
  if (z.month !== month) {
    z.month = month;
    z.used.fill(0);
  }
  z.used[index] += count;
  s.points--;
  cash(s, sell ? "官营" : "军需", q.cost);
  if (sell) z.stock[3] -= count;
  else
    z.caravans.push({ market: index, count, sent: s.day, due: s.day + q.days });
  news(
    s,
    q.name +
      (sell ? "售马 " : "购马 ") +
      fmt(count) +
      " 匹，" +
      (sell ? "入账 " : "支出 ") +
      fmt(q.cost) +
      " 贯。" +
      (sell ? "" : "已交割，预计" + date(s.day + q.days) + "入厩。"),
  );
  return "";
}
export function arsenalDay(s: Game) {
  const z = s.arsenal,
    p = z.project;
  if (p && p.due <= s.day) {
    z.tech[p.i]++;
    z.project = null;
    news(
      s,
      designs[p.i].study + " · " + levels[z.tech[p.i]] + "，后续配发生效。",
      true,
    );
  }
  while (z.queue.length && z.queue[0].due <= s.day) {
    const b = z.queue.shift()!,
      n = b.lots * designs[b.i].lot;
    z.stock[b.i] += n;
    news(s, describe(b.i, n) + "完工入库。", true);
  }
  for (const c of z.caravans)
    if (c.due <= s.day) {
      z.stock[3] += c.count;
      news(s, "马队抵达，" + describe(3, c.count) + "入厩。", true);
    }
  z.caravans = z.caravans.filter((c) => c.due > s.day);
}
export function policy(s: Game, rates: number[]) {
  const z = s.arsenal;
  const err =
    enabled(s) ||
    (!validRates(rates)
      ? "请核对配发比例"
      : rates.every((v, i) => z.rates[i] === v)
        ? "配发比例未变"
        : "");
  if (err) return err;
  z.rates = [...rates];
  s.points--;
  news(s, "核定自动配发比例，已领用的各军不变。");
  return "";
}
export const demand = (row: number[], defense: boolean) => [
  row[0] + row[2],
  row[4],
  defense ? 0 : Math.ceil(row[6] / 100),
  row[2] + row[3],
];
export function plan(
  s: Game,
  row: number[],
  defense: boolean,
  full = false,
): Equipment {
  const z = s.arsenal;
  const required = demand(row, defense);
  return {
    required,
    issued: required.map((n, i) =>
      Math.min(z.stock[i], full ? n : Math.ceil((n * z.rates[i]) / 100)),
    ),
    tech: [...z.tech],
  };
}
export function manifest(list: number[]) {
  return list
    .map((n, i) => (n ? describe(i, n) : ""))
    .filter(Boolean)
    .join("、");
}
function issue(s: Game, b: Battle, t: Equipment) {
  if (!b.arms || b.arms.load || !t.issued.some(Boolean)) return;
  b.arms.load = t;
  t.issued.forEach((n, i) => (s.arsenal.stock[i] -= n));
  news(s, s.cities[b.target].name + "领用" + manifest(t.issued) + "。");
}
export function allocation(s: Game, b: Battle, row: number[], full = false) {
  const q = plan(s, row, b.defense, full),
    held = carried(s, b);
  const manual = isFront(b) && b.banner?.roll?.mode === 3;
  q.issued = q.required.map((n, i) =>
    Math.min(
      s.arsenal.stock[i],
      Math.max(
        0,
        (full ? n : manual ? 0 : Math.ceil((n * s.arsenal.rates[i]) / 100)) -
          held[i],
      ),
    ),
  );
  return q;
}
export function equip(s: Game, target: number) {
  const f = s.fronts.find((b) => b.target === target);
  const err = enabled(s);
  if (err) return err;
  if (!f?.arms || f.arms.load || f.duration || f.outcome)
    return "仅可提前配发给尚未接战、未领装备的出征部队";
  const t = allocation(s, f, deployed(s, f)!, true);
  if (!t.issued.some(Boolean)) return "无可配发的库存";
  issue(s, f, t);
  s.points--;
  return "";
}
export function provision(s: Game, b: Battle, row: number[]) {
  if (!b.duration && b.arms && !b.arms.load) issue(s, b, allocation(s, b, row));
}
export function returnKit(s: Game, b: Battle, win = false, result = "撤军") {
  const t = b.arms?.load;
  if (isFront(b) && b.banner) {
    settleCorps(s, b, b, result, b.start, t?.issued);
    if (t) delete b.arms!.load;
    return;
  }
  if (!t) return;
  const wear = b.duration === 0 ? 0 : win ? 5 : 15;
  const lost = t.issued.map((n) => Math.ceil((n * wear) / 100));
  t.issued.forEach((n, i) => (s.arsenal.stock[i] += n - lost[i]));
  delete b.arms!.load;
  news(
    s,
    s.cities[b.target].name +
      "结算，" +
      (wear ? "损耗" + manifest(lost) + "，余件归库。" : "未接战，全数归库。"),
  );
}
export function bonus(row: number[], id: number, t?: Equipment) {
  const n = Math.max(
    1,
    row.reduce((a, b) => a + b, 0),
  );
  const needs = demand(row, false);
  const value = (i: number) =>
    t
      ? Math.min(needs[i], t.issued[i]) *
        (designs[i].base + designs[i].step * t.tech[i])
      : 0;
  const protection = value(0) / n,
    missiles = value(1) / n;
  const cavalry = (value(3) / n) * (terrain(id) === 0 ? 1 : 0.5);
  const breach = t
    ? (Math.min(row[6], t.issued[2] * 100) / n) *
      (designs[2].base + designs[2].step * t.tech[2])
    : 0;
  return { protection, missiles, cavalry, breach };
}
const nat = (n: number, max = 1e9) =>
  Number.isSafeInteger(n) && n >= 0 && n <= max;
const four = (row: number[], max: number) =>
  Array.isArray(row) && row.length === 4 && row.every((n) => nat(n, max));
const validRates = (rates: number[]) =>
  four(rates, 100) && rates.every((n) => [0, 50, 100].includes(n));
export function validLoad(s: Game, b: Battle) {
  const t = b.arms?.load;
  return (
    t === undefined ||
    !!(
      t &&
      !b.outcome &&
      four(t.required, 1e8) &&
      four(t.issued, 1e8) &&
      t.issued.every((v, i) => v <= t.required[i]) &&
      t.issued.some(Boolean) &&
      (!b.defense || !t.issued[2]) &&
      four(t.tech, 3) &&
      t.tech.every((v, i) => v <= s.arsenal.tech[i])
    )
  );
}
export function validArsenal(s: Game) {
  const z = s.arsenal;
  if (
    !z ||
    !four(z.stock, 1e9) ||
    !four(z.tech, 3) ||
    !validRates(z.rates) ||
    !four(z.used, 5000) ||
    !Number.isInteger(z.month) ||
    z.month < -1 ||
    z.month > Math.floor(s.day / 30) ||
    z.used.some(
      (n, i) => n % 500 !== 0 || n > markets[i].limit || (z.month < 0 && n > 0),
    )
  )
    return false;
  const p = z.project;
  if (
    p !== null &&
    (!p ||
      !nat(p.i, 3) ||
      !nat(p.start, s.day) ||
      z.tech[p.i] === 3 ||
      p.due !== p.start + periods[z.tech[p.i]] ||
      p.due <= s.day)
  )
    return false;
  if (
    !Array.isArray(z.queue) ||
    z.queue.length > 3 ||
    !z.queue.every(
      (b, i) =>
        b &&
        nat(b.i, 2) &&
        batches.includes(b.lots) &&
        nat(b.speed, 45) &&
        [0, 1, 2, 3].some(
          (v) =>
            v <= z.tech[b.i] &&
            nat(b.speed - 5 * v, 30) &&
            (b.speed - 5 * v) % 3 === 0,
        ) &&
        nat(b.start) &&
        (!i ? b.start <= s.day : b.start === z.queue[i - 1].due) &&
        b.due === b.start + workDays(b.i, b.lots, b.speed) &&
        b.due > s.day,
    )
  )
    return false;
  if (
    !Array.isArray(z.caravans) ||
    z.caravans.length > 44 ||
    !z.caravans.every(
      (c) =>
        c &&
        nat(c.market, 3) &&
        lots.includes(c.count) &&
        nat(c.sent, s.day) &&
        c.due === c.sent + markets[c.market].days &&
        c.due > s.day,
    )
  )
    return false;
  for (const [i, m] of markets.entries()) {
    const volumes = new Map<number, number>();
    for (const c of z.caravans.filter((c) => c.market === i)) {
      const month = Math.floor(c.sent / 30),
        v = (volumes.get(month) ?? 0) + c.count;
      if (month > z.month || v > (month === z.month ? z.used[i] : m.limit))
        return false;
      volumes.set(month, v);
    }
  }
  return (
    Array.isArray(z.news) &&
    z.news.length <= 50 &&
    z.news.every(
      (e, i) =>
        e &&
        nat(e.day, i ? z.news[i - 1].day : s.day) &&
        typeof e.text === "string" &&
        e.text.length > 0 &&
        e.text.length <= 240,
    )
  );
}
