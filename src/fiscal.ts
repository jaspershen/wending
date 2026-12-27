import { yieldOf } from "./revenue.ts";
import { upkeep } from "./recovery.ts";
import { at } from "./civil.ts";
import {
  type Game,
  fmt,
  log,
  report,
  date,
  clamp,
  payroll,
  rations,
} from "./game.ts";
import { assessment, daysToTax, grainPrice } from "./finance.ts";
import { bonus } from "./works.ts";
import { customs } from "./economy.ts";
import { stipend } from "./patents.ts";
import { tribute } from "./embassy.ts";
import {
  type Bond,
  type Plan,
  beginYear,
  room,
  ledger,
  cash,
  interest,
  maturity,
  outstanding,
  dueBy,
  nextYear,
  lines,
  terms,
  validPlan,
  fiscalNote,
} from "./accounts.ts";

function record(s: Game, text: string, urgent = false) {
  fiscalNote(s, text);
  if (urgent) report(s, text);
  else log(s, text);
}
const busy = (s: Game) =>
  s.event || s.ending || s.battle
    ? "请先处理当前事务"
    : !s.points
      ? "本旬政令已用尽"
      : "";
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
export function planError(s: Game, p: Plan) {
  if (busy(s)) return busy(s);
  if (!validPlan(p)) return "请核对金额与备粮天数";
  const a = ledger(s).amounts;
  for (const k of lines)
    if (p.caps[k] >= 0 && p.caps[k] < a[k])
      return k + "本年已用 " + fmt(a[k]) + " 贯，新限额不得更低";
  const old = s.fiscal.plan;
  return lines.every((k) => old.caps[k] === p.caps[k]) &&
    old.floor === p.floor &&
    old.days === p.days
    ? "与现行预算一致"
    : "";
}
export function enactBudget(s: Game, p: Plan) {
  const e = planError(s, p);
  if (e) return e;
  beginYear(s);
  s.fiscal.plan = structuredClone(p);
  s.points--;
  record(
    s,
    "核准年度预算 · " +
      lines
        .map((k) => k + (p.caps[k] < 0 ? "不限" : fmt(p.caps[k])))
        .join("，") +
      (p.days
        ? "，月初采购至 " + p.days + " 日粮，采购留钱 " + fmt(p.floor) + " 贯。"
        : "，停用自动采买。"),
  );
  return "";
}
export function credit(s: Game) {
  // A one-off surcharge cannot be used to increase borrowing capacity.
  const base = s.cities.reduce(
    (n, c) =>
      n +
      (c.owner === s.side
        ? assessment(c, c.rate, "照常", bonus(c, s.reforms)).due
        : 0),
    0,
  );
  const limit = Math.min(
    100000,
    Math.floor((base * (2 + s.glory / 50)) / 100) * 100,
  );
  const used = s.fiscal.bonds.reduce(
    (n, b) => n + Math.min(outstanding(b), b.principal),
    0,
  );
  return {
    limit,
    used,
    left: Math.floor(Math.max(0, limit - used) / 100) * 100,
  };
}
export function quoteBond(s: Game, n: number, months: number) {
  const f = s.fiscal,
    rate = months + (s.glory < 40 ? 2 : s.glory < 70 ? 1 : 0),
    fee = interest(n, rate);
  const error =
    busy(s) ||
    (!terms.includes(months)
      ? "请选择期限"
      : !positive(n) || n % 100
        ? "发债须为整百贯"
        : dueBy(s, s.day)
          ? "请先清偿逾期国债"
          : f.bonds.length >= 6
            ? "最多六笔未清国债"
            : n > credit(s).left
              ? "超过可借额度"
              : "");
  return { error, rate, fee, total: n + fee, due: s.day + months * 30 };
}
export function issueBond(s: Game, n: number, months: number) {
  const q = quoteBond(s, n, months);
  if (q.error) return q.error;
  cash(s, "举债", n);
  const f = s.fiscal;
  f.bonds.push({
    id: ++f.issued,
    day: s.day,
    principal: n,
    months,
    rate: q.rate,
    paid: 0,
    late: false,
  });
  s.points--;
  record(
    s,
    "发行第 " +
      f.issued +
      " 号国债 " +
      fmt(n) +
      " 贯，" +
      date(q.due) +
      " 到期本息 " +
      fmt(q.total) +
      " 贯。",
  );
  return "";
}
function pay(s: Game, b: Bond, n: number) {
  const fee = Math.min(n, Math.max(0, interest(b.principal, b.rate) - b.paid));
  cash(s, "利息", fee);
  cash(s, "还本", n - fee);
  b.paid += n;
  if (!outstanding(b))
    s.fiscal.bonds = s.fiscal.bonds.filter((x) => x.id !== b.id);
  record(
    s,
    "第 " +
      b.id +
      " 号国债付息 " +
      fmt(fee) +
      "、还本 " +
      fmt(n - fee) +
      " 贯，" +
      (outstanding(b) ? "尚欠 " + fmt(outstanding(b)) + " 贯。" : "已结清。"),
  );
}
export function repay(s: Game, id: number, n: number) {
  if (busy(s)) return busy(s);
  const b = s.fiscal.bonds.find((x) => x.id === id);
  if (!b) return "该笔国债已结清或不存在";
  if (!positive(n) || n > outstanding(b)) return "请核对偿还金额";
  if (s.money < n) return "可用库钱不足";
  s.points--;
  pay(s, b, n);
  return "";
}
export function settleBonds(s: Game) {
  const f = s.fiscal;
  if (f.last === s.day) return;
  beginYear(s);
  f.last = s.day;
  const queue = f.bonds
    .filter((b) => maturity(b) <= s.day)
    .sort((a, b) => maturity(a) - maturity(b) || a.id - b.id);
  for (const b of queue) {
    const n = Math.min(outstanding(b), s.money);
    if (n) pay(s, b, n);
    if (outstanding(b) && !b.late) {
      b.late = true;
      s.glory = clamp(s.glory - 3);
      record(
        s,
        "第 " +
          b.id +
          " 号国债逾期 " +
          fmt(outstanding(b)) +
          " 贯，声望 −3。暂停发债，次日起继续偿付。",
        true,
      );
    }
  }
}
export const moves = ["封存库钱", "启用库钱", "粮食入储", "开仓放粮"] as const;
export type Transfer = (typeof moves)[number];
export function transferError(s: Game, act: Transfer, n: number) {
  if (busy(s)) return busy(s);
  if (!moves.includes(act) || !positive(n)) return "请输入正整数";
  const f = s.fiscal;
  switch (act) {
    case "封存库钱":
      return n > s.money
        ? "可用库钱不足"
        : f.locked + n > 999999999
          ? "超过封存上限"
          : "";
    case "启用库钱":
      return n > f.locked ? "封存库钱不足" : "";
    case "粮食入储":
      return n > s.grain
        ? "常用粮不足"
        : f.stores + n > 999999999
          ? "超过储备上限"
          : "";
    case "开仓放粮":
      return n > f.stores
        ? "储备粮不足"
        : s.grain + n >= 1e10
          ? "超过粮仓容量"
          : "";
  }
}
export function transferReserve(s: Game, act: Transfer, n: number) {
  const err = transferError(s, act, n);
  if (err) return err;
  beginYear(s);
  const f = s.fiscal;
  const amount = act === "封存库钱" || act === "粮食入储" ? n : -n;
  const grain = act === "粮食入储" || act === "开仓放粮";
  if (grain) {
    s.grain -= amount;
    f.stores += amount;
  } else {
    s.money -= amount;
    f.locked += amount;
  }
  s.points--;
  record(s, act + " " + fmt(n) + (grain ? " 石。" : " 贯。"));
  return "";
}
export function releasePolicy(s: Game, enabled: boolean) {
  if (busy(s)) return busy(s);
  if (typeof enabled !== "boolean" || s.fiscal.release === enabled)
    return "开仓设置未变";
  beginYear(s);
  s.fiscal.release = enabled;
  s.points--;
  record(s, (enabled ? "启用" : "停用") + "断粮自动开仓。");
  return "";
}
export function manageGrain(s: Game, daily: number) {
  const f = s.fiscal,
    p = f.plan;
  if (f.grainDay === s.day || !s.day) return;
  beginYear(s);
  f.grainDay = s.day;
  if (s.day % 30 === 0 && p.days) {
    const need = Math.max(
      0,
      Math.ceil((p.days * daily - s.grain) / grainPrice),
    );
    const cost = Math.max(
      0,
      Math.min(
        need,
        room(s, "购粮"),
        s.money - p.floor,
        Math.floor((9999999999 - s.grain) / grainPrice),
      ),
    );
    if (cost > 0) {
      cash(s, "购粮", cost);
      s.grain += cost * grainPrice;
      record(
        s,
        "按预算采买 " +
          fmt(cost * grainPrice) +
          " 石，支出 " +
          fmt(cost) +
          " 贯。",
      );
    }
    if (cost < need) record(s, "月初采买未达目标，购粮余款或可用库钱不足。");
  }
  if (f.release && s.grain < daily && f.stores) {
    const n = Math.min(daily - s.grain, f.stores);
    f.stores -= n;
    s.grain += n;
    f.drawn += n;
    if (!f.stores || f.drawn === n || s.day % 30 === 0)
      record(
        s,
        "储备粮补给 " + fmt(n) + " 石，尚存 " + fmt(f.stores) + " 石。",
        !f.stores,
      );
  }
}
// End-of-year estimate at current population and force levels. Count only
// remaining collections, with temporary tax orders on the first one alone.
export function outlook(s: Game) {
  const end = nextYear(s.day) - 1,
    days = end - s.day;
  let taxes = 0,
    gifts = 0,
    months = 0,
    civil = 0;
  for (let d = s.day + daysToTax(s); d <= end; d += 30) {
    for (const c of s.cities)
      if (c.owner === s.side)
        taxes += assessment(
          c,
          c.rate,
          months ? "照常" : c.taxOrder,
          bonus(c, s.reforms, d - s.day),
        ).due;
    for (const p of s.embassy.pacts)
      if (p.kind === "附庸" && p.until >= d) gifts += tribute(s, p.realm);
    if ((!s.civil.until || d <= s.civil.until) && at(s, "宰相"))
      civil += s.civil.budget;
    months++;
  }
  civil += months * upkeep(s);
  const added = yieldOf(s, months),
    trade = months * customs(s),
    income = taxes + gifts + trade + added.money;
  const wages = days * payroll(s) + s.arrears,
    officials = months * stipend(s).total,
    debt = dueBy(s, end);
  // Future harvests cannot feed troops before the first collection.
  const available = s.grain + (s.fiscal.release ? s.fiscal.stores : 0);
  const need = Math.max(
    Math.min(days, daysToTax(s) - 1) * rations(s),
    days * rations(s) - added.grain,
  );
  const food = Math.ceil(Math.max(0, need - available) / grainPrice);
  const left = s.money + income - wages - officials - debt;
  // On tax day the treasury receives income before paying wages or bonds.
  const nextTax = s.day + daysToTax(s);
  const shortfall = Math.max(
    0,
    (nextTax - s.day - 1) * payroll(s) +
      s.arrears +
      dueBy(s, nextTax - 1) -
      s.money,
  );

  return {
    days,
    months,
    end,
    taxes,
    gifts,
    trade,
    added,
    income,
    wages,
    officials,
    debt,
    civil,
    food,
    left,
    nextTax,
    shortfall,
  };
}
// Draft only. Prioritize food and existing mandates, then split the free balance.
export function recommend(s: Game, floor: number) {
  const o = outlook(s),
    a = ledger(s).amounts;
  let left = Math.max(0, o.left - floor);
  const food = Math.min(left, o.food);
  left -= food;
  const civil = Math.min(left, o.civil);
  left -= civil;
  return {
    州政: a.州政 + civil,
    兴业: a.兴业 + Math.ceil(left / 2),
    募兵: a.募兵 + Math.floor(left / 2),
    购粮: a.购粮 + food,
  };
}
