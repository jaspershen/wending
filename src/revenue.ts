import { type Game, fmt, log, localArmy } from "./game.ts";
import { beginYear, cash, ceilingError, fiscalNote } from "./accounts.ts";

export const ventures = [
  "盐茶专营",
  "军屯积谷",
  "官营织造",
  "官田招佃",
] as const;
export type Venture = (typeof ventures)[number];
export const setup: Record<Venture, number> = {
  盐茶专营: 0,
  军屯积谷: 0,
  官营织造: 1200,
  官田招佃: 1500,
};
export function newRevenue() {
  return {
    opened: [] as Venture[],
    advance: false,
    last: -1,
    money: 0,
    grain: 0,
  };
}
export function production(s: Game) {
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
    盐茶专营: Math.floor(prosperity / 5),
    官营织造: Math.floor(prosperity / 8) + workshops * 24,
    军屯积谷: Math.floor(Math.min(localArmy(s), people / 10) * 0.07),
    官田招佃: Math.floor(people / 400) + water * 140,
  };
}
export function yieldOf(s: Game, months = 1) {
  const r = s.revenue,
    units = production(s),
    get = (k: Venture) => (r.opened.includes(k) ? units[k] : 0);
  return {
    money:
      get("官营织造") * months +
      get("盐茶专营") * Math.max(0, months - Number(r.advance)),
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
        ? "可用库钱不足"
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
  note(s, "开办" + k + "，支出 " + fmt(setup[k]) + " 贯，次月初起结算。");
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
  note(s, "预售盐引得 " + fmt(n) + " 贯，下期盐茶收入归商户。");
  return "";
}
export function sellGrain(s: Game, n: number) {
  if (blocked(s)) return blocked(s);
  if (!Number.isSafeInteger(n) || n <= 0 || n % 10 || n > s.grain)
    return "请按十石的整数倍出售常用粮";
  s.grain -= n;
  cash(s, "售粮", n / 10);
  s.points--;
  note(s, "平粜 " + fmt(n) + " 石，得 " + fmt(n / 10) + " 贯。");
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
    "开源月报 · 入钱 " +
      fmt(money) +
      " 贯、粮 " +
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
