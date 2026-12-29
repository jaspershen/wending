import { terrain } from "./arms.ts";
import { quote } from "./economy.ts";
import { type Game, fmt, log, localArmy, links } from "./game.ts";
import {
  beginYear,
  cash,
  ceilingError,
  fiscalNote,
  fiscalYear,
} from "./accounts.ts";

export const ventures = [
  "盐茶专营",
  "边市互易",
  "军屯积谷",
  "官营矿冶",
  "官舟揽运",
  "官营织造",
  "官田招佃",
] as const;
export type Venture = (typeof ventures)[number];
export const setup: Record<Venture, number> = {
  盐茶专营: 0,
  军屯积谷: 0,
  边市互易: 0,
  官营矿冶: 1200,
  官舟揽运: 800,
  官营织造: 1200,
  官田招佃: 1500,
};
export function newRevenue() {
  return {
    opened: [] as Venture[],
    lease: null as null | { day: number; amount: number },
    advance: false,
    last: -1,
    money: 0,
    grain: 0,
  };
}
export function tradeBase(s: Game) {
  const partners = new Set<number>();
  const blocked = new Set(
    [...s.invasions, ...s.fronts, ...s.defenses].map((r) => r.target),
  );
  if (s.battle && !s.battle.outcome) blocked.add(s.battle.target);
  let shops = 0,
    mines = 0,
    foundries = 0,
    wharves = 0,
    ports = 0;
  for (const [i, c] of s.cities.entries()) {
    if (c.owner !== s.side || blocked.has(i)) continue;
    shops += 16 + Number(c.wealth >= 60) * 40 + Number(c.works[0] === -1) * 60;
    const land = terrain(i);
    if (land === 1 || land === 3) {
      mines++;
      if (c.works[1] === -1) foundries++;
    }
    if (land === 2) wharves++;
    if (c.works[3] === -1) ports++;
    for (const j of links[i]) {
      const other = s.cities[j].owner;
      if (other !== s.side && !s.wars[other] && !blocked.has(j))
        partners.add(other);
    }
  }
  const routes = s.economy.routes.filter((r) => quote(s, r).duty > 0).length;
  const rent = Math.floor((shops * (s.reforms[2] === -1 ? 125 : 100)) / 100);
  return {
    partners: [...partners],
    mines,
    foundries,
    wharves,
    ports,
    routes,
    rent,
  };
}
export function production(s: Game, base = tradeBase(s)) {
  let prosperity = 0,
    workshops = 0,
    people = 0,
    water = 0;
  for (const c of s.cities)
    if (c.owner === s.side) {
      prosperity += c.wealth;
      people += c.pop;
      if (c.works[1] === -1) workshops++;
      if (c.works[2] === -1) water++;
    }
  return {
    盐茶专营: Math.floor((prosperity * (s.side === 7 ? 3 : 2)) / 10),
    边市互易: base.partners.length * (s.side === 7 ? 150 : 100),
    官营矿冶: base.mines * 22 + base.foundries * 30,
    官舟揽运:
      base.wharves * (s.reforms[0] === -1 ? 72 : 48) +
      base.ports * 60 +
      base.routes * 80,
    官营织造: Math.floor(prosperity / 8) + workshops * 24,
    军屯积谷: Math.floor(Math.min(localArmy(s), people / 10) * 0.07),
    官田招佃: Math.floor(people / 400) + water * 140,
  };
}
export const paysSilver = (k: Venture) => k !== "军屯积谷" && k !== "官田招佃";
export function yieldOf(s: Game, months = 1, units = production(s)) {
  const r = s.revenue,
    get = (k: Venture) => (r.opened.includes(k) ? units[k] : 0);
  return {
    money: r.opened
      .filter(paysSilver)
      .reduce(
        (n, k) =>
          n +
          units[k] *
            Math.max(0, months - Number(k === "盐茶专营" && r.advance)),
        0,
      ),
    grain: (get("军屯积谷") + get("官田招佃")) * months,
  };
}
function blocked(s: Game) {
  return s.event || s.battle || s.ending
    ? "请先处理当前事务"
    : !s.points
      ? "本旬政令已用尽"
      : "";
}
export function ventureError(s: Game, k: Venture) {
  if (!ventures.includes(k)) return "无此项目";
  return (
    blocked(s) ||
    (s.revenue.opened.includes(k)
      ? "已开办"
      : s.money < setup[k]
        ? "可用库银不足"
        : ceilingError(s, "兴业", setup[k]))
  );
}
function note(s: Game, msg: string) {
  beginYear(s);
  fiscalNote(s, msg);
  log(s, msg);
}
export function establishVenture(s: Game, k: Venture) {
  const error = ventureError(s, k);
  if (error) return error;
  cash(s, "兴业", setup[k]);
  s.revenue.opened.push(k);
  s.points--;
  note(s, "开办" + k + "，支出 " + fmt(setup[k]) + " 两，次月初起结算。");
  return "";
}
export const freeVentures = (s: Game) =>
  ventures.filter((k) => !setup[k] && !s.revenue.opened.includes(k));
