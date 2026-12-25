import type { Game } from "./game.ts";
type City = Game["cities"][number];
export const defaultRate = 20;
export const taxOrders = ["照常", "减半", "免征", "加征五成"] as const;
export type TaxOrder = (typeof taxOrders)[number];
export const grainPrice = 8; // stones per guan
export const daysToTax = (s: Game) => 30 - (s.day % 30);
export const taxBase = (c: City) => Math.floor((c.pop * c.wealth) / 10000);
export function assessment(c: City, rate = c.rate, order = c.taxOrder) {
  const percent =
    order === "减半"
      ? rate / 2
      : order === "免征"
        ? 0
        : order === "加征五成"
          ? Math.min(100, rate * 1.5)
          : rate;
  const due = Math.floor((taxBase(c) * percent) / 100);
  const harsh = percent > 60;
  const light = percent <= 20;
  const love = harsh ? -4 : light ? 3 : 0;
  const wealth = harsh ? -2 : light ? 1 : 0;
  return { percent, due, love, wealth };
}
export function monthlyTax(s: Game) {
  return s.cities.reduce(
    (n, c) => (c.owner === s.side ? n + assessment(c).due : n),
    0,
  );
}
export function collectTax(s: Game) {
  if (!s.day || s.day % 30 || s.taxDay === s.day) return;
  let amount = 0;
  for (const c of s.cities) {
    c.lastTax = -1;
    if (c.owner !== s.side) continue;
    const tax = assessment(c);
    c.lastTax = tax.due;
    amount += tax.due;
    c.love = Math.max(0, Math.min(100, c.love + tax.love));
    c.wealth = Math.max(1, Math.min(100, c.wealth + tax.wealth));
    c.taxOrder = "照常";
  }
  s.money += amount;
  s.taxDay = s.day;
  s.taxTotal = amount;
}
export function taxError(s: Game, id: number, rate: number, order: TaxOrder) {
  if (s.event || s.battle || s.ending) return "请先处理当前事务";
  if (!Number.isInteger(id) || s.cities[id]?.owner !== s.side)
    return "只能安排己方州城的赋税";
  if (
    !Number.isInteger(rate) ||
    rate < 0 ||
    rate > 100 ||
    !taxOrders.includes(order)
  )
    return "请输入 0 至 100 的整数并选择征收方式";
  return "";
}
export function grainError(s: Game, cost: number) {
  if (s.event || s.battle || s.ending) return "请先处理当前事务";
  if (!Number.isSafeInteger(cost) || cost <= 0) return "请输入正整数金额";
  if (cost > s.money) return "府库钱财不足";
  if (s.grain + cost * grainPrice >= 1e10) return "超出粮仓容量";
  return "";
}
