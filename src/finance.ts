import { taxModifier } from "./realm-cycle.ts";
import { courtLife } from "./statecraft.ts";
import { marchFor, remit } from "./authority.ts";
import { cash as postCash, ceilingError } from "./accounts.ts";
import { bonus, hasWater } from "./works.ts";
import type { Game } from "./game.ts";
type City = Game["cities"][number];
export const defaultRate = 20;
export const taxOrders = ["照常", "减半", "免征", "加征五成"] as const;
export type TaxOrder = (typeof taxOrders)[number];
export const grainPrice = 8; // stones per tael of silver
export const daysToTax = (s: Game) => 30 - (s.day % 30);
export const taxBase = (c: City, uplift = 0) =>
  Math.floor(
    (c.pop * c.wealth * (100 + uplift) * (c.owner === 7 ? 3 : 1)) / 1000000,
  );
export function assessment(
  c: City,
  rate = c.rate,
  order = c.taxOrder,
  uplift = 0,
  irrigated = false,
) {
  const percent =
    order === "减半"
      ? rate / 2
      : order === "免征"
        ? 0
        : order === "加征五成"
          ? Math.min(100, rate * 1.5)
          : rate;
  const due = Math.floor((taxBase(c, uplift) * percent) / 100);
  const harsh = percent > 60;
  const light = percent <= 20;
  const love = harsh ? -4 : light ? 3 : 0;
  const wealth = (harsh ? -2 : light ? 1 : 0) + Number(irrigated);
  return { percent, due, love, wealth };
}
// Forecast only completions by the next settlement. Long-run comparisons use
// normal rates, finished and committed works, and today's population and wealth.
export function forecast(s: Game, c: City, rate = c.rate, order = c.taxOrder) {
  const tax = assessment(
    c,
    rate,
    order,
    bonus(c, s.reforms, daysToTax(s)) +
      courtLife(s).admin +
      taxModifier(s, s.cities.indexOf(c)),
    hasWater(c, daysToTax(s)),
  );
  return { ...tax, due: remit(s, s.cities.indexOf(c), tax.due) };
}
export function ordinary(c: City, policy: number[], extra = -1) {
  const after =
    extra < 0
      ? c
      : { ...c, works: c.works.map((x, i) => (i === extra ? -1 : x)) };
  return assessment(c, c.rate, "照常", bonus(after, policy, Infinity)).due;
}
export function monthlyTax(s: Game) {
  return s.cities.reduce(
    (n, c) => (c.owner === s.side ? n + forecast(s, c).due : n),
    0,
  );
}
export function collectTax(s: Game) {
  if (!s.day || s.day % 30 || s.taxDay === s.day) return;
  let amount = 0;
  s.taxGain = 0;
  for (const m of s.authority.marches) m.retained = 0;
  for (const [i, c] of s.cities.entries()) {
    c.lastTax = -1;
    if (c.owner !== s.side) continue;
    const tax = assessment(
      c,
      c.rate,
      c.taxOrder,
      bonus(c, s.reforms) + courtLife(s).admin + taxModifier(s, i),
      hasWater(c),
    );
    const paid = remit(s, i, tax.due),
      m = marchFor(s, i);
    if (m) {
      m.retained += tax.due - paid;
      m.treasury += tax.due - paid;
    }
    s.taxGain +=
      paid -
      remit(s, i, assessment(c, c.rate, c.taxOrder, taxModifier(s, i)).due);
    c.lastTax = paid;
    amount += paid;
    c.love = Math.max(0, Math.min(100, c.love + tax.love));
    c.wealth = Math.max(1, Math.min(100, c.wealth + tax.wealth));
    c.taxOrder = "照常";
  }
  for (const m of s.authority.marches) {
    const z = s.zones.find((z) => z.id === m.zone);
    if (!z) continue;
    const town = z.cities
      .map((i) => s.cities[i])
      .filter((c) => c.owner === s.side && c.wealth < 100)
      .sort((a, b) => a.wealth - b.wealth)[0];
    if (town && m.treasury >= 30) {
      m.treasury -= 30;
      town.wealth++;
    }
  }
  postCash(s, "州税", amount);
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
  if (cost > s.money) return "府库白银不足";
  if (s.grain + cost * grainPrice >= 1e10) return "超出粮仓容量";
  return ceilingError(s, "购粮", cost);
}