export function openFree(s: Game) {
  const ready = freeVentures(s);
  if (!ready.length) return "免本项目均已开办";
  if (s.points < ready.length) return "本旬政令不足，可逐项开办";
  for (const k of ready) {
    const error = ventureError(s, k);
    if (error) return error;
  }
  for (const k of ready) establishVenture(s, k);
  return "";
}
export function leased(s: Game) {
  const lease = s.revenue.lease;
  return lease && fiscalYear(lease.day) === fiscalYear(s.day) ? lease : null;
}
export function rentShops(s: Game) {
  const err = blocked(s);
  if (err) return err;
  if (leased(s)) return "本年租银已收";
  const amount = tradeBase(s).rent;
  if (!amount) return "暂无可出租的官铺";
  cash(s, "官营", amount);
  s.points--;
  s.revenue.lease = { day: s.day, amount };
  note(s, "官铺招租 · 收取本年租银 " + fmt(amount) + " 两，已入府库。");
  return "";
}
export const saltPrice = (s: Game) => Math.floor(production(s).盐茶专营 * 0.75);
export function sellSalt(s: Game) {
  const r = s.revenue,
    n = saltPrice(s);
  if (blocked(s)) return blocked(s);
  if (!r.opened.includes("盐茶专营") || r.advance || !n)
    return "暂无可预售的盐引";
  cash(s, "官营", n);
  r.advance = true;
  s.points--;
  note(s, "预售盐引得 " + fmt(n) + " 两，下期盐茶收入归商户。");
  return "";
}
export function sellGrain(s: Game, n: number) {
  if (blocked(s)) return blocked(s);
  if (!Number.isSafeInteger(n) || n <= 0 || n % 10 || n > s.grain)
    return "请按十石的整数倍出售常用粮";
  s.grain -= n;
  cash(s, "售粮", n / 10);
  s.points--;
  note(s, "平粜 " + fmt(n) + " 石，得 " + fmt(n / 10) + " 两。");
  return "";
}
export function collectRevenue(s: Game) {
  const r = s.revenue;
  if (!s.day || s.day % 30 || r.last === s.day || !r.opened.length) return;
  const { money, grain } = yieldOf(s);
  r.last = s.day;
  r.money = money;
  r.grain = Math.min(grain, Math.max(0, 9999999999 - s.grain));
  cash(s, "官营", money);
  s.grain += r.grain;
  note(
    s,
    "开源月报 · 入银 " +
      fmt(money) +
      " 两、粮 " +
      fmt(r.grain) +
      " 石。" +
      (r.advance ? "本期盐引已预售。" : ""),
  );
  r.advance = false;
}
export function validRevenue(s: Game) {
  const r = s.revenue;
  return (
    !!r &&
    (r.lease === null ||
      (!!r.lease &&
        Number.isSafeInteger(r.lease.day) &&
        r.lease.day >= s.startDay &&
        r.lease.day <= s.day &&
        Number.isSafeInteger(r.lease.amount) &&
        r.lease.amount > 0 &&
        r.lease.amount < 1e10)) &&
    Array.isArray(r.opened) &&
    new Set(r.opened).size === r.opened.length &&
    r.opened.every((k) => ventures.includes(k)) &&
    typeof r.advance === "boolean" &&
    (!r.advance || r.opened.includes("盐茶专营")) &&
    Number.isSafeInteger(r.last) &&
    (r.last === -1 ||
      (r.last > 0 &&
        r.last <= s.day &&
        r.last % 30 === 0 &&
        !!r.opened.length)) &&
    [r.money, r.grain].every(
      (n) =>
        Number.isSafeInteger(n) && n >= 0 && n < 1e10 && (r.last !== -1 || !n),
    )
  );
}
